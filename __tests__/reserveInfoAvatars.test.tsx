import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';

jest.mock('react-native-css-interop', () => ({createInteropElement: require('react').createElement}));
jest.mock('react-native-css-interop/jsx-runtime', () => require('react/jsx-runtime'));
jest.mock('react-native-css-interop/jsx-dev-runtime', () => require('react/jsx-dev-runtime'));
jest.mock('react-i18next', () => ({useTranslation: () => ({t: (k: string) => k})}));
jest.mock('react-native-actions-sheet', () => ({SheetManager: {show: jest.fn()}}));
jest.mock('react-native-safe-area-context', () => ({SafeAreaView: (p: any) => require('react').createElement('View', null, p.children)}));
jest.mock('react-native-gesture-handler', () => ({
  Pressable: (p: any) => require('react').createElement('View', null, p.children),
  ScrollView: (p: any) => require('react').createElement('View', null, p.children),
}));
jest.mock('react-native-toast-message', () => ({__esModule: true, default: {show: jest.fn()}}));
jest.mock('@stripe/stripe-react-native', () => ({
  initPaymentSheet: jest.fn(),
  isPlatformPaySupported: jest.fn(async () => false),
  presentPaymentSheet: jest.fn(),
}));
jest.mock('@react-navigation/native', () => ({
  DefaultTheme: {colors: {}},
  useNavigation: () => ({navigate: jest.fn(), goBack: jest.fn()}),
}));
jest.mock('@d11/react-native-fast-image', () => (props: any) => require('react').createElement('MockImage', props));
jest.mock('../src/assets/icons', () => {
  const stub = () => null;
  return new Proxy({}, {get: () => stub});
});
jest.mock('../src/assets/icons/svg/Scanner', () => () => null);
jest.mock('../src/constants/theme', () => ({
  myColors: new Proxy({}, {get: () => '#000'}),
  lightTheme: {colors: {background: '#fff'}},
}));
jest.mock('../src/constants/font.style', () => ({__esModule: true, default: {}}));
jest.mock('../src/constants/golobalStyle', () => ({
  useGlobalStyles: () => new Proxy({}, {get: () => ({})}),
  useLanguageStyles: () => ({flexDirection: 'row'}),
}));
jest.mock('../src/utils/responsive', () => ({normalize: (n: number) => n}));
jest.mock('../src/components/style', () => ({__esModule: true, default: new Proxy({}, {get: () => ({})})}));
jest.mock('../src/components/MyHeader', () => () => null);
jest.mock('../src/components/LocationRecoveryNotice', () => () => null);
jest.mock('../src/redux/hooks', () => ({
  useAppSelector: (sel: any) =>
    sel({
      clubReducer: {clubInfo: {id: 1, address: {line1: 'Club'}}},
      userReducer: {userInfo: {userId: 999}, impersonate: false},
      generalReducer: {locationStatus: 'granted'},
    }),
}));
jest.mock('../src/hooks/useReservationWaiverGate', () => ({
  useReservationWaiverGate: () => ({ensureSigned: jest.fn(), isChecking: false}),
}));
jest.mock('../src/hooks/useClubInstructors', () => ({useClubInstructors: () => new Map()}));
jest.mock('../src/utils/useIsFacilityAdmin', () => ({useIsFacilityAdmin: () => false}));
jest.mock('../src/utils/locationStatus', () => ({isLocationBlocked: () => false}));
jest.mock('../src/utils/checkinWindow', () => ({isCheckinWindowOpen: () => false}));
jest.mock('../src/utils/checkinDistance', () => ({
  getCheckinDistanceMiles: jest.fn(),
  isWithinCheckinDistance: jest.fn(),
  resolveCheckinDistanceLimit: jest.fn(),
}));
jest.mock('../src/services/V1/axios', () => ({__esModule: true, default: {post: jest.fn(), get: jest.fn()}}));
jest.mock('../src/services/V1/actions', () => ({
  getReservationInfoAction: jest.fn(),
  updatePaymentAction: jest.fn(),
  updateReservationCourtAction: jest.fn(),
}));
jest.mock('../src/utils/functions', () => {
  const namePart = (v?: string | null) => (v == null ? '' : String(v).trim());
  return {
    addProfileImageToData: jest.fn(),
    formatFullName: (p?: any) => `${namePart(p?.firstName) || namePart(p?.name)} ${namePart(p?.lastName)}`.trim(),
    getReservationStatusDisplay: () => ({label: 'Confirmed', bgColor: '#fff', textColor: '#000'}),
    goBackHandler: jest.fn(),
    timeDifferenceWithMoment: jest.fn(() => ({})),
  };
});

import ReserveInfo from '../src/screens/home/ReserveInfo';
import PersonAvatar from '../src/components/PersonAvatar';
import {getReservationInfoAction} from '../src/services/V1/actions';

const infoMock = getReservationInfoAction as jest.Mock;

const mount = async (members: any[], reservation: any) => {
  infoMock.mockResolvedValue([members, reservation]);
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = ReactTestRenderer.create(<ReserveInfo route={{params: {id: 5}}} />);
  });
  return tree;
};

const avatars = (tree: ReactTestRenderer.ReactTestRenderer) =>
  tree.root.findAll(n => n.props && 'firstName' in n.props && 'uri' in n.props).map(n => n.props);
const photos = (tree: ReactTestRenderer.ReactTestRenderer) =>
  tree.root.findAll(n => (n.type as any) === 'MockImage' && !!n.props.source?.uri).map(n => n.props.source.uri);
const shownInitials = (tree: ReactTestRenderer.ReactTestRenderer) =>
  tree.root.findAll(n => (n.type as any) === 'Text' && typeof n.props.children === 'string' && /^[A-Z0-9]{1,2}$/.test(n.props.children))
    .map(n => n.props.children);

const base = {
  id: 6254,
  userId: 1,
  startTime: '2026-10-20T09:30:00.000Z',
  endTime: '2026-10-20T10:30:00.000Z',
  status: 'confirmed',
  guests: [],
};

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, 'log').mockImplementation(() => {});
});

describe('ReserveInfo member avatars', () => {
  it('shows initials for booked-by and players without a photo', async () => {
    const tree = await mount(
      [
        {id: 1, firstName: 'Don', lastName: '1', profileImage: null},
        {id: 2, firstName: 'Bok', lastName: 'Lee', profileImage: ''},
        {id: 3, firstName: 'Don', lastName: 'Smith', profileImage: undefined},
      ],
      {...base, users: [{userId: 2}, {userId: 3}]},
    );
    const rendered = shownInitials(tree);
    expect(rendered).toEqual(expect.arrayContaining(['D1', 'BL', 'DS']));
    expect(photos(tree)).toEqual([]);
  });

  it('uses the photo instead of initials when the member has one', async () => {
    const tree = await mount(
      [
        {id: 1, firstName: 'Don', lastName: 'One', profileImage: 'https://x/a.png'},
        {id: 2, firstName: 'Bok', lastName: 'Lee', profileImage: 'https://x/b.png'},
      ],
      {...base, users: [{userId: 2}]},
    );
    expect(shownInitials(tree)).toEqual([]);
    expect(photos(tree)).toEqual(expect.arrayContaining(['https://x/a.png', 'https://x/b.png']));
  });

  it('falls back to a single initial when the member has no last name', async () => {
    const tree = await mount(
      [
        {id: 1, firstName: 'Don', profileImage: null},
        {id: 2, firstName: 'Bok', lastName: null, profileImage: null},
      ],
      {...base, users: [{userId: 2}]},
    );
    expect(shownInitials(tree)).toEqual(expect.arrayContaining(['D', 'B']));
  });

  it('passes name-only members through as the first name', async () => {
    const tree = await mount([{id: 1, name: 'Zoe', profileImage: null}], {...base, users: []});
    expect(avatars(tree).some(p => p.firstName === 'Zoe')).toBe(true);
    expect(shownInitials(tree)).toContain('Z');
  });

  it('keeps the reservation-user lastName when the member lookup has none', async () => {
    const tree = await mount(
      [{id: 1, firstName: 'Don', lastName: 'One', profileImage: null}],
      {...base, users: [{userId: 77, lastName: 'Khan'}]},
    );
    expect(avatars(tree).some(p => p.lastName === 'Khan')).toBe(true);
  });

  it('shows the placeholder only when no name exists at all', async () => {
    const tree = await mount([{id: 1, profileImage: null}], {...base, users: []});
    expect(shownInitials(tree)).toEqual([]);
  });

  it('handles an empty reservation lookup without crashing', async () => {
    const tree = await mount([], {...base, users: []});
    expect(tree.toJSON()).toBeTruthy();
  });
});
