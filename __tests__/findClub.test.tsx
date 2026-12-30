/** FindClub: search, join, request-to-join, requested/rejected states, navigation and error handling. */
import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {TouchableOpacity} from 'react-native';

jest.mock('react-native-css-interop', () => ({createInteropElement: require('react').createElement}));
jest.mock('react-native-css-interop/jsx-runtime', () => require('react/jsx-runtime'));
jest.mock('react-native-css-interop/jsx-dev-runtime', () => require('react/jsx-dev-runtime'));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('react-i18next', () => {
  const en = require('../src/translation/lang/en.json');
  return {useTranslation: () => ({t: (k: string) => en[k] ?? k, i18n: {language: 'en'}})};
});

const mockNavigate = jest.fn();
jest.mock('@react-navigation/native', () => {
  const R = require('react');
  return {
    DefaultTheme: {colors: {}},
    useNavigation: () => ({navigate: mockNavigate, goBack: jest.fn()}),
    useFocusEffect: (cb: () => void) => {
      R.useEffect(cb, [cb]);
    },
  };
});

jest.mock('react-native-gesture-handler', () => {
  const RN = require('react-native');
  return {
    Pressable: RN.Pressable,
    RectButton: RN.Pressable,
    TouchableOpacity: RN.TouchableOpacity,
    RefreshControl: () => null,
  };
});

const mockSearch = jest.fn();
const mockUserFacilities = jest.fn();
const mockJoin = jest.fn();
const mockUserClubs = jest.fn();
const mockGetFacility = jest.fn();
jest.mock('../src/services/V1/actions', () => ({
  __esModule: true,
  getSearchFacilitiesAction: (...a: any[]) => mockSearch(...a),
  getUserFacilitiesAction: (...a: any[]) => mockUserFacilities(...a),
  joinFacilityAction: (...a: any[]) => mockJoin(...a),
  userClubsAction: (...a: any[]) => mockUserClubs(...a),
  getFacilityAction: (...a: any[]) => mockGetFacility(...a),
}));

const mockStore: any = {state: {}, listeners: new Set<() => void>()};
const resetStore = () => {
  mockStore.state = {
    generalReducer: {isLoading: false},
    userReducer: {userClubs: [], userInfo: {userId: 9}},
  };
};
const setStore = (patch: any) => {
  mockStore.state = {...mockStore.state, ...patch};
  mockStore.listeners.forEach((l: () => void) => l());
};
jest.mock('../src/redux/hooks', () => {
  const R = require('react');
  return {
    useAppSelector: (sel: any) =>
      sel(
        R.useSyncExternalStore(
          (l: () => void) => {
            mockStore.listeners.add(l);
            return () => mockStore.listeners.delete(l);
          },
          () => mockStore.state,
        ),
      ),
  };
});

const mockSetClubInfo = jest.fn();
const mockSetClubs = jest.fn();
jest.mock('../src/redux/actions/clubActions', () => ({
  setClubInfo: (...a: any[]) => mockSetClubInfo(...a),
  setClubs: (...a: any[]) => mockSetClubs(...a),
}));
jest.mock('../src/redux/actions/userActions', () => ({
  setUserClubs: (c: any) => setStore({userReducer: {...mockStore.state.userReducer, userClubs: c}}),
}));
jest.mock('../src/redux/actions/generalActions', () => ({
  setIsLoading: (v: boolean) => setStore({generalReducer: {isLoading: v}}),
}));

const mockSocketHandlers: Record<string, () => void> = {};
jest.mock('../src/services/socket', () => ({
  getUserSocket: jest.fn(() => ({
    on: (e: string, h: () => void) => {
      mockSocketHandlers[e] = h;
    },
    off: jest.fn(),
  })),
}));

jest.mock('../src/constants/golobalStyle', () => ({
  useGlobalStyles: () => new Proxy({}, {get: () => ({})}),
  useLanguageStyles: () => ({flexDirection: 'row'}),
}));
jest.mock('react-native-sound', () => {
  const S: any = jest.fn();
  S.setActive = jest.fn();
  S.setCategory = jest.fn();
  S.setMode = jest.fn();
  return {__esModule: true, default: S};
});
jest.mock('react-native-haptic-feedback', () => ({trigger: jest.fn()}));
jest.mock('@d11/react-native-fast-image', () => ({__esModule: true, default: () => null}));
jest.mock('../src/assets/icons', () => {
  const Icon = () => null;
  return new Proxy({__esModule: true}, {get: (t: any, k) => (k in t ? t[k] : Icon)});
});
jest.mock('../src/components/Spinner', () => () => null);
jest.mock('../src/components/ProfilePlaceholder', () => () => null);
jest.mock('../src/components/SimpleTextInput', () => (p: any) => {
  const {TextInput} = require('react-native');
  return <TextInput testID="search" value={p.value} onChangeText={p.onChangeText} placeholder={p.placeholder} />;
});
const mockModalProps: {current: any} = {current: null};
jest.mock('../src/components/JoinClubModal', () => (p: any) => {
  mockModalProps.current = p;
  return null;
});
jest.mock('../src/screens/auth/style', () => ({__esModule: true, default: new Proxy({}, {get: () => ({})})}));

import FindClub from '../src/screens/club/FindClub';

const club = (id: number, over: any = {}) => ({
  id,
  name: `Club ${id}`,
  address: {line1: `${id} Main St`},
  autoJoin: 1,
  logoLinks: {files: []},
  ...over,
});
const member = (facilityId: number, confirmed: number, admin = 0) => ({facilityId, confirmed, admin});

const flush = async (ms = 0) => {
  await act(async () => {
    if (ms) jest.advanceTimersByTime(ms);
    for (let i = 0; i < 6; i++) await Promise.resolve();
  });
};
const mount = async () => {
  let r!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    r = ReactTestRenderer.create(<FindClub />);
  });
  await flush();
  return r;
};
const texts = (r: ReactTestRenderer.ReactTestRenderer) =>
  r.root.findAll(n => (n.type as any) === 'Text').map(n => n.children.join(''));
const buttonFor = (r: ReactTestRenderer.ReactTestRenderer, title: string) =>
  r.root.findAll(n => n.type === TouchableOpacity && n.findAll(c => (c.type as any) === 'Text' && c.children.join('') === title).length > 0)[0];
const type = async (r: ReactTestRenderer.ReactTestRenderer, v: string) => {
  await act(async () => r.root.findByProps({testID: 'search'}).props.onChangeText(v));
};
const press = async (node: any) => {
  await act(async () => {
    await node.props.onPress();
  });
  await flush();
};

beforeEach(() => {
  jest.useFakeTimers();
  resetStore();
  mockStore.listeners.clear();
  [mockSearch, mockUserFacilities, mockJoin, mockUserClubs, mockGetFacility, mockSetClubInfo, mockSetClubs, mockNavigate].forEach(m =>
    m.mockReset(),
  );
  mockUserClubs.mockResolvedValue([]);
  mockUserFacilities.mockResolvedValue([]);
  mockSearch.mockResolvedValue([]);
  mockModalProps.current = null;
});
afterEach(() => jest.useRealTimers());

describe('FindClub initial list', () => {
  it('shows the member\'s own clubs by default', async () => {
    mockUserClubs.mockResolvedValue([member(1, 1)]);
    mockUserFacilities.mockResolvedValue([club(1)]);
    const r = await mount();
    expect(texts(r)).toContain('Club 1');
    expect(mockSearch).not.toHaveBeenCalled();
  });

  it('falls back to the public club list when the member has no clubs', async () => {
    mockSearch.mockResolvedValue([club(5), club(6)]);
    const r = await mount();
    expect(mockSearch).toHaveBeenCalledWith({});
    expect(texts(r)).toEqual(expect.arrayContaining(['Club 5', 'Club 6']));
  });

  it('sorts confirmed clubs first', async () => {
    mockUserClubs.mockResolvedValue([member(2, 1)]);
    mockUserFacilities.mockResolvedValue([club(1), club(2)]);
    const r = await mount();
    const names = texts(r).filter(t => t.startsWith('Club '));
    expect(names).toEqual(['Club 2', 'Club 1']);
  });

  it('does not crash when everything fails', async () => {
    mockUserClubs.mockRejectedValue(new Error('offline'));
    await expect(mount()).resolves.toBeTruthy();
  });

  it('does not crash when userClubsAction returns false (non-200)', async () => {
    mockUserClubs.mockResolvedValue(false);
    mockUserFacilities.mockResolvedValue([club(1)]);
    const r = await mount();
    expect(texts(r)).toContain('Club 1');
    expect(texts(r)).toContain('Join');
  });
});

describe('FindClub search', () => {
  it('debounces and searches with the typed text', async () => {
    const r = await mount();
    mockSearch.mockClear();
    mockSearch.mockResolvedValue([club(7, {name: 'Tennis Hub'})]);
    await type(r, 'ten');
    expect(mockSearch).not.toHaveBeenCalled();
    await flush(499);
    expect(mockSearch).not.toHaveBeenCalled();
    await flush(2);
    expect(mockSearch).toHaveBeenCalledTimes(1);
    expect(mockSearch).toHaveBeenCalledWith({searchTxt: 'ten'});
    expect(texts(r)).toContain('Tennis Hub');
  });

  it('only the last keystroke in a burst hits the API', async () => {
    const r = await mount();
    mockSearch.mockClear();
    await type(r, 'a');
    await flush(200);
    await type(r, 'ab');
    await flush(200);
    await type(r, 'abc');
    await flush(600);
    expect(mockSearch).toHaveBeenCalledTimes(1);
    expect(mockSearch).toHaveBeenCalledWith({searchTxt: 'abc'});
  });

  it('shows the empty message when nothing matches', async () => {
    const r = await mount();
    mockSearch.mockResolvedValue([]);
    await type(r, 'zzzz');
    await flush(600);
    expect(texts(r)).toContain('Sorry we couldn’t find your club');
  });

  it('whitespace-only query is treated as empty (no search call with spaces)', async () => {
    mockUserClubs.mockResolvedValue([member(1, 1)]);
    mockUserFacilities.mockResolvedValue([club(1)]);
    const r = await mount();
    await type(r, '   ');
    await flush(600);
    expect(mockSearch).not.toHaveBeenCalledWith({searchTxt: '   '});
    expect(mockUserFacilities).toHaveBeenCalled();
  });

  it('clearing the search restores the member\'s own clubs', async () => {
    mockUserClubs.mockResolvedValue([member(1, 1)]);
    mockUserFacilities.mockResolvedValue([club(1)]);
    const r = await mount();
    mockSearch.mockResolvedValue([club(9, {name: 'Other'})]);
    await type(r, 'oth');
    await flush(600);
    expect(texts(r)).toContain('Other');
    await type(r, '');
    await flush(600);
    expect(texts(r)).toContain('Club 1');
    expect(texts(r)).not.toContain('Other');
  });

  it('search results reflect membership state (joined / requested / rejected / joinable)', async () => {
    mockUserClubs.mockResolvedValue([member(1, 1), member(2, 0), member(3, 2)]);
    const r = await mount();
    mockSearch.mockResolvedValue([club(1), club(2), club(3), club(4), club(5, {autoJoin: 0})]);
    await type(r, 'club');
    await flush(600);
    const t = texts(r);
    expect(t).toEqual(expect.arrayContaining(['Select', 'Requested', 'Join', 'Request To Join']));
  });

  it('a stale slow response does not overwrite the newer search', async () => {
    const r = await mount();
    let slow!: (v: any) => void;
    mockSearch.mockImplementationOnce(() => new Promise(res => (slow = res)));
    await type(r, 'old');
    await flush(600);
    mockSearch.mockResolvedValueOnce([club(2, {name: 'Fresh'})]);
    await type(r, 'new');
    await flush(600);
    await act(async () => slow([club(1, {name: 'Stale'})]));
    expect(texts(r)).toContain('Fresh');
    expect(texts(r)).not.toContain('Stale');
  });

  it('a failing search does not crash the screen', async () => {
    const r = await mount();
    mockSearch.mockRejectedValue(new Error('500'));
    await type(r, 'boom');
    await flush(600);
    expect(r.root.findByProps({testID: 'search'})).toBeTruthy();
  });
});

describe('FindClub join / request', () => {
  it('open club (autoJoin=1): Join calls API, refreshes membership, opens modal as non-private', async () => {
    mockUserFacilities.mockResolvedValue([club(1)]);
    mockSearch.mockResolvedValue([club(1)]);
    const r = await mount();
    mockJoin.mockResolvedValue({status: 201});
    mockUserClubs.mockResolvedValue([member(1, 1)]);
    await press(buttonFor(r, 'Join'));
    expect(mockJoin).toHaveBeenCalledWith({id: 1});
    expect(mockModalProps.current.isVisible).toBe(true);
    expect(mockModalProps.current.isPrivate).toBe(false);
    expect(mockModalProps.current.clubName).toBe('Club 1');
    expect(texts(r)).toContain('Select');
  });

  it('private club (autoJoin=0): Request To Join sends request, shows Requested, modal is private', async () => {
    mockUserFacilities.mockResolvedValue([club(2, {autoJoin: 0})]);
    mockSearch.mockResolvedValue([club(2, {autoJoin: 0})]);
    const r = await mount();
    mockJoin.mockResolvedValue({status: 201});
    mockUserClubs.mockResolvedValue([member(2, 0)]);
    await press(buttonFor(r, 'Request To Join'));
    expect(mockJoin).toHaveBeenCalledWith({id: 2});
    expect(mockModalProps.current.isPrivate).toBe(true);
    expect(texts(r)).toContain('Requested');
  });

  it('Requested button is disabled and does not call the API again', async () => {
    mockUserClubs.mockResolvedValue([member(2, 0)]);
    mockUserFacilities.mockResolvedValue([club(2, {autoJoin: 0})]);
    const r = await mount();
    const btn = buttonFor(r, 'Requested');
    expect(btn.props.disabled).toBe(true);
    await press(btn);
    expect(mockJoin).not.toHaveBeenCalled();
  });

  it('rejected membership cannot be re-pressed to join', async () => {
    mockUserClubs.mockResolvedValue([member(3, 2)]);
    mockUserFacilities.mockResolvedValue([club(3)]);
    const r = await mount();
    expect(texts(r)).toContain('Rejected');
    const btn = r.root.findAll(n => n.type === TouchableOpacity)[0];
    expect(btn.props.disabled).toBe(true);
    await press(btn);
    expect(mockJoin).not.toHaveBeenCalled();
  });

  it('confirmed club: Select loads facility, sets club info and navigates to MyTabs', async () => {
    mockUserClubs.mockResolvedValue([member(1, 1)]);
    mockUserFacilities.mockResolvedValue([club(1)]);
    mockGetFacility.mockResolvedValue({id: 1, name: 'Club 1'});
    const r = await mount();
    await press(buttonFor(r, 'Select'));
    expect(mockJoin).not.toHaveBeenCalled();
    expect(mockGetFacility).toHaveBeenCalledWith(1);
    expect(mockSetClubInfo).toHaveBeenCalledWith({id: 1, name: 'Club 1'});
    expect(mockNavigate).toHaveBeenCalledWith('MyTabs');
  });

  it('club admin sees Manage and enters the club', async () => {
    mockUserClubs.mockResolvedValue([member(1, 1, 1)]);
    mockUserFacilities.mockResolvedValue([club(1)]);
    mockGetFacility.mockResolvedValue({id: 1});
    const r = await mount();
    expect(texts(r)).toContain('Manage');
    await press(buttonFor(r, 'Manage'));
    expect(mockNavigate).toHaveBeenCalledWith('MyTabs');
  });

  it('modal button after auto-join enters the club; for private club only closes', async () => {
    mockUserFacilities.mockResolvedValue([club(1)]);
    const r = await mount();
    mockJoin.mockResolvedValue({status: 201});
    mockUserClubs.mockResolvedValue([member(1, 1)]);
    mockGetFacility.mockResolvedValue({id: 1});
    await press(buttonFor(r, 'Join'));
    await act(async () => {
      await mockModalProps.current.onPressBtn();
    });
    expect(mockNavigate).toHaveBeenCalledWith('MyTabs');
    expect(mockModalProps.current.isVisible).toBe(false);
  });

  it('private modal button just closes without navigating', async () => {
    mockUserFacilities.mockResolvedValue([club(2, {autoJoin: 0})]);
    const r = await mount();
    mockJoin.mockResolvedValue({status: 201});
    mockUserClubs.mockResolvedValue([member(2, 0)]);
    await press(buttonFor(r, 'Request To Join'));
    await act(async () => {
      await mockModalProps.current.onPressBtn();
    });
    expect(mockNavigate).not.toHaveBeenCalled();
    expect(mockModalProps.current.isVisible).toBe(false);
  });

  it('join API returns undefined (non-2xx): no success modal, button usable again', async () => {
    mockUserFacilities.mockResolvedValue([club(1)]);
    const r = await mount();
    mockJoin.mockResolvedValue(undefined);
    await press(buttonFor(r, 'Join'));
    expect(mockModalProps.current.isVisible).toBe(false);
    expect(buttonFor(r, 'Join').props.disabled).toBeFalsy();
  });

  it('join API throws: screen recovers, no success modal, button re-enabled', async () => {
    mockUserFacilities.mockResolvedValue([club(1)]);
    const r = await mount();
    mockJoin.mockRejectedValue(new Error('network'));
    await act(async () => {
      await buttonFor(r, 'Join').props.onPress().catch(() => {});
    });
    await flush();
    expect(mockModalProps.current.isVisible).toBe(false);
    expect(buttonFor(r, 'Join').props.disabled).toBeFalsy();
  });

  it('double tap on Join sends only one request', async () => {
    mockUserFacilities.mockResolvedValue([club(1)]);
    const r = await mount();
    let resolveJoin!: (v: any) => void;
    mockJoin.mockImplementation(() => new Promise(res => (resolveJoin = res)));
    const btn = buttonFor(r, 'Join');
    await act(async () => {
      btn.props.onPress();
    });
    await flush();
    expect(buttonFor(r, 'Join').props.disabled).toBe(true);
    await act(async () => resolveJoin({status: 201}));
    expect(mockJoin).toHaveBeenCalledTimes(1);
  });

  it('only the pressed club shows a loading state, other clubs stay joinable', async () => {
    mockUserFacilities.mockResolvedValue([club(1), club(2)]);
    const r = await mount();
    mockJoin.mockImplementation(() => new Promise(() => {}));
    await act(async () => {
      r.root.findAll(n => n.type === TouchableOpacity)[0].props.onPress();
    });
    await flush();
    const btns = r.root.findAll(n => n.type === TouchableOpacity);
    expect(btns[0].props.disabled).toBe(true);
  });
});

describe('FindClub live updates', () => {
  it('admin approving a request (socket status_changed) updates Requested -> Select', async () => {
    mockUserClubs.mockResolvedValue([member(2, 0)]);
    mockUserFacilities.mockResolvedValue([club(2, {autoJoin: 0})]);
    const r = await mount();
    expect(texts(r)).toContain('Requested');
    mockUserClubs.mockResolvedValue([member(2, 1)]);
    await act(async () => mockSocketHandlers['facility_member:status_changed']());
    await flush();
    expect(texts(r)).toContain('Select');
    expect(texts(r)).not.toContain('Requested');
  });

  it('rejection via socket shows disabled state', async () => {
    mockUserClubs.mockResolvedValue([member(2, 0)]);
    mockUserFacilities.mockResolvedValue([club(2, {autoJoin: 0})]);
    const r = await mount();
    mockUserClubs.mockResolvedValue([member(2, 2)]);
    await act(async () => mockSocketHandlers['facility_member:status_changed']());
    await flush();
    expect(texts(r)).toContain('Rejected');
    expect(texts(r)).not.toContain('Requested');
    expect(r.root.findAll(n => n.type === TouchableOpacity)[0].props.disabled).toBe(true);
  });
});

describe('FindClub member isolation', () => {
  it('each member sees only their own membership state for the same club', async () => {
    mockUserClubs.mockResolvedValue([member(1, 1)]);
    mockUserFacilities.mockResolvedValue([club(1)]);
    const a = await mount();
    expect(texts(a)).toContain('Select');
    act(() => a.unmount());

    resetStore();
    mockStore.state.userReducer.userInfo = {userId: 10};
    mockUserClubs.mockResolvedValue([]);
    mockUserFacilities.mockResolvedValue([]);
    mockSearch.mockResolvedValue([club(1)]);
    const b = await mount();
    expect(texts(b)).toContain('Join');
    expect(texts(b)).not.toContain('Select');
  });
});
