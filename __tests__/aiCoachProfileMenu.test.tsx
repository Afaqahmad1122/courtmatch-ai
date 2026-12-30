/**
 * Profile menu: the AI Coach entry sits right under Guest Passes and above Club Credit, keeps
 * the row style of its neighbours, opens the AI Coach screen, and leaves the other items as
 * they were.
 */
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
const fnModule = () =>
  new Proxy({ __esModule: true }, { get: (t: any, k) => (k in t ? t[k] : jest.fn()) });
jest.mock('../src/redux/actions/userActions', () => fnModule());
jest.mock('../src/redux/actions/appActions', () => fnModule());
jest.mock('../src/redux/actions/clubActions', () => fnModule());
jest.mock('../src/redux/actions/generalActions', () => fnModule());
jest.mock('../src/utils/impersonate', () => fnModule());
jest.mock('../src/services/V1/actions', () => fnModule());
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

const club = (over: object = {}) => ({ id: 7, name: 'Club', allowGuest: 1, allowClubCredit: true, ...over });
const state = (clubInfo: any) => ({
  appReducer: { language: 'en' },
  userReducer: {
    userClubs: [{ facilityId: 7, roleId: 2, admin: 0 }],
    userInfo: { firstName: 'M', lastName: 'A', email: 'm@example.com', permissions: [] },
    userMemberships: [],
    impersonate: null,
  },
  clubReducer: { clubInfo },
});

const menu = async (clubInfo: any) => {
  mockState = state(clubInfo);
  let r!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    r = ReactTestRenderer.create(<ProfileScreen />);
  });
  // Let FlatList finish its batched rendering inside act.
  await act(async () => {
    await new Promise<void>(res => setTimeout(() => res(), 50));
  });
  const rows = r.root.findAll(
    n => typeof n.props.onPress === 'function' && n.props.style?.[1]?.height !== undefined,
  );
  return {
    r,
    rows,
    labels: rows.map(row =>
      row
        .findAllByType(Text)
        .map(tn => [tn.props.children].flat().join(''))
        .filter(Boolean)[0],
    ),
  };
};

beforeEach(() => jest.clearAllMocks());

describe('Profile menu – AI Coach', () => {
  it('places AI Coach between Guest Passes and Club Credit', async () => {
    const { labels } = await menu(club());
    const guest = labels.indexOf('Guest Passes');
    const coach = labels.indexOf('AI Coach');
    const credit = labels.indexOf('Club Credit');
    expect(guest).toBeGreaterThanOrEqual(0);
    expect(coach).toBe(guest + 1);
    expect(credit).toBe(coach + 1);
  });

  it('opens the AI Coach screen', async () => {
    const { rows, labels } = await menu(club());
    act(() => rows[labels.indexOf('AI Coach')].props.onPress());
    expect(mockNav.navigate).toHaveBeenCalledWith('AiCoach');
  });

  it('uses the same row style as its neighbours', async () => {
    const { rows, labels } = await menu(club());
    const style = (label: string) => JSON.stringify(rows[labels.indexOf(label)].props.style);
    expect(style('AI Coach')).toBe(style('Guest Passes'));
    expect(style('AI Coach')).toBe(style('Club Credit'));
  });

  it('stays in place when the club hides Guest Passes or Club Credit', async () => {
    const noGuest = (await menu(club({ allowGuest: 0 }))).labels;
    expect(noGuest).not.toContain('Guest Passes');
    expect(noGuest[noGuest.indexOf('AI Coach') + 1]).toBe('Club Credit');

    const noCredit = (await menu(club({ allowClubCredit: false }))).labels;
    expect(noCredit).not.toContain('Club Credit');
    expect(noCredit[noCredit.indexOf('AI Coach') - 1]).toBe('Guest Passes');
  });

  it('keeps the other menu items and their order unchanged', async () => {
    const { labels } = await menu(club());
    // The menu before AI Coach was added, for a member of a club with guests and credit.
    expect(labels.filter(l => l !== 'AI Coach')).toEqual([
      'Membership',
      'Members',
      'My Family',
      'My Racquets',
      'Guest Passes',
      'Club Credit',
      'My Payment',
      'Contact Us',
      'Notification setting',
      'Logout',
    ]);
    expect(labels.filter(l => l === 'AI Coach')).toHaveLength(1);
  });
});
