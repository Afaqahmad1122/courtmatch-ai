/** Rental 3-dots menu: shown only for upcoming confirmed rentals; sheet exposes Edit + Cancel with the right guards. */
import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {Text} from 'react-native';
import moment from 'moment';

jest.mock('react-native-css-interop', () => ({createInteropElement: require('react').createElement}));
jest.mock('react-native-css-interop/jsx-runtime', () => require('react/jsx-runtime'));
jest.mock('react-native-css-interop/jsx-dev-runtime', () => require('react/jsx-dev-runtime'));
jest.mock('react-i18next', () => {
  const en = require('../src/translation/lang/en.json');
  return {useTranslation: () => ({t: (k: string) => en[k] ?? k, i18n: {language: 'en'}})};
});
jest.mock('i18next', () => {
  const en = require('../src/translation/lang/en.json');
  return {t: (k: string) => en[k] ?? k};
});

jest.mock('@react-navigation/native', () => ({DefaultTheme: {colors: {}}, useNavigation: () => ({navigate: jest.fn()})}));

const mockPerm = {canManageReservation: false};
jest.mock('../src/utils/useFacilityPermission', () => ({useFacilityPermission: () => mockPerm}));
jest.mock('../src/redux/hooks', () => ({
  useAppSelector: (s: any) => s({clubReducer: {clubInfo: {id: 1, timeFormat: 12}}}),
}));
jest.mock('../src/constants/golobalStyle', () => ({
  useGlobalStyles: () => ({rowBetween: {}}),
  useLanguageStyles: () => ({flexDirection: 'row'}),
}));
jest.mock('../src/constants/data', () => ({
  RentalsType: new Proxy([], {get: () => ({icon: null})}),
}));
jest.mock('../src/utils/functions', () => ({
  getStatusColors: () => ({label: 'confirmed', bgColor: '#fff', textColor: '#000'}),
}));
jest.mock('../src/services/V1/actions', () => ({
  checkInRentalAction: jest.fn(),
  checkOutRentalAction: jest.fn(),
}));
jest.mock('@d11/react-native-fast-image', () => () => null);
jest.mock('../src/components/ProfilePlaceholder', () => () => null);
jest.mock('../src/components/ImageWrapper', () => () => null);
jest.mock('../src/assets/icons', () => {
  const {Text: T} = require('react-native');
  return {
    MoreSvg: () => <T>more-icon</T>,
    TimerSvg: () => null,
    BillSvg: () => null,
    CloseSvg: () => null,
    CourtSvg: () => null,
    ProgramCalendarSvg: () => null,
  };
});
jest.mock('../src/components/BookingCalendar', () => ({}));

import RentalCard from '../src/components/RentalCard';
import ResDetailRentalBottomSheet from '../src/components/ResDetailRentalBottomSheet';

const FMT = 'YYYY-MM-DD HH:mm:ss';
const rental = (over: any = {}) => ({
  id: 5,
  status: 1,
  count: 1,
  userId: 9,
  resourceId: 3,
  resource: {id: 3, name: 'Tennis racket', typeId: 2},
  startTime: moment().add(3, 'hours').format(FMT),
  endTime: moment().add(4, 'hours').format(FMT),
  createdAt: moment().subtract(1, 'day').format(FMT),
  payments: [{amount: 10, paid: 1, type: 2}],
  ...over,
});

const mounted: ReactTestRenderer.ReactTestRenderer[] = [];
afterEach(() => {
  while (mounted.length) {
    const r = mounted.pop()!;
    act(() => r.unmount());
  }
});

const textsOf = (r: ReactTestRenderer.ReactTestRenderer) => r.root.findAllByType(Text).map(n => n.props.children).flat();

const renderCard = (item: any, setDetailRental = jest.fn()) => {
  let r: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(<RentalCard item={item} setDetailRental={setDetailRental} />);
  });
  mounted.push(r!);
  return {r: r!, setDetailRental};
};

const pressableOf = (r: ReactTestRenderer.ReactTestRenderer, label: string) => {
  let node: any = r.root.findAllByType(Text).find(t => t.props.children === label);
  while (node && typeof node.props.onPress !== 'function') node = node.parent;
  return node;
};

const hasMore = (r: ReactTestRenderer.ReactTestRenderer) => textsOf(r).includes('more-icon');

describe('RentalCard 3-dots visibility', () => {
  beforeEach(() => {
    mockPerm.canManageReservation = false;
  });

  it('shows for an upcoming confirmed rental (member)', () => {
    expect(hasMore(renderCard(rental()).r)).toBe(true);
  });

  it('shows for an upcoming confirmed rental (admin)', () => {
    mockPerm.canManageReservation = true;
    expect(hasMore(renderCard(rental()).r)).toBe(true);
  });

  it('hides for a past rental (member)', () => {
    const past = rental({
      startTime: moment().subtract(5, 'hours').format(FMT),
      endTime: moment().subtract(4, 'hours').format(FMT),
    });
    expect(hasMore(renderCard(past).r)).toBe(false);
  });

  it('hides for a past rental even for admins', () => {
    mockPerm.canManageReservation = true;
    const past = rental({
      startTime: moment().subtract(5, 'hours').format(FMT),
      endTime: moment().subtract(4, 'hours').format(FMT),
    });
    expect(hasMore(renderCard(past).r)).toBe(false);
  });

  it('hides for a cancelled rental even if its slot is in the future', () => {
    expect(hasMore(renderCard(rental({status: -1})).r)).toBe(false);
  });

  it('hides for a failed rental (status 0)', () => {
    expect(hasMore(renderCard(rental({status: 0})).r)).toBe(false);
  });

  it('hides once the rental end time has just passed', () => {
    const justEnded = rental({
      startTime: moment().subtract(2, 'hours').format(FMT),
      endTime: moment().subtract(1, 'seconds').format(FMT),
    });
    expect(hasMore(renderCard(justEnded).r)).toBe(false);
  });

  it('shows for an in-progress rental that has not ended yet', () => {
    const live = rental({
      startTime: moment().subtract(1, 'hours').format(FMT),
      endTime: moment().add(1, 'hours').format(FMT),
    });
    expect(hasMore(renderCard(live).r)).toBe(true);
  });

  it('tapping the dots hands the rental to setDetailRental', () => {
    const item = rental();
    const {r, setDetailRental} = renderCard(item);
    const dots = pressableOf(r, 'more-icon');
    expect(dots).toBeTruthy();
    act(() => dots.props.onPress());
    expect(setDetailRental).toHaveBeenCalledTimes(1);
    expect(setDetailRental.mock.calls[0][0].item).toBe(item);
  });
});

const renderSheet = (item: any, props: any = {}) => {
  const onCancel = jest.fn();
  const onConfirm = jest.fn();
  const onClose = jest.fn();
  let r: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(
      <ResDetailRentalBottomSheet
        timeFormat={12}
        canManage
        onCancel={onCancel}
        onConfirm={onConfirm}
        onClose={onClose}
        item={{item, colors: {bgColor: '#eee', textColor: '#111'}} as any}
        {...props}
      />,
    );
  });
  return {r: r!, onCancel, onConfirm, onClose};
};

const pressText = (r: ReactTestRenderer.ReactTestRenderer, label: string) => {
  const btn = pressableOf(r, label);
  expect(btn).toBeTruthy();
  act(() => btn.props.onPress());
};

describe('ResDetailRentalBottomSheet actions', () => {
  it('shows both Edit and Cancel for an upcoming confirmed rental the user can manage', () => {
    const {r} = renderSheet(rental());
    const t = textsOf(r);
    expect(t).toContain('Edit rental');
    expect(t).toContain('Cancel rental');
  });

  it('Edit calls onConfirm and Cancel calls onCancel, independently', () => {
    const {r, onConfirm, onCancel} = renderSheet(rental());
    pressText(r, 'Edit rental');
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
    pressText(r, 'Cancel rental');
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('hides Edit and Cancel when the user cannot manage the rental', () => {
    const t = textsOf(renderSheet(rental(), {canManage: false}).r);
    expect(t).not.toContain('Edit rental');
    expect(t).not.toContain('Cancel rental');
  });

  it('hides Edit and Cancel for a cancelled rental', () => {
    const t = textsOf(renderSheet(rental({status: -1})).r);
    expect(t).not.toContain('Edit rental');
    expect(t).not.toContain('Cancel rental');
  });

  it('hides Edit and Cancel for a past rental', () => {
    const past = rental({
      startTime: moment().subtract(5, 'hours').format(FMT),
      endTime: moment().subtract(4, 'hours').format(FMT),
    });
    const t = textsOf(renderSheet(past).r);
    expect(t).not.toContain('Edit rental');
    expect(t).not.toContain('Cancel rental');
  });
});
