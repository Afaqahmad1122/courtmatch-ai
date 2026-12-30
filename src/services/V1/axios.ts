//import {BASE_URL} from '@env';
import store from '../../redux/store';
import { Logger } from '../../utils/functions';
import axios, { AxiosError, AxiosResponse } from 'axios';
import { setLogOut, setToken } from '../../redux/actions/userActions';

const REQUEST_TIMEOUT_MS = 20000;

const instance = axios.create({
  headers: {
    'Content-Type': 'application/json',
  },
  responseType: 'json',
  timeout: REQUEST_TIMEOUT_MS,
});


export const BASE_URL = 'https://uat.tennisland.app';
// export const BASE_URL = 'https://develop.tennisland.app';

//export const BASE_URL = 'http://192.168.50.102:3001';


export const PUBLIC_WEB_URL = 'https://courtmatch.ai';
const API_ENV_PREFIX = BASE_URL.match(/^https?:\/\/(uat|develop)\./)?.[1];
export const WEB_APP_URL = API_ENV_PREFIX
  ? `https://${API_ENV_PREFIX}.courtmatch.ai`
  : 'https://courtmatch.ai';
// export const PUBLIC_WEB_URL = 'https://develop.courtmatch.ai';
// export const PUBLIC_WEB_URL = 'https://courtmatch.ai';


/* ------------------------------ refresh token ------------------------------- */
export async function refreshAccessToken() {
  const { access_token, id_token, refresh_token } =
    store.getState().userReducer.token;
  const response = await axios.post(
    BASE_URL + '/auth/refresh',
    { id_token, access_token, refresh_token },
    {
      headers: {
        'Content-Type': 'application/json',
      },
      timeout: REQUEST_TIMEOUT_MS,
    },
  );
  return response.data;
}
/* ------------------------------ End ------------------------------- */

const logHandler = (response: any, path: string, request: any) => {
  Logger({
    path: response?.config?.url || path,
    data: {
      request,
      ...response,
    },
  });
};

/* ------------------------------ cancel superseded duplicate requests ------------------------------- */
// Same method + url + params/body fired again while the previous call is still
// in flight aborts the previous one, so a rapid double-fetch (e.g. two effects
// requesting the same reservation list on mount) can't race and apply stale data.
const pendingRequests = new Map<string, AbortController>();

function stableStringify(value: any): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  const keys = Object.keys(value).sort();
  return `{${keys.map(k => `${JSON.stringify(k)}:${stableStringify(value[k])}`).join(',')}}`;
}

function requestKey(config: any): string {
  return `${config.method?.toUpperCase()} ${config.url} ${stableStringify(config.params)} ${stableStringify(config.data)}`;
}

function clearPending(config: any) {
  const key = config?.__dedupeKey;
  if (key && pendingRequests.get(key) === config?.__dedupeController) {
    pendingRequests.delete(key);
  }
}

/* ------------------------------ interceptors config ------------------------------- */

let isRefreshing = false;
let refreshSubscribers: ((token: string) => void)[] = [];
let refreshRejectors: ((err: unknown) => void)[] = [];

const subscribeTokenRefresh = (
  cb: (token: string) => void,
  rej: (err: unknown) => void,
) => {
  refreshSubscribers.push(cb);
  refreshRejectors.push(rej);
};

const onRefreshed = (token: string) => {
  refreshSubscribers.forEach(cb => cb(token));
  refreshSubscribers = [];
  refreshRejectors = [];
};

const onRefreshFailed = (err: unknown) => {
  refreshRejectors.forEach(rej => rej(err));
  refreshSubscribers = [];
  refreshRejectors = [];
};

instance.interceptors.request.use(
  async config => {
    config.baseURL = BASE_URL;
    if (config.headers != null) {
      const token = store.getState().userReducer.token;
      const impersonate = store.getState().userReducer.impersonate;
      const actAs = store.getState().userReducer.actAs;
      const language = store.getState().appReducer.language ?? 'en';
      const facilityId = store.getState().clubReducer.clubInfo?.id;
      config.headers['Accept-Language'] = language;
      config.headers['tenant_id'] = `4`;
      if (facilityId) {
        config.headers['facility_id'] = facilityId;
      }
      if (token?.id_token) {
        config.headers.Authorization = `Bearer ${token?.id_token}`;
        if (impersonate) {
          config.headers['impersonate'] = impersonate;
        }
        if (actAs) {
          config.headers['act-as'] = actAs;
        }
      }
    }

    const key = requestKey(config);
    if (pendingRequests.has(key)) {
      pendingRequests.get(key)?.abort();
    }
    const controller = new AbortController();

    // A caller-supplied signal (e.g. from useAbortOnUnmount) also aborts this
    // request, in addition to it being superseded by an identical duplicate.
    const callerSignal = config.signal as AbortSignal | undefined;
    if (callerSignal) {
      if (callerSignal.aborted) controller.abort();
      else callerSignal.addEventListener('abort', () => controller.abort(), { once: true });
    }

    config.signal = controller.signal;
    (config as any).__dedupeKey = key;
    (config as any).__dedupeController = controller;
    pendingRequests.set(key, controller);

    return config;
  },
  err => {
    Logger({ data: err, code: 'instance' });
    return Promise.reject(err);
  },
);

instance.interceptors.response.use(
  response => {
    clearPending(response.config);
    return response;
  },
  async error => {
    const originalRequest = error.config;
    clearPending(originalRequest);

    if (axios.isCancel(error) || error.code === 'ERR_CANCELED') {
      // Superseded by a newer identical request (or the owning screen unmounted) —
      // reject with the real cancel error so callers see it as canceled, not stale data.
      return Promise.reject(error);
    }

    if (error.response?.status === 401 && !originalRequest._retry) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          subscribeTokenRefresh(
            (token: string) => {
              originalRequest.headers.Authorization = `Bearer ${token}`;
              resolve(instance(originalRequest));
            },
            reject,
          );
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const response = await refreshAccessToken();
        setToken(response);
        onRefreshed(response.id_token);
        originalRequest.headers.Authorization = `Bearer ${response.id_token}`;
        return instance(originalRequest);
      } catch (err) {
        onRefreshFailed(err);
        setLogOut();
        return Promise.reject(err);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error.response?.data ?? error);
  },
);

/* ------------------------------ End interceptors config ------------------------------- */

/* ------------------------------  API  ------------------------------- */

const API = {
  /* ------------------------------ post methods ------------------------------- */
  async post(
    path: string,
    data: any = {},
    headers?: any,
    params?: any,
    timeout?: number,
    signal?: AbortSignal,
  ) {
    const onSuccess = (response: AxiosResponse<any>) => {
      switch (response?.status) {
        case 200:
        case 201:
          return Promise.resolve(response);
        default: {
          logHandler(response, path, data);
          return undefined;
        }
      }
    };

    const onError = (error: AxiosError) => {
      switch (error?.status) {
        case 503:
          // setIsLogin(undefined);
          break;
      }
      logHandler(error, path, data);
      return Promise.reject(error);
    };

    return instance
      .post<any>(path, data, {
        headers: {
          ...headers,
        },
        timeout,
        params,
        signal,
      })
      .then(onSuccess)
      .catch(onError);
  },

  /* ------------------------------ get methods ------------------------------- */
  async get(
    path: string,
    params: any = {},
    headers: any = {},
    signal?: AbortSignal,
    responseType?: 'json' | 'arraybuffer' | 'blob' | 'text',
  ) {
    const onSuccess = (response: AxiosResponse<any>) => {
      switch (response?.status) {
        case 200:
        case 201:
          return Promise.resolve(response);
        default: {
          logHandler(response, path, params);
          return undefined;
        }
      }
    };

    const onError = async (error: AxiosError) => {
      switch (error?.status) {
        case 503:
          // setIsLogin(undefined);
          break;
      }
      logHandler(error, path, params);
      return Promise.reject(error);
    };

    return instance
      .get<any>(path, {
        params,
        headers,
        signal,
        ...(responseType ? { responseType } : {}),
      })
      .then(onSuccess)
      .catch(onError);
  },

  /* ------------------------------ delete methods ------------------------------- */
  async delete(
    path: string,
    data: any = {},
    params: any = {},
    headers: any = {},
    signal?: AbortSignal,
  ) {
    const onSuccess = (response: AxiosResponse<any>) => {
      switch (response?.status) {
        case 200:
        case 201:
          return Promise.resolve(response);
        default: {
          logHandler(response, path, data);
          return undefined;
        }
      }
    };

    const onError = (error: AxiosError) => {
      switch (error?.status) {
        case 503:
          // setIsLogin(undefined);
          break;
      }
      logHandler(error, path, data);
      return Promise.reject(error);
    };

    return instance
      .delete<any>(path, {
        params,
        headers,
        data: data,
        signal,
      })
      .then(onSuccess)
      .catch(onError);
  },

  /* ------------------------------ put methods ------------------------------- */
  async put(
    path: string,
    data: any = {},
    params: any = {},
    headers: any = {},
    signal?: AbortSignal,
  ) {
    const onSuccess = (response: AxiosResponse<any>) => {
      switch (response?.status) {
        case 200:
        case 201:
          return Promise.resolve(response);
        default: {
          logHandler(response, path, data);
          return undefined;
        }
      }
    };

    const onError = (error: AxiosError) => {
      switch (error?.status) {
        case 503:
          // setIsLogin(undefined);
          break;
      }
      logHandler(error, path, data);
      return Promise.reject(error);
    };

    return instance
      .put<any>(path, data, {
        headers: {
          ...headers,
        },
        params,
        signal,
      })
      .then(onSuccess)
      .catch(onError);
  },

  /* ------------------------------ patch methods ------------------------------- */
  async patch(
    path: string,
    data: any = {},
    params: any = {},
    headers: any = {},
    signal?: AbortSignal,
  ) {
    const onSuccess = (response: AxiosResponse<any>) => {
      switch (response?.status) {
        case 200:
        case 201:
          return Promise.resolve(response);
        default: {
          logHandler(response, path, data);
          return undefined;
        }
      }
    };

    const onError = (error: AxiosError) => {
      switch (error?.status) {
        case 503:
          // setIsLogin(undefined);
          break;
      }
      logHandler(error, path, data);
      return Promise.reject(error);
    };

    return instance
      .patch<any>(path, data, {
        headers: {
          ...headers,
        },
        params,
        signal,
      })
      .then(onSuccess)
      .catch(onError);
  },
};

// instance.interceptors.request.use(request => {
//     console.log({ 'Starting Request': JSON.stringify(request, null, 2) })
//     return request
// });

// instance.interceptors.response.use(response => {
//     console.log('Response:', JSON.stringify(response.data))
//     return response
// });

export default API;
