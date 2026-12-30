import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { Alert, Modal, Platform } from 'react-native';

jest.mock('react-native-css-interop', () => ({ createInteropElement: require('react').createElement }));
jest.mock('react-native-css-interop/jsx-runtime', () => require('react/jsx-runtime'));
jest.mock('react-native-css-interop/jsx-dev-runtime', () => require('react/jsx-dev-runtime'));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (k: string) => k, i18n: { language: 'en' } }) }));
jest.mock('react-native-modal', () => ({ __esModule: true, default: ({ isVisible, children }: any) => (isVisible ? children : null) }));

jest.mock('@react-navigation/native', () => {
  const R = require('react');
  return {
    DefaultTheme: { colors: {} },
    useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn() }),
    useFocusEffect: (cb: any) => R.useEffect(cb, [cb]),
  };
});
jest.mock('../src/redux/hooks', () => ({
  useAppSelector: (fn: any) =>
    fn({
      clubReducer: { clubInfo: { id: 1 } },
      userReducer: {
        userInfo: { userId: 1 },
        userMemberships: [
          { id: 5, master: 1, membership: { facilityMembership: { facilityId: 1, membershipType: 'family', adultCount: 2, childCount: 2 } } },
        ],
      },
    }),
}));
jest.mock('react-native-actions-sheet', () => ({ SheetManager: { show: jest.fn() } }));
jest.mock('react-native-linear-gradient', () => 'LinearGradient');
jest.mock('@d11/react-native-fast-image', () => ({ __esModule: true, default: 'FastImage' }));
jest.mock('react-native-gesture-handler', () => ({ ScrollView: require('react-native').ScrollView }));
jest.mock('../src/components/MyHeader', () => () => null);
jest.mock('../src/components/FamilyRequestsBanner', () => () => null);
jest.mock('../src/components/ProfilePlaceholder', () => () => null);
jest.mock('../src/components/DropdownComponent', () => ({ __esModule: true, default: () => null }));
jest.mock('../src/hooks/useAbortOnUnmount', () => ({ useAbortOnUnmount: () => undefined }));
jest.mock('../src/components/TitleText', () => {
  const { Text } = require('react-native');
  return { __esModule: true, default: ({ children }: any) => <Text>{children}</Text> };
});
jest.mock('../src/assets/icons', () => {
  const { View } = require('react-native');
  const make = () => (p: any) => <View {...p} />;
  return new Proxy({ __esModule: true }, { get: (t: any, k: string) => (k in t ? t[k] : make()) });
});

const mockDelete = jest.fn();
const mockDeleteTemp = jest.fn();
const mockGetMembers = jest.fn();
jest.mock('../src/services/V1/actions', () => ({
  __esModule: true,
  deleteFamilyMemberAction: (...a: any[]) => mockDelete(...a),
  deleteTemporaryFamilyMemberAction: (...a: any[]) => mockDeleteTemp(...a),
  getMembershipMembersAction: (...a: any[]) => mockGetMembers(...a),
  getFamilyActivityAction: jest.fn().mockResolvedValue({ data: [], total: 0 }),
}));

import MyFamily from '../src/screens/profile/MyFamily';

const rows = [
  { id: 10, userId: 1, master: 1, memberType: 1, firstName: 'Alen', lastName: 'Wood' },
  { id: 11, userId: 2, master: 0, memberType: 1, firstName: 'Bella', lastName: 'Wood', temporary: false },
];

const textsOf = (r: ReactTestRenderer.ReactTestRenderer) =>
  r.root.findAll(n => (n.type as any) === 'Text').map(n => [].concat(n.props.children).join(''));
const pressText = (r: ReactTestRenderer.ReactTestRenderer, label: string) => {
  const t = r.root.findAll(n => (n.type as any) === 'Text' && [].concat(n.props.children).join('') === label);
  if (!t.length) return null;
  let node: any = t[t.length - 1];
  while (node && !node.props?.onPress) node = node.parent;
  return node;
};

let alertSpy: jest.SpyInstance;
const mount = async () => {
  let r!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => { r = ReactTestRenderer.create(<MyFamily />); });
  return r;
};
const openMenuAndRemove = async (r: ReactTestRenderer.ReactTestRenderer) => {
  const more = r.root.findAll(n => n.props?.onPress && n.props?.hitSlop === 10);
  await act(async () => { more[0].props.onPress({ nativeEvent: { pageX: 10, pageY: 10 } }); });
  await act(async () => { pressText(r, 'remove_member')!.props.onPress(); });
};
const dismissMenu = async (r: ReactTestRenderer.ReactTestRenderer) => {
  const menu = r.root.findAllByType(Modal)[0];
  await act(async () => { menu.props.onDismiss?.(); });
};

beforeEach(() => {
  jest.clearAllMocks();
  alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  mockGetMembers.mockResolvedValue({ data: rows, config: { userInfo: [] } });
});

describe.each(['ios', 'android'] as const)('MyFamily remove member (%s)', os => {
  const original = Platform.OS;
  beforeAll(() => { Object.defineProperty(Platform, 'OS', { get: () => os, configurable: true }); });
  afterAll(() => { Object.defineProperty(Platform, 'OS', { get: () => original, configurable: true }); });

  const reveal = async (r: ReactTestRenderer.ReactTestRenderer) => {
    await openMenuAndRemove(r);
    if (os === 'ios') {
      expect(pressText(r, 'remove')).toBeNull();
      await dismissMenu(r);
    }
  };

  it('shows the custom modal, never a native alert', async () => {
    const r = await mount();
    await reveal(r);
    expect(alertSpy).not.toHaveBeenCalled();
    expect(textsOf(r)).toContain('remove_from_family');
    expect(textsOf(r)).toContain('remove_member_confirm Bella Wood?');
    expect(mockDelete).not.toHaveBeenCalled();
  });

  it('confirm deletes the member and reloads the list', async () => {
    mockDelete.mockResolvedValue(true);
    const r = await mount();
    await reveal(r);
    mockGetMembers.mockClear();
    await act(async () => { await pressText(r, 'remove')!.props.onPress(); });
    expect(mockDelete).toHaveBeenCalledWith(11);
    expect(mockGetMembers).toHaveBeenCalledTimes(1);
    expect(pressText(r, 'remove')).toBeNull();
  });

  it('cancel closes without deleting', async () => {
    const r = await mount();
    await reveal(r);
    await act(async () => { pressText(r, 'cancel')!.props.onPress(); });
    expect(mockDelete).not.toHaveBeenCalled();
    expect(pressText(r, 'remove')).toBeNull();
  });

  it('a failed delete closes the modal without crashing', async () => {
    mockDelete.mockRejectedValue(new Error('x'));
    const r = await mount();
    await reveal(r);
    await act(async () => { await pressText(r, 'remove')!.props.onPress(); });
    expect(pressText(r, 'remove')).toBeNull();
  });
});
