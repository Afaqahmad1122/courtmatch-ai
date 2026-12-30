import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { Text } from 'react-native';

jest.mock('react-native-css-interop', () => ({
  createInteropElement: require('react').createElement,
}));
jest.mock('react-native-css-interop/jsx-runtime', () => require('react/jsx-runtime'));
jest.mock('react-native-css-interop/jsx-dev-runtime', () => require('react/jsx-dev-runtime'));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('react-i18next', () => {
  const en = require('../src/translation/lang/en.json');
  return { useTranslation: () => ({ t: (k: string) => en[k] ?? k, i18n: { language: 'en' } }) };
});
jest.mock('../src/translation', () => ({ __esModule: true, default: { changeLanguage: jest.fn() } }));

const mockNav = { navigate: jest.fn() };
jest.mock('@react-navigation/native', () => ({
  DefaultTheme: { colors: {} },
  useNavigation: () => mockNav,
}));

let mockState: any;
jest.mock('../src/redux/hooks', () => ({
  useAppSelector: (fn: (s: any) => any) => fn(mockState),
  useAppDispatch: () => jest.fn(),
}));

const mockSetClubInfo = jest.fn();
const mockSetChatMessages = jest.fn();
const mockSetChatList = jest.fn();
const mockSetUserInfo = jest.fn();
const mockSetLogOut = jest.fn();
const mockApplyImpersonation = jest.fn();

jest.mock('../src/redux/actions/userActions', () => ({
  __esModule: true,
  setUserInfo: (...a: any[]) => mockSetUserInfo(...a),
  setLogOut: (...a: any[]) => mockSetLogOut(...a),
}));
jest.mock('../src/redux/actions/clubActions', () => ({
  __esModule: true,
  setClubInfo: (...a: any[]) => mockSetClubInfo(...a),
}));
jest.mock('../src/redux/actions/generalActions', () => ({
  __esModule: true,
  setChatMessages: (...a: any[]) => mockSetChatMessages(...a),
  setChatList: (...a: any[]) => mockSetChatList(...a),
}));
jest.mock('../src/utils/impersonate', () => ({
  __esModule: true,
  applyImpersonation: (...a: any[]) => mockApplyImpersonation(...a),
}));
jest.mock('../src/assets/icons', () => {
  const { View } = require('react-native');
  const Icon = () => <View />;
  return new Proxy({ __esModule: true }, { get: (t: any, k) => (k in t ? t[k] : Icon) });
});
jest.mock('../src/components/MyHeader', () => () => null);
jest.mock('../src/components/ImageWrapper', () => () => null);
jest.mock('@d11/react-native-fast-image', () => () => null);
jest.mock('react-native-gesture-handler', () => ({ ScrollView: require('react-native').ScrollView }));

import ProfileScreen from '../src/screens/profile/index';
import MembersGroupIcon from '../src/assets/icons/svg/MembersGroupIcon';
import FamilyGroupIcon from '../src/assets/icons/svg/FamilyGroupIcon';
import MemberIdIcon from '../src/assets/icons/svg/MemberIdIcon';

const club = (over: object = {}) => ({ id: 7, name: 'Club', allowGuest: 1, allowClubCredit: true, ...over });
const userClub = (over: object = {}) => ({
  facilityId: 7,
  roleId: 2,
  admin: 0,
  confirmed: 1,
  memberId: 'M1',
  facility: { name: 'Club Seven' },
  ...over,
});

const baseUser = (over: object = {}) => ({
  userClubs: [userClub()],
  userInfo: {
    firstName: 'Mo',
    lastName: 'Ali',
    email: 'mo@example.com',
    permissions: [],
    createdAt: '2024-01-05T00:00:00Z',
  },
  userMemberships: [],
  impersonate: null,
  ...over,
});

const buildState = (clubInfo: any, user: object = {}) => ({
  appReducer: { language: 'en' },
  userReducer: baseUser(user),
  clubReducer: { clubInfo },
});

const textOf = (node: ReactTestRenderer.ReactTestInstance) =>
  node
    .findAllByType(Text)
    .map(tn => [tn.props.children].flat(Infinity).join(''))
    .filter(Boolean);

const getRows = (r: ReactTestRenderer.ReactTestRenderer) =>
  r.root.findAll(n => typeof n.props.onPress === 'function' && n.props.style?.[1]?.height !== undefined);

const mount = async (clubInfo: any, user: object = {}) => {
  mockState = buildState(clubInfo, user);
  let r!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    r = ReactTestRenderer.create(<ProfileScreen />);
  });
  const rows = getRows(r);
  return { r, rows, labels: rows.map(row => textOf(row)[0]) };
};

const press = (r: ReactTestRenderer.ReactTestRenderer, label: string) => {
  const row = getRows(r).find(x => textOf(x)[0] === label)!;
  expect(row).toBeDefined();
  return act(async () => {
    await row.props.onPress();
  });
};

beforeEach(() => {
  jest.clearAllMocks();
  mockApplyImpersonation.mockResolvedValue(undefined);
});

describe('ProfileScreen menu composition', () => {
  it('renders the full member menu in order, including Logout', async () => {
    const { labels } = await mount(club());
    expect(labels).toEqual([
      'Membership',
      'Members',
      'My Family',
      'My Racquets',
      'Guest Passes',
      'AI Coach',
      'Club Credit',
      'My Payment',
      'Contact Us',
      'Notification setting',
      'Logout',
    ]);
  });

  it('shows only club-independent entries when no club is selected', async () => {
    const { labels } = await mount(undefined);
    expect(labels).toEqual(['AI Coach', 'Contact Us', 'Notification setting', 'Logout']);
  });

  it('hides Guest Passes and Club Credit per club flags', async () => {
    expect((await mount(club({ allowGuest: 0 }))).labels).not.toContain('Guest Passes');
    expect((await mount(club({ allowGuest: undefined }))).labels).not.toContain('Guest Passes');
    expect((await mount(club({ allowClubCredit: false }))).labels).not.toContain('Club Credit');
    expect((await mount(club({ allowClubCredit: undefined }))).labels).toContain('Club Credit');
  });

  it('adds Stripe Connection and Settings for club admins and hides My Racquets', async () => {
    const { labels } = await mount(club(), { userClubs: [userClub({ roleId: 4, admin: 1 })] });
    expect(labels).toContain('Stripe Connection');
    expect(labels).toContain('Settings');
    expect(labels).not.toContain('My Racquets');
    expect(labels.indexOf('My Payment')).toBeLessThan(labels.indexOf('Stripe Connection'));
    expect(labels.indexOf('Settings')).toBe(labels.indexOf('Stripe Connection') + 1);
  });

  it('role 4 without admin flag gets no Stripe or Settings but still hides My Racquets', async () => {
    const { labels } = await mount(club(), { userClubs: [userClub({ roleId: 4, admin: 0 })] });
    expect(labels).not.toContain('Stripe Connection');
    expect(labels).not.toContain('Settings');
    expect(labels).not.toContain('My Racquets');
  });

  it('role 8 hides My Racquets without admin entries', async () => {
    const { labels } = await mount(club(), { userClubs: [userClub({ roleId: 8, admin: 1 })] });
    expect(labels).not.toContain('My Racquets');
    expect(labels).not.toContain('Stripe Connection');
    expect(labels).not.toContain('Settings');
  });

  it('adds Instructing Settings for instructors only', async () => {
    const instructor = await mount(club(), { userClubs: [userClub({ roleId: 9 })] });
    expect(instructor.labels).toContain('Instructing Settings');
    expect(instructor.labels).toContain('My Racquets');
    expect((await mount(club())).labels).not.toContain('Instructing Settings');
  });

  it('adds Impersonate only with permission and while not impersonating', async () => {
    const perms = { permissions: ['IMPERSONATE'] };
    const withPerm = await mount(club(), {
      userInfo: { ...baseUser().userInfo, ...perms },
    });
    expect(withPerm.labels).toContain('Impersonate');
    expect(withPerm.labels.indexOf('Impersonate')).toBe(withPerm.labels.indexOf('Contact Us') - 1);

    const whileImpersonating = await mount(club(), {
      userInfo: { ...baseUser().userInfo, ...perms },
      impersonate: 'other@example.com',
    });
    expect(whileImpersonating.labels).not.toContain('Impersonate');

    expect((await mount(club())).labels).not.toContain('Impersonate');
  });

  it('ignores a club the user has no membership row for', async () => {
    const { labels } = await mount(club({ id: 999 }), { userClubs: [userClub()] });
    expect(labels).toContain('My Racquets');
    expect(labels).not.toContain('Stripe Connection');
  });

  it('does not crash with missing userClubs, userMemberships and userInfo', async () => {
    const { labels } = await mount(club(), {
      userClubs: undefined,
      userMemberships: undefined,
      userInfo: undefined,
    });
    expect(labels).toContain('Logout');
  });

  it('renders unique rows and one separator between each pair', async () => {
    const { r, rows, labels } = await mount(club());
    expect(new Set(labels).size).toBe(labels.length);
    const lines = r.root.findAll(
      n => typeof n.type === 'string' && JSON.stringify(n.props.style ?? '').includes('"height":') && n.props.onPress === undefined && n.props.children === undefined,
    );
    expect(rows.length).toBe(labels.length);
    expect(lines.length).toBeGreaterThanOrEqual(labels.length - 1);
  });

  it('uses the dedicated Members and My Family icons inside their own rows', async () => {
    const { rows, labels } = await mount(club());
    const iconsIn = (label: string) => {
      const row = rows[labels.indexOf(label)];
      return {
        members: row.findAllByType(MembersGroupIcon).length,
        family: row.findAllByType(FamilyGroupIcon).length,
        placeholder: row.findAllByType(MemberIdIcon).length,
      };
    };
    expect(iconsIn('Members')).toEqual({ members: 1, family: 0, placeholder: 0 });
    expect(iconsIn('My Family')).toEqual({ members: 0, family: 1, placeholder: 0 });
    expect(iconsIn('Membership').placeholder).toBe(0);
  });

  it('shows a chevron on every row except Logout', async () => {
    const { rows, labels } = await mount(club());
    const childCount = (label: string) => rows[labels.indexOf(label)].props.children.filter(Boolean).length;
    expect(childCount('Membership')).toBe(2);
    expect(childCount('Logout')).toBe(1);
  });
});

describe('ProfileScreen navigation and actions', () => {
  it.each([
    ['Membership', 'Membership'],
    ['Members', 'Members'],
    ['My Family', 'MyFamily'],
    ['My Racquets', 'MyRacquets'],
    ['Guest Passes', 'GuestPass'],
    ['AI Coach', 'AiCoach'],
    ['Club Credit', 'Credit'],
    ['My Payment', 'Billing'],
    ['Contact Us', 'ContactUs'],
    ['Notification setting', 'NotificationSetting'],
  ])('%s navigates to %s', async (label, route) => {
    const { r } = await mount(club());
    await press(r, label);
    expect(mockNav.navigate).toHaveBeenCalledTimes(1);
    expect(mockNav.navigate).toHaveBeenCalledWith(route);
  });

  it('admin entries navigate to their routes', async () => {
    const { r } = await mount(club(), { userClubs: [userClub({ roleId: 4, admin: 1 })] });
    await press(r, 'Stripe Connection');
    expect(mockNav.navigate).toHaveBeenLastCalledWith('StripeConnection');
    await press(r, 'Settings');
    expect(mockNav.navigate).toHaveBeenLastCalledWith('AdminSettings');
  });

  it('Logout clears club, chats, keeps only the email, and logs out without navigating', async () => {
    const { r } = await mount(club());
    await press(r, 'Logout');
    expect(mockSetClubInfo).toHaveBeenCalledWith(undefined);
    expect(mockSetChatMessages).toHaveBeenCalledWith([]);
    expect(mockSetChatList).toHaveBeenCalledWith([]);
    expect(mockSetUserInfo).toHaveBeenCalledWith({ email: 'mo@example.com' });
    expect(mockSetLogOut).toHaveBeenCalledTimes(1);
    expect(mockNav.navigate).not.toHaveBeenCalled();
  });

  it('Logout works with no userInfo', async () => {
    const { r } = await mount(club(), { userInfo: undefined });
    await press(r, 'Logout');
    expect(mockSetUserInfo).toHaveBeenCalledWith({ email: undefined });
    expect(mockSetLogOut).toHaveBeenCalledTimes(1);
  });

  it('Logout uses the latest email after a re-render', async () => {
    const { r } = await mount(club());
    mockState = buildState(club(), {
      userInfo: { ...baseUser().userInfo, email: 'new@example.com' },
    });
    await act(async () => {
      r.update(<ProfileScreen />);
    });
    await press(r, 'Logout');
    expect(mockSetUserInfo).toHaveBeenCalledWith({ email: 'new@example.com' });
  });

  it('re-renders the menu when the selected club changes', async () => {
    const { r } = await mount(undefined);
    expect(getRows(r).length).toBe(4);
    mockState = buildState(club());
    await act(async () => {
      r.update(<ProfileScreen />);
    });
    expect(getRows(r).length).toBe(11);
    mockState = buildState(undefined);
    await act(async () => {
      r.update(<ProfileScreen />);
    });
    expect(getRows(r).length).toBe(4);
  });
});

describe('ProfileScreen impersonation banner', () => {
  const banner = (r: ReactTestRenderer.ReactTestRenderer) => {
    const t = r.root.findAll(n => n.type === Text && textOf(n).some(x => x.startsWith('Impersonating')))[0];
    let node: ReactTestRenderer.ReactTestInstance | null = t ?? null;
    while (node && typeof node.props.onPress !== 'function') node = node.parent;
    return { text: t, pressable: node };
  };

  it('is hidden when not impersonating', async () => {
    const { r } = await mount(club());
    expect(banner(r).text).toBeUndefined();
  });

  it.each([
    [{ id: 7 }, 'MyTabs'],
    [undefined, 'FindClub'],
  ])('stops impersonating and routes (%j) to %s', async (facility, route) => {
    mockApplyImpersonation.mockResolvedValue(facility);
    const { r } = await mount(club(), { impersonate: 'other@example.com' });
    const b = banner(r);
    expect(textOf(b.text).join('')).toBe('Impersonating: other@example.com');
    await act(async () => {
      await b.pressable!.props.onPress();
    });
    expect(mockSetChatMessages).toHaveBeenCalledWith([]);
    expect(mockSetChatList).toHaveBeenCalledWith([]);
    expect(mockApplyImpersonation).toHaveBeenCalledWith(undefined);
    expect(mockNav.navigate).toHaveBeenCalledWith(route);
  });
});

describe('ProfileScreen header, membership and clubs', () => {
  it('shows the user name and joined date', async () => {
    const { r } = await mount(club());
    const all = textOf(r.root);
    expect(all).toContain('Mo Ali');
    expect(all.some(x => x.startsWith('Joined') && x.includes('Jan 5, 2024'))).toBe(true);
  });

  it('opens EditProfile from the edit button', async () => {
    const { r } = await mount(club());
    const edit = r.root.findAll(n => typeof n.props.onPress === 'function' && n.props.style?.width !== undefined && n.props.style?.flexShrink === 0)[0];
    await act(async () => edit.props.onPress());
    expect(mockNav.navigate).toHaveBeenCalledWith('EditProfile');
  });

  const membership = (facilityId: number, endTime: number) => ({
    endTime,
    membership: { name: 'Gold Plan', facilityMembership: { facilityId, name: 'Gold' } },
  });
  const future = Math.floor(Date.now() / 1000) + 86400 * 30;
  const past = Math.floor(Date.now() / 1000) - 86400;

  it('shows the active membership banner for the selected club only', async () => {
    const active = await mount(club(), { userMemberships: [membership(7, future)] });
    const all = textOf(active.r.root);
    expect(all).toContain('Gold Plan');
    expect(all.some(x => x.startsWith('Exp:'))).toBe(true);

    expect(textOf((await mount(club(), { userMemberships: [membership(7, past)] })).r.root)).not.toContain('Gold Plan');
    expect(textOf((await mount(club(), { userMemberships: [membership(8, future)] })).r.root)).not.toContain('Gold Plan');
    expect(textOf((await mount(club(), { userMemberships: [] })).r.root)).not.toContain('Gold Plan');
  });

  it('matches facility ids loosely like before (string vs number)', async () => {
    const m = membership('7' as any, future);
    expect(textOf((await mount(club(), { userMemberships: [m] })).r.root)).toContain('Gold Plan');
  });

  describe('clubs list (no club selected)', () => {
    const clubs = (n: number, extra: object = {}) =>
      Array.from({ length: n }, (_, i) =>
        userClub({ facilityId: 100 + i, memberId: `ID${i}`, facility: { name: `Club ${i}` }, ...extra }),
      );

    it('lists at most 3 confirmed clubs, then all after Show more, and back', async () => {
      const { r } = await mount(undefined, { userClubs: clubs(5) });
      const names = () => textOf(r.root).filter(x => /^Club \d$/.test(x));
      expect(names()).toEqual(['Club 0', 'Club 1', 'Club 2']);

      const toggle = () => r.root.findAll(n => typeof n.props.onPress === 'function' && textOf(n).some(x => x === 'Show more' || x === 'Show less'))[0];
      await act(async () => toggle().props.onPress());
      expect(names()).toHaveLength(5);
      expect(textOf(r.root)).toContain('Show less');
      await act(async () => toggle().props.onPress());
      expect(names()).toHaveLength(3);
      expect(textOf(r.root)).toContain('Show more');
    });

    it('excludes unconfirmed clubs and shows member id and membership name', async () => {
      const list = [
        userClub({ facilityId: 1, confirmed: 0, facility: { name: 'Hidden' } }),
        userClub({ facilityId: 2, confirmed: 1, memberId: 'ABC', facility: { name: 'Shown' } }),
      ];
      const { r } = await mount(undefined, {
        userClubs: list,
        userMemberships: [
          { endTime: 1, membership: { name: 'X', facilityMembership: { facilityId: 2, name: 'Silver' } } },
        ],
      });
      const all = textOf(r.root);
      expect(all).toContain('Shown');
      expect(all).not.toContain('Hidden');
      expect(all).toContain('ID: ABC');
      expect(all).toContain('Silver');
    });

    it('is not rendered when a club is selected', async () => {
      const { r } = await mount(club(), { userClubs: clubs(2) });
      expect(textOf(r.root)).not.toContain('Clubs:');
    });

    it('handles zero clubs', async () => {
      const { r } = await mount(undefined, { userClubs: [] });
      expect(textOf(r.root)).toContain('Clubs:');
    });
  });
});
