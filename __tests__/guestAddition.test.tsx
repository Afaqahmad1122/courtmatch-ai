import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';

jest.mock('react-native-css-interop', () => ({
  createInteropElement: require('react').createElement,
}));
jest.mock('react-native-css-interop/jsx-runtime', () => require('react/jsx-runtime'));
jest.mock('react-native-css-interop/jsx-dev-runtime', () => require('react/jsx-dev-runtime'));
jest.mock('@react-navigation/native', () => ({DefaultTheme: {colors: {}}}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaProvider: ({children}: any) => children,
  SafeAreaView: ({children}: any) => children,
}));
jest.mock('react-native-gesture-handler', () => ({
  ScrollView: (props: any) => require('react').createElement('MockScroll', props, props.children),
}));
jest.mock('react-native-qrcode-svg', () => () => null);
jest.mock('../src/assets/icons', () => ({
  BackSvg: () => null,
  CloseSvg: () => null,
  ProgramCalendarSvg: () => null,
  TickSvg: () => require('react').createElement('MockTick'),
}));
jest.mock('../src/assets/icons/svg/Plus', () => () => null);
jest.mock('../src/components/Button', () => ({
  __esModule: true,
  default: (props: any) => require('react').createElement('MockButton', props),
}));
jest.mock('../src/components/DateField', () => ({__esModule: true, default: () => null}));
jest.mock('../src/components/Toggle', () => ({__esModule: true, default: () => null}));
jest.mock('../src/components/DropdownComponent', () => ({
  __esModule: true,
  default: (props: any) => require('react').createElement('MockDropdown', props),
}));
jest.mock('../src/components/TextInput', () => ({
  __esModule: true,
  default: (props: any) => require('react').createElement('MockInput', props),
}));
jest.mock('../src/components/GuestCard', () => ({
  __esModule: true,
  default: (props: any) => require('react').createElement('MockGuestCard', props),
}));
jest.mock('../src/screens/checkins/SignWaiverModal', () => ({__esModule: true, default: () => null}));
jest.mock('react-native-toast-message', () => {
  const Toast: any = () => null;
  Toast.show = jest.fn();
  return {__esModule: true, default: Toast};
});
jest.mock('../src/hooks/useAbortOnUnmount', () => ({useAbortOnUnmount: () => undefined}));
jest.mock('../src/services/socket', () => ({
  getUserSocket: () => ({on: jest.fn(), off: jest.fn()}),
}));
const mockCheckin = jest.fn();
const mockEmailCheck = jest.fn();
jest.mock('../src/services/V1/actions', () => ({
  checkinClubAction: (...args: any[]) => mockCheckin(...args),
  checkEmailAvailabilityAction: (...args: any[]) => mockEmailCheck(...args),
  getWaiverCheckinAction: jest.fn(async () => null),
  sendGuestWaiverAction: jest.fn(),
}));
let mockState: any;
jest.mock('../src/redux/hooks', () => ({
  useAppSelector: (sel: any) => sel(mockState),
}));

import Toast from 'react-native-toast-message';
import ClubAddGuests from '../src/screens/home/ClubAddGuests';
import {
  getGuestEmailConflict,
  getGuestLimit,
  isValidGuestPhone,
  normalizeGuestEmail,
} from '../src/screens/checkins/guestUtils';

const FAR_FUTURE = 4102444800;

const buildState = ({
  allowGuest = 1,
  guestMaxLimit = 0,
  maxGuest,
  passCount,
  endTime = FAR_FUTURE,
}: any = {}) => ({
  clubReducer: {clubInfo: {id: 1, name: 'Club', allowGuest, guestMaxLimit}},
  userReducer: {
    userInfo: {userId: 7, firstName: 'Kane', email: 'Kane@Club.com'},
    userClubs: [{facilityId: 1, passCount}],
    userMemberships:
      maxGuest === undefined
        ? []
        : [{endTime, membership: {facilityMembership: {facilityId: 1, maxGuest}}}],
  },
});

const navigation = {goBack: jest.fn(), replace: jest.fn()};

const render = (state: any = buildState({guestMaxLimit: 2})) => {
  mockState = state;
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(<ClubAddGuests navigation={navigation} />);
  });
  return r;
};

const inputs = (r: ReactTestRenderer.ReactTestRenderer, placeholder: string) =>
  r.root.findAll(n => (n.type as any) === 'MockInput' && n.props.placeholder === placeholder);
const type = (r: ReactTestRenderer.ReactTestRenderer, placeholder: string, value: string, i = 0) =>
  act(() => inputs(r, placeholder)[i].props.onChangeText(value));
const pickGender = (r: ReactTestRenderer.ReactTestRenderer, i = 0) =>
  act(() =>
    r.root.findAllByType('MockDropdown' as any)[i].props.onValueChange({value: 'Female'}),
  );
const pressAncestor = async (node: ReactTestRenderer.ReactTestInstance) => {
  let p: any = node;
  while (p && typeof p.props.onPress !== 'function') p = p.parent;
  await act(async () => {
    await p.props.onPress();
  });
};
const confirm = async (r: ReactTestRenderer.ReactTestRenderer, i = 0) =>
  await pressAncestor(r.root.findAllByType('MockTick' as any)[i]);
const addAnother = async (r: ReactTestRenderer.ReactTestRenderer) =>
  await pressAncestor(
    r.root.findAll(n => (n.type as any) === 'Text' && n.props.children === 'Add another guest')[0],
  );
const fillValid = (r: ReactTestRenderer.ReactTestRenderer, name: string, email: string, i = 0) => {
  type(r, 'Name', name, i);
  type(r, 'Last Name', 'Doe', i);
  type(r, 'Email', email, i);
  pickGender(r, i);
};
const cards = (r: ReactTestRenderer.ReactTestRenderer) => r.root.findAllByType('MockGuestCard' as any);
const checkinButton = (r: ReactTestRenderer.ReactTestRenderer) => r.root.findByType('MockButton' as any);
const lastToast = () => (Toast.show as jest.Mock).mock.calls.at(-1)?.[0]?.text2;

beforeEach(() => {
  jest.clearAllMocks();
  mockCheckin.mockResolvedValue({ok: true});
  mockEmailCheck.mockReset().mockResolvedValue(3);
});

describe('getGuestLimit', () => {
  it('is zero when guests are not allowed', () => {
    expect(getGuestLimit({allowGuest: 0, maxGuest: 5, guestMaxLimit: 5, passCount: 5})).toBe(0);
    expect(getGuestLimit({allowGuest: undefined, passCount: 3})).toBe(0);
    expect(getGuestLimit({allowGuest: false, passCount: 3})).toBe(0);
  });

  it('prefers the membership limit over the club limit and never falls below the pass count', () => {
    expect(getGuestLimit({allowGuest: 1, maxGuest: 2, guestMaxLimit: 9})).toBe(2);
    expect(getGuestLimit({allowGuest: 1, guestMaxLimit: 4})).toBe(4);
    expect(getGuestLimit({allowGuest: 1, maxGuest: 1, passCount: 3})).toBe(3);
    expect(getGuestLimit({allowGuest: '1', maxGuest: '2'})).toBe(2);
  });

  it('treats unreadable or negative values as zero', () => {
    expect(getGuestLimit({allowGuest: 1, maxGuest: 'abc', passCount: -2})).toBe(0);
    expect(getGuestLimit({allowGuest: 1, maxGuest: null, guestMaxLimit: undefined})).toBe(0);
    expect(getGuestLimit({allowGuest: 1, maxGuest: 2.9})).toBe(2);
  });
});

describe('isValidGuestPhone', () => {
  it('treats an empty phone as valid because it is optional', () => {
    expect(isValidGuestPhone('')).toBe(true);
    expect(isValidGuestPhone('   ')).toBe(true);
    expect(isValidGuestPhone(undefined)).toBe(true);
  });

  it('accepts common formats', () => {
    expect(isValidGuestPhone('8175551234')).toBe(true);
    expect(isValidGuestPhone('+1 (817) 555-1234')).toBe(true);
    expect(isValidGuestPhone('817.555.1234')).toBe(true);
  });

  it('rejects too short, too long and non-numeric values', () => {
    expect(isValidGuestPhone('12345')).toBe(false);
    expect(isValidGuestPhone('1234567890123456')).toBe(false);
    expect(isValidGuestPhone('abc1234567')).toBe(false);
    expect(isValidGuestPhone('817-555-12x4')).toBe(false);
  });
});

describe('ClubAddGuests', () => {
  it('rejects an incomplete guest and keeps the form open', async () => {
    const r = render();
    await confirm(r);
    expect(cards(r)).toHaveLength(0);
    expect(inputs(r, 'Name')[0].props.errTxt).toBe('First name is required.');
    expect(inputs(r, 'Last Name')[0].props.errTxt).toBe('Last name is required.');
    expect(inputs(r, 'Email')[0].props.errTxt).toBe('Email is required.');
    expect(checkinButton(r).props.disabled).toBe(true);
  });

  it.each([['plain'], ['a@b'], ['a b@c.com']])('rejects invalid email %p', async (email) => {
    const r = render();
    fillValid(r, 'Ann', email);
    await confirm(r);
    expect(cards(r)).toHaveLength(0);
    expect(inputs(r, 'Email')[0].props.errTxt).toBe('Enter a valid email.');
  });

  it('rejects whitespace-only names', async () => {
    const r = render();
    fillValid(r, '   ', 'ann@x.com');
    await confirm(r);
    expect(cards(r)).toHaveLength(0);
    expect(inputs(r, 'Name')[0].props.errTxt).toBe('First name is required.');
  });

  it('rejects a missing gender and an invalid phone', async () => {
    const r = render();
    type(r, 'Name', 'Ann');
    type(r, 'Last Name', 'Doe');
    type(r, 'Email', 'ann@x.com');
    type(r, 'Phone Number', '123');
    await confirm(r);
    expect(cards(r)).toHaveLength(0);
    expect(inputs(r, 'Phone Number')[0].props.errTxt).toBe('Enter a valid phone number.');
    pickGender(r);
    type(r, 'Phone Number', '8175551234');
    await confirm(r);
    expect(cards(r)).toHaveLength(1);
  });

  it('retains the first valid guest when a second is added and clears errors on edit', async () => {
    const r = render();
    fillValid(r, 'Ann', 'ann@x.com');
    await addAnother(r);
    expect(cards(r)).toHaveLength(1);
    expect(inputs(r, 'Name')).toHaveLength(1);
    await confirm(r);
    expect(inputs(r, 'Name')[0].props.errTxt).toBe('First name is required.');
    type(r, 'Name', 'Bob');
    expect(inputs(r, 'Name')[0].props.errTxt).toBeUndefined();
    expect(cards(r)[0].props.item.firstName).toBe('Ann');
  });

  it('does not add a new guest while the pending one is invalid', async () => {
    const r = render();
    type(r, 'Name', 'Ann');
    await addAnother(r);
    expect(inputs(r, 'Name')).toHaveLength(1);
    expect(cards(r)).toHaveLength(0);
  });

  it('enforces the configured guest limit', async () => {
    const r = render(buildState({guestMaxLimit: 2}));
    fillValid(r, 'Ann', 'ann@x.com');
    await addAnother(r);
    fillValid(r, 'Bob', 'bob@x.com');
    await addAnother(r);
    expect(cards(r)).toHaveLength(2);
    expect(inputs(r, 'Name')).toHaveLength(0);
    expect(lastToast()).toBe('You can add up to 2 guests.');
    expect(checkinButton(r).props.disabled).toBeFalsy();
  });

  it('uses the membership limit over the club limit', async () => {
    const r = render(buildState({guestMaxLimit: 5, maxGuest: 1}));
    fillValid(r, 'Ann', 'ann@x.com');
    await addAnother(r);
    expect(lastToast()).toBe('You can add up to 1 guest.');
    expect(inputs(r, 'Name')).toHaveLength(0);
  });

  it('ignores an expired membership limit', async () => {
    const r = render(buildState({guestMaxLimit: 2, maxGuest: 1, endTime: 1}));
    fillValid(r, 'Ann', 'ann@x.com');
    await addAnother(r);
    expect(inputs(r, 'Name')).toHaveLength(1);
  });

  it('allows guests up to the remaining guest passes', async () => {
    const r = render(buildState({guestMaxLimit: 0, passCount: 1}));
    fillValid(r, 'Ann', 'ann@x.com');
    await confirm(r);
    expect(cards(r)).toHaveLength(1);
    await addAnother(r);
    expect(lastToast()).toBe('You can add up to 1 guest.');
  });

  it('blocks guests entirely when the club does not allow them', async () => {
    const r = render(buildState({allowGuest: 0, guestMaxLimit: 3, passCount: 3}));
    fillValid(r, 'Ann', 'ann@x.com');
    await confirm(r);
    expect(cards(r)).toHaveLength(0);
    expect(lastToast()).toBe('Guests are not available for your account.');
    expect(checkinButton(r).props.disabled).toBe(true);
  });

  it('frees a slot after a guest is removed', async () => {
    const r = render(buildState({guestMaxLimit: 1}));
    fillValid(r, 'Ann', 'ann@x.com');
    await confirm(r);
    act(() => cards(r)[0].props.onDelete());
    expect(cards(r)).toHaveLength(0);
    await addAnother(r);
    expect(inputs(r, 'Name')).toHaveLength(1);
  });

  it('does not exceed the limit when Add is pressed twice in one batch', () => {
    const r = render(buildState({guestMaxLimit: 2}));
    fillValid(r, 'Ann', 'ann@x.com');
    const addNode = r.root.findAll(
      n => (n.type as any) === 'Text' && n.props.children === 'Add another guest',
    )[0];
    let p: any = addNode;
    while (p && typeof p.props.onPress !== 'function') p = p.parent;
    act(() => {
      p.props.onPress();
      p.props.onPress();
    });
    expect(cards(r).length + inputs(r, 'Name').length).toBeLessThanOrEqual(2);
  });

  it('checks in with every retained guest trimmed', async () => {
    const r = render();
    fillValid(r, '  Ann ', 'ann@x.com');
    await addAnother(r);
    fillValid(r, 'Bob', 'bob@x.com');
    await confirm(r);
    await act(async () => checkinButton(r).props.onPress());
    expect(mockCheckin).toHaveBeenCalledTimes(1);
    const sent = mockCheckin.mock.calls[0][0].guests;
    expect(sent.map((g: any) => g.name)).toEqual(['Ann Doe', 'Bob Doe']);
    expect(navigation.replace).toHaveBeenCalledWith(
      'ClubCheckinFamilySuccess',
      expect.objectContaining({guests: expect.any(Array)}),
    );
  });

  it('keeps Check In disabled while a guest is being edited', async () => {
    const r = render();
    fillValid(r, 'Ann', 'ann@x.com');
    await confirm(r);
    expect(checkinButton(r).props.disabled).toBeFalsy();
    act(() => cards(r)[0].props.onEdit());
    expect(checkinButton(r).props.disabled).toBe(true);
  });
});

const MEMBER_MSG = 'This email is already a member of the facility.';
const DUPLICATE_MSG = 'This email is already added as a guest.';

describe('guest email already a member of the facility', () => {
  it('blocks a guest whose email belongs to a facility member', async () => {
    mockEmailCheck.mockResolvedValue(1);
    const r = render();
    fillValid(r, 'Bella', 'sheena@grr.la');
    await confirm(r);
    expect(cards(r)).toHaveLength(0);
    expect(inputs(r, 'Email')[0].props.errTxt).toBe(MEMBER_MSG);
    expect(mockEmailCheck).toHaveBeenCalledWith('sheena@grr.la', 1);
  });

  it('shows the error as soon as the email field loses focus', async () => {
    mockEmailCheck.mockResolvedValue(1);
    const r = render();
    type(r, 'Email', 'sheena@grr.la');
    await act(async () => inputs(r, 'Email')[0].props.onBlur());
    expect(inputs(r, 'Email')[0].props.errTxt).toBe(MEMBER_MSG);
  });

  it('does not call the API on blur for an empty or invalid email', async () => {
    const r = render();
    await act(async () => inputs(r, 'Email')[0].props.onBlur());
    type(r, 'Email', 'nope');
    await act(async () => inputs(r, 'Email')[0].props.onBlur());
    expect(mockEmailCheck).not.toHaveBeenCalled();
  });

  it('clears the error when the email is edited and accepts a new email', async () => {
    mockEmailCheck.mockImplementation(async (email: string) => (email === 'sheena@grr.la' ? 1 : 3));
    const r = render();
    fillValid(r, 'Bella', 'sheena@grr.la');
    await confirm(r);
    type(r, 'Email', 'bella@new.com');
    expect(inputs(r, 'Email')[0].props.errTxt).toBeUndefined();
    await confirm(r);
    expect(cards(r)).toHaveLength(1);
  });

  it('allows an email registered elsewhere but not a member of this facility', async () => {
    mockEmailCheck.mockResolvedValue(2);
    const r = render();
    fillValid(r, 'Bella', 'bella@x.com');
    await confirm(r);
    expect(cards(r)).toHaveLength(1);
  });

  it('does not block the guest when the availability check fails', async () => {
    mockEmailCheck.mockResolvedValue(null);
    const r = render();
    fillValid(r, 'Bella', 'bella@x.com');
    await confirm(r);
    expect(cards(r)).toHaveLength(1);
  });

  it('retries after a failed check and checks a given email only once otherwise', async () => {
    mockEmailCheck.mockResolvedValueOnce(null).mockResolvedValue(3);
    const r = render();
    fillValid(r, 'Bella', 'bella@x.com');
    await act(async () => inputs(r, 'Email')[0].props.onBlur());
    await act(async () => inputs(r, 'Email')[0].props.onBlur());
    await act(async () => inputs(r, 'Email')[0].props.onBlur());
    await confirm(r);
    expect(mockEmailCheck).toHaveBeenCalledTimes(2);
  });

  it('blocks the member own email without calling the API', async () => {
    const r = render();
    fillValid(r, 'Kane', ' kane@club.COM ');
    await confirm(r);
    expect(cards(r)).toHaveLength(0);
    expect(inputs(r, 'Email')[0].props.errTxt).toBe(MEMBER_MSG);
    expect(mockEmailCheck).not.toHaveBeenCalled();
  });

  it('blocks a second guest that reuses an email, ignoring case', async () => {
    const r = render();
    fillValid(r, 'Ann', 'ann@x.com');
    await addAnother(r);
    fillValid(r, 'Bob', 'ANN@x.com');
    await confirm(r);
    expect(cards(r)).toHaveLength(1);
    expect(inputs(r, 'Email')[0].props.errTxt).toBe(DUPLICATE_MSG);
  });

  it('keeps the first guest and refuses to add another while the pending email is a member', async () => {
    mockEmailCheck.mockImplementation(async (email: string) => (email === 'bob@x.com' ? 1 : 3));
    const r = render();
    fillValid(r, 'Ann', 'ann@x.com');
    await addAnother(r);
    fillValid(r, 'Bob', 'bob@x.com');
    await addAnother(r);
    expect(cards(r)).toHaveLength(1);
    expect(inputs(r, 'Name')).toHaveLength(1);
    expect(inputs(r, 'Email')[0].props.errTxt).toBe(MEMBER_MSG);
    expect(checkinButton(r).props.disabled).toBe(true);
  });

  it('does not confirm a guest whose email was changed while the check was running', async () => {
    let finish!: (v: number) => void;
    mockEmailCheck.mockImplementation(() => new Promise(res => (finish = res)));
    const r = render();
    fillValid(r, 'Bella', 'bella@x.com');
    let pressed!: Promise<void>;
    act(() => {
      pressed = (async () => {
        const tick = r.root.findAllByType('MockTick' as any)[0];
        let p: any = tick;
        while (p && typeof p.props.onPress !== 'function') p = p.parent;
        await p.props.onPress();
      })();
    });
    type(r, 'Email', 'other@x.com');
    await act(async () => {
      finish(3);
      await pressed;
    });
    expect(cards(r)).toHaveLength(0);
  });
});

describe('getGuestEmailConflict', () => {
  const g = (id: string, email: string) => ({id, email});

  it('normalises case and whitespace', () => {
    expect(normalizeGuestEmail('  A@B.com ')).toBe('a@b.com');
    expect(normalizeGuestEmail(undefined)).toBe('');
  });

  it('returns nothing for an empty or unique email', () => {
    expect(getGuestEmailConflict(g('1', ''), [g('1', ''), g('2', '')], 'x@y.com')).toBeUndefined();
    expect(getGuestEmailConflict(g('1', 'a@b.com'), [g('1', 'a@b.com'), g('2', 'c@d.com')])).toBeUndefined();
  });

  it('flags the own email and duplicates but not the guest itself', () => {
    expect(getGuestEmailConflict(g('1', 'A@b.com'), [g('1', 'A@b.com')], 'a@B.com')).toBe(MEMBER_MSG);
    expect(getGuestEmailConflict(g('1', 'a@b.com'), [g('1', 'a@b.com'), g('2', ' A@B.com')])).toBe(DUPLICATE_MSG);
    expect(getGuestEmailConflict(g('1', 'a@b.com'), [g('1', 'a@b.com')], undefined)).toBeUndefined();
  });
});
