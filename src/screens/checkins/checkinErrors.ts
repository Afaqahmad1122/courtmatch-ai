const errorBody = (err: any) => err?.response?.data ?? (err instanceof Error ? undefined : err);

export const getCheckinErrorMessage = (err: any, fallback = ''): string => {
  const raw = errorBody(err)?.message;
  const text = Array.isArray(raw) ? raw.join(', ') : raw;
  return typeof text === 'string' && text.trim() ? text.trim() : fallback;
};

export const getCheckinErrorStatus = (err: any): number | undefined => {
  const body = errorBody(err);
  const status = Number(err?.response?.status ?? body?.status ?? body?.errorCode ?? body?.statusCode);
  return Number.isFinite(status) && status > 0 ? status : undefined;
};

export const isAlreadyCheckedInError = (err: any): boolean =>
  !!errorBody(err)?.alreadyCheckedIn || getCheckinErrorStatus(err) === 409;
