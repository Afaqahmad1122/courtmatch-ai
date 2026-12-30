import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';

jest.mock('react-native-css-interop', () => ({createInteropElement: require('react').createElement}));
jest.mock('react-native-css-interop/jsx-runtime', () => require('react/jsx-runtime'));
jest.mock('react-native-css-interop/jsx-dev-runtime', () => require('react/jsx-dev-runtime'));
jest.mock('react-i18next', () => ({useTranslation: () => ({t: (k: string) => k})}));
jest.mock('react-native-actions-sheet', () => ({SheetManager: {show: jest.fn()}}));
jest.mock('react-native-toast-message', () => ({__esModule: true, default: {show: jest.fn()}}));
jest.mock('react-native-get-location', () => ({__esModule: true, default: {getCurrentPosition: jest.fn()}}));
jest.mock('react-native-gesture-handler', () => ({
  Pressable: (p: any) => require('react').createElement('View', null, p.children),
  BorderlessButton: (p: any) => require('react').createElement('View', null, p.children),
}));
jest.mock('@stripe/stripe-react-native', () => ({
  initPaymentSheet: jest.fn(),
  isPlatformPaySupported: jest.fn(),
  presentPaymentSheet: jest.fn(),
}));
jest.mock('@react-navigation/native', () => ({
  DefaultTheme: {colors: {}},
  useNavigation: () => ({navigate: jest.fn()}),
}));
jest.mock('@d11/react-native-fast-image', () => (props: any) => require('react').createElement('MockImage', props));
jest.mock('../src/assets/icons', () => new Proxy({}, {get: () => () => null}));
jest.mock('../src/assets/icons/svg/Scanner', () => () => null);
jest.mock('../src/components/ProfilePlaceholder', () => (p: any) => require('react').createElement('MockPlaceholder', p));
jest.mock('../src/constants/theme', () => ({
  myColors: new Proxy({}, {get: () => '#000'}),
  lightTheme: {colors: {background: '#fff'}},
}));
jest.mock('../src/constants/font.style', () => ({__esModule: true, default: {}}));
jest.mock('../src/constants/data', () => ({
  RentalsData: [],
  calendarAssetsHandler: () => ({icon: null}),
}));
jest.mock('../src/constants/golobalStyle', () => ({
  useGlobalStyles: () => new Proxy({}, {get: () => ({})}),
  useLanguageStyles: () => ({flexDirection: 'row'}),
}));
jest.mock('../src/utils/responsive', () => ({normalize: (n: number) => n}));
jest.mock('../src/components/style', () => ({__esModule: true, default: new Proxy({}, {get: () => ({})})}));
jest.mock('../src/components/LocationRecoveryNotice', () => () => null);
jest.mock('../src/redux/hooks', () => ({
  useAppSelector: (sel: any) =>
    sel({
      clubReducer: {clubInfo: {id: 1}},
      userReducer: {userInfo: {userId: 999}, impersonate: false},
      generalReducer: {locationStatus: 'granted'},
    }),
}));
jest.mock('../src/hooks/useReservationWaiverGate', () => ({
  useReservationWaiverGate: () => ({gate: jest.fn(), isBusy: false}),
}));
jest.mock('../src/utils/useFacilityPermission', () => ({useFacilityPermission: () => ({canManageReservation: false})}));
jest.mock('../src/utils/useIsFacilityAdmin', () => ({useIsFacilityAdmin: () => false}));
jest.mock('../src/utils/locationStatus', () => ({isLocationBlocked: () => false}));
jest.mock('../src/utils/checkinWindow', () => ({useCheckinWindowOpen: () => false}));
jest.mock('../src/utils/checkinDistance', () => ({
  getCheckinDistanceMiles: jest.fn(),
  isWithinCheckinDistance: jest.fn(),
  resolveCheckinDistanceLimit: jest.fn(),
}));
jest.mock('../src/screens/home/reservationEditHelpers', () => ({reservationChargeTotal: () => 21}));
jest.mock('../src/services/V1/axios', () => ({__esModule: true, default: {post: jest.fn()}}));
jest.mock('../src/services/V1/actions', () => ({
  updatePaymentAction: jest.fn(),
  updateReservationCourtAction: jest.fn(),
}));
jest.mock('../src/utils/functions', () => ({
  getReservationStatusDisplay: () => ({label: 'Confirmed', bgColor: '#fff', textColor: '#000'}),
  checkImageUri: (u?: string) => (u && u.startsWith('https') ? u : false),
  timeDifferenceWithMoment: jest.fn(() => ({})),
}));

import BookingCard from '../src/components/BookingCard';
import ImageWrapper from '../src/components/ImageWrapper';

const render = (el: React.ReactElement) => {
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(el);
  });
  return r;
};
const texts = (r: ReactTestRenderer.ReactTestRenderer) =>
  r.root
    .findAll(n => (n.type as any) === 'Text' && typeof n.props.children === 'string' && /^[A-Z0-9]{1,2}$/.test(n.props.children))
    .map(n => n.props.children);
const photos = (r: ReactTestRenderer.ReactTestRenderer) =>
  r.root.findAll(n => (n.type as any) === 'MockImage' && !!n.props.source?.uri).map(n => n.props.source.uri);
const placeholders = (r: ReactTestRenderer.ReactTestRenderer) =>
  r.root.findAll(n => (n.type as any) === 'MockPlaceholder').length;

const card = (overrides: any = {}) => ({
  id: 6254,
  userId: 1,
  status: 1,
  startTime: '2099-10-20T09:30:00.000Z',
  endTime: '2099-10-20T10:30:00.000Z',
  user: {id: 1, firstName: 'Don', lastName: '1', profileImage: null},
  users: [],
  payments: [],
  supplements: [],
  ...overrides,
});
const mountCard = (overrides?: any) =>
  render(<BookingCard item={card(overrides) as any} setDetail={jest.fn()} refetch={jest.fn()} />);

describe('BookingCard owner avatar', () => {
  it('shows initials when the owner has no photo', () => {
    expect(texts(mountCard())).toContain('D1');
  });

  it('shows the photo, not initials, when the owner has one', () => {
    const r = mountCard({user: {id: 1, firstName: 'Don', lastName: 'One', profileImage: 'https://x/a.png'}});
    expect(photos(r)).toEqual(['https://x/a.png']);
    expect(texts(r)).toEqual([]);
  });

  it('treats an invalid photo url as no photo', () => {
    const r = mountCard({user: {id: 1, firstName: 'Ana', lastName: 'Bee', profileImage: 'not-a-url'}});
    expect(texts(r)).toContain('AB');
  });

  it('uses a single initial without a last name and the placeholder without any name', () => {
    expect(texts(mountCard({user: {id: 1, firstName: 'Don', lastName: null, profileImage: null}}))).toContain('D');
    const r = mountCard({user: {id: 1, firstName: '', lastName: '', profileImage: null}});
    expect(texts(r)).toEqual([]);
    expect(placeholders(r)).toBeGreaterThan(0);
  });

  it('renders no owner row when the reservation has no user', () => {
    expect(texts(mountCard({user: undefined}))).toEqual([]);
  });

  it('shows initials for players without a photo in the list card', () => {
    const r = mountCard({
      users: [
        {userId: 2, firstName: 'Bok', lastName: 'Lee', profileImage: ''},
        {userId: 3, firstName: 'Cy', lastName: undefined, profileImage: 'https://x/c.png'},
      ],
    });
    expect(texts(r)).toEqual(expect.arrayContaining(['BL']));
    expect(photos(r)).toContain('https://x/c.png');
  });
});

describe('ImageWrapper initials fallback', () => {
  const wrap = (userItems: any[]) => render(<ImageWrapper userItems={userItems} isMore />);

  it('shows initials per member without a photo and keeps photos for the rest', () => {
    const r = wrap([
      {userId: 1, firstName: 'afaq', lastName: 'ahmad'},
      {userId: 2, firstName: 'Bok', profileImage: 'https://x/b.png'},
      {userId: 3, firstName: 'Cy'},
    ]);
    expect(texts(r)).toEqual(['AA', 'C']);
    expect(photos(r)).toEqual(['https://x/b.png']);
  });

  it('keeps the old placeholder for members without any name', () => {
    const r = wrap([{userId: 1, firstName: '', lastName: ''}, {userId: 2}]);
    expect(texts(r)).toEqual([]);
  });

  it('caps at four avatars', () => {
    const members = Array.from({length: 6}, (_, i) => ({userId: i, firstName: 'U', lastName: String(i)}));
    expect(texts(wrap(members))).toHaveLength(4);
  });

  it('renders nothing for an empty list', () => {
    expect(texts(wrap([]))).toEqual([]);
  });
});
