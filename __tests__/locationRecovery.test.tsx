import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';

const mockGetCurrentPosition = jest.fn();
const mockSetUserInfo = jest.fn();
const mockSetLocationStatus = jest.fn();
const mockOpenSettings = jest.fn();
const mockAppStateListeners: Array<(s: string) => void> = [];

jest.mock('@react-native-community/geolocation', () => ({
  __esModule: true,
  default: {
    getCurrentPosition: (...args: any[]) => mockGetCurrentPosition(...args),
  },
}));
jest.mock('../src/redux/store', () => ({
  store: {getState: () => ({userReducer: {userInfo: {userId: 5, firstName: 'Kane'}}})},
}));
jest.mock('../src/redux/actions/userActions', () => ({
  setUserInfo: (...args: any[]) => mockSetUserInfo(...args),
}));
jest.mock('../src/redux/actions/generalActions', () => ({
  setLocationStatus: (...args: any[]) => mockSetLocationStatus(...args),
}));
jest.mock('react-native-css-interop', () => ({createInteropElement: require('react').createElement}));
jest.mock('react-native-css-interop/jsx-runtime', () => require('react/jsx-runtime'));
jest.mock('react-native-css-interop/jsx-dev-runtime', () => require('react/jsx-dev-runtime'));
jest.mock('@react-navigation/native', () => ({DefaultTheme: {colors: {}}}));
jest.mock('react-native-gesture-handler', () => ({Pressable: require('react-native').Pressable}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({t: (key: string) => key}),
}));

import {
  isLocationBlocked,
  locationStatusFromError,
  refreshLocation,
} from '../src/utils/locationStatus';
import LocationRecoveryNotice from '../src/components/LocationRecoveryNotice';
import {AppState, Linking} from 'react-native';

const resolvePosition = () =>
  mockGetCurrentPosition.mockImplementation((ok: any) =>
    ok({coords: {latitude: 32.5, longitude: -97.1}}),
  );
const rejectWith = (code: number) =>
  mockGetCurrentPosition.mockImplementation((_ok: any, err: any) => err({code}));

beforeEach(() => {
  mockGetCurrentPosition.mockReset();
  mockSetUserInfo.mockReset();
  mockSetLocationStatus.mockReset();
  mockOpenSettings.mockReset();
  mockAppStateListeners.length = 0;
  jest.spyOn(Linking, 'openSettings').mockImplementation(mockOpenSettings);
  jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, cb: any) => {
    mockAppStateListeners.push(cb);
    return {remove: jest.fn()};
  }) as any);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('locationStatusFromError / isLocationBlocked', () => {
  it('maps permission denied to denied and everything else to unavailable', () => {
    expect(locationStatusFromError(1)).toBe('denied');
    expect(locationStatusFromError(2)).toBe('unavailable');
    expect(locationStatusFromError(3)).toBe('unavailable');
    expect(locationStatusFromError(undefined)).toBe('unavailable');
  });

  it('blocks only for denied and unavailable', () => {
    expect(isLocationBlocked('denied')).toBe(true);
    expect(isLocationBlocked('unavailable')).toBe(true);
    expect(isLocationBlocked('granted')).toBe(false);
    expect(isLocationBlocked('unknown')).toBe(false);
    expect(isLocationBlocked(undefined)).toBe(false);
  });
});

describe('refreshLocation', () => {
  it('stores the position, keeps existing user info and reports granted', async () => {
    resolvePosition();
    await expect(refreshLocation()).resolves.toBe('granted');
    expect(mockSetUserInfo).toHaveBeenCalledWith({
      userId: 5,
      firstName: 'Kane',
      latitude: 32.5,
      longitude: -97.1,
    });
    expect(mockSetLocationStatus).toHaveBeenCalledWith('granted');
  });

  it('reports denied without touching user info', async () => {
    rejectWith(1);
    await expect(refreshLocation()).resolves.toBe('denied');
    expect(mockSetUserInfo).not.toHaveBeenCalled();
    expect(mockSetLocationStatus).toHaveBeenCalledWith('denied');
  });

  it('reports unavailable for position unavailable and timeout', async () => {
    rejectWith(2);
    await expect(refreshLocation()).resolves.toBe('unavailable');
    rejectWith(3);
    await expect(refreshLocation()).resolves.toBe('unavailable');
    expect(mockSetUserInfo).not.toHaveBeenCalled();
  });

  it('shares one in-flight request between concurrent callers', async () => {
    let finish!: (cb: any) => void;
    mockGetCurrentPosition.mockImplementation((ok: any) => {
      finish = () => ok({coords: {latitude: 1, longitude: 2}});
    });
    const first = refreshLocation();
    const second = refreshLocation();
    expect(mockGetCurrentPosition).toHaveBeenCalledTimes(1);
    finish(null);
    await expect(Promise.all([first, second])).resolves.toEqual(['granted', 'granted']);
    resolvePosition();
    await refreshLocation();
    expect(mockGetCurrentPosition).toHaveBeenCalledTimes(2);
  });

  it('recovers after a failure once access is restored', async () => {
    rejectWith(1);
    await refreshLocation();
    resolvePosition();
    await expect(refreshLocation()).resolves.toBe('granted');
    expect(mockSetLocationStatus).toHaveBeenLastCalledWith('granted');
  });
});

const pressableWithText = (renderer: ReactTestRenderer.ReactTestRenderer, label: string) =>
  renderer.root.findAll(
    n =>
      typeof n.props.onPress === 'function' &&
      n.findAll(c => c.type === 'Text' && [c.props.children].flat().includes(label)).length > 0,
  )[0];

const texts = (renderer: ReactTestRenderer.ReactTestRenderer) =>
  renderer.root
    .findAll(n => typeof n.type === 'string' && n.type === 'Text')
    .map(n => n.props.children)
    .flat()
    .filter(c => typeof c === 'string');

describe('LocationRecoveryNotice', () => {
  const render = (status: any) => {
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      renderer = ReactTestRenderer.create(<LocationRecoveryNotice status={status} />);
    });
    return renderer;
  };

  it('explains denied permission and offers only Open Settings', () => {
    const renderer = render('denied');
    const shown = texts(renderer);
    expect(shown).toContain('location_permission_denied_message');
    expect(shown).toContain('open_settings');
    expect(shown).not.toContain('try_again');
  });

  it('explains unavailable location without Open Settings', () => {
    const renderer = render('unavailable');
    const shown = texts(renderer);
    expect(shown).toContain('location_unavailable_message');
    expect(shown).not.toContain('open_settings');
    expect(shown).not.toContain('try_again');
  });

  it('opens the system settings from the denied notice', () => {
    const renderer = render('denied');
    const openBtn = pressableWithText(renderer, 'open_settings');
    act(() => openBtn.props.onPress());
    expect(mockOpenSettings).toHaveBeenCalledTimes(1);
  });

  it('retries automatically when the app returns to the foreground', async () => {
    resolvePosition();
    render('denied');
    expect(mockAppStateListeners).toHaveLength(1);
    await act(async () => {
      mockAppStateListeners[0]('background');
    });
    expect(mockGetCurrentPosition).not.toHaveBeenCalled();
    await act(async () => {
      mockAppStateListeners[0]('active');
    });
    expect(mockGetCurrentPosition).toHaveBeenCalledTimes(1);
  });
});
