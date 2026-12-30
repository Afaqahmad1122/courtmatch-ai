/** AddMatch (admin create / edit): validation, slot selection, create + update payloads, success and failure feedback. */
import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {StyleSheet} from 'react-native';
import moment from 'moment';

jest.mock('react-native-css-interop', () => ({createInteropElement: require('react').createElement}));
jest.mock('react-native-css-interop/jsx-runtime', () => require('react/jsx-runtime'));
jest.mock('react-native-css-interop/jsx-dev-runtime', () => require('react/jsx-dev-runtime'));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('react-i18next', () => {
  const en = require('../src/translation/lang/en.json');
  return {useTranslation: () => ({t: (k: string) => en[k] ?? k, i18n: {language: 'en'}})};
});

const mockNav = {navigate: jest.fn(), goBack: jest.fn()};
const mockRoute: {params: any} = {params: undefined};
jest.mock('@react-navigation/native', () => ({
  DefaultTheme: {colors: {}},
  useNavigation: () => mockNav,
  useRoute: () => mockRoute,
}));

const mockAdd = jest.fn();
const mockEdit = jest.fn();
const mockGetMatches = jest.fn();
const mockSearchMembers = jest.fn();
jest.mock('../src/services/V1/actions', () => ({
  addEventAction: (...a: any[]) => mockAdd(...a),
  editEventAction: (...a: any[]) => mockEdit(...a),
  getMatchesAction: (...a: any[]) => mockGetMatches(...a),
  getFacilityMembersSearchAction: (...a: any[]) => mockSearchMembers(...a),
}));

const mockToast = jest.fn();
jest.mock('react-native-toast-message', () => ({__esModule: true, default: {show: (...a: any[]) => mockToast(...a)}}));

const allDays = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const workHours: any = {};
allDays.forEach(d => {
  workHours[`${d}From`] = '08:00:00';
  workHours[`${d}To`] = '12:00:00';
});
const mockState: any = {
  clubReducer: {
    clubInfo: {id: 1, sports: [{sportId: 1}, {sportId: 2}, {sportId: 21}], workHours: [workHours]},
    sports: [
      {id: 1, name: 'Tennis'},
      {id: 2, name: 'Pickleball'},
      {id: 21, name: 'Reservation Only'},
    ],
    sportsLevel: [
      {id: 10, sportId: 1, name: '2.5', ntrp: '2.5'},
      {id: 11, sportId: 1, name: '3.0', ntrp: '3.0'},
      {id: 12, sportId: 1, name: '3.5', ntrp: '3.5'},
      {id: 20, sportId: 2, name: '2.0', ntrp: '2.0'},
    ],
  },
  userReducer: {
    userInfo: {userId: 9, firstName: 'Me'},
    userClubs: [{facilityId: 1, admin: 1, roleId: 4}],
  },
};
jest.mock('../src/redux/hooks', () => ({useAppSelector: (s: any) => s(mockState)}));
jest.mock('../src/constants/golobalStyle', () => ({useGlobalStyles: () => ({safeArea: {}})}));
jest.mock('../src/assets/icons', () => {
  const {View} = require('react-native');
  const I = () => <View />;
  return {CloseSvg: I, SuccessSvg: I};
});
jest.mock('../src/components/MyHeader', () => {
  const {Text} = require('react-native');
  return (p: any) => <Text>{p.title}</Text>;
});
jest.mock('../src/components/loading/LoadingOverlay', () => () => null);
jest.mock('react-native-modal', () => (p: any) => (p.isVisible ? <>{p.children}</> : null));
jest.mock('../src/components/Button', () => {
  const {Pressable, Text} = require('react-native');
  return (p: any) => (
    <Pressable testID={`btn-${p.title}`} onPress={() => (p.disabled || p.isLoading ? undefined : p.onPress())}>
      <Text>{p.title}</Text>
    </Pressable>
  );
});
jest.mock('../src/components/DropdownComponent', () => {
  const {View, Pressable} = require('react-native');
  return {
    __esModule: true,
    default: (p: any) => (
      <View testID={`dd-${p.label}`} {...{data: p.data, current: p.value}}>
        {p.data.map((o: any) => (
          <Pressable key={o.value} testID={`dd-${p.label}-${o.value}`} onPress={() => p.onValueChange(o)} />
        ))}
      </View>
    ),
  };
});
const mockPickDate = {value: ''};
jest.mock('../src/components/WeeklyCalendar', () => {
  const {Pressable} = require('react-native');
  return (p: any) => (
    <Pressable
      testID="pick-date"
      onPress={() => {
        p.setCurrentDate(mockPickDate.value);
        p.setSelectedDate(mockPickDate.value);
      }}
    />
  );
});
const mockPicker: {props: any} = {props: null};
jest.mock('../src/components/ReserveForPicker', () => (p: any) => {
  mockPicker.props = p;
  return null;
});

import AddMatch from '../src/screens/matches/AddMatch';

const NOW = new Date(2026, 9, 14, 6, 0, 0).getTime();
const TODAY = '2026-10-14';
const EDIT_DAY = '2026-10-15';
const ts = (day: string, hhmm: string) => moment(`${day} ${hhmm}`, 'YYYY-MM-DD HH:mm').unix();
const slotLabel = (h: string) => moment(h, 'HH:mm').format('h:mm A');
const SLOT = (from: string, to: string) => `${slotLabel(from)} - ${slotLabel(to)}`;

const editItem = (extra: any = {}) => ({
  id: 77,
  startDate: ts(EDIT_DAY, '09:00'),
  endDate: ts(EDIT_DAY, '10:00'),
  sportId: 1,
  genderCode: 'M',
  teamSize: 2,
  levelMinId: 10,
  levelMaxId: 11,
  ...extra,
});

let renderer: ReactTestRenderer.ReactTestRenderer;
const root = () => renderer.root;
const hostNodes = (pred: (n: any) => boolean) => root().findAll(n => typeof n.type === 'string' && pred(n));
const textOf = (n: any) => [].concat(n.props.children ?? []).join('');
const texts = () => hostNodes(n => n.type === 'Text').map(textOf);
const withPress = (n: any) => {
  let cur = n;
  while (cur && typeof cur.props.onPress !== 'function') cur = cur.parent;
  return cur;
};
const pressText = async (text: string) => {
  const t = hostNodes(n => n.type === 'Text' && textOf(n) === text)[0];
  if (!t) throw new Error(`no text ${text}`);
  const target = withPress(t);
  await act(async () => target.props.onPress());
};
const press = async (id: string) => {
  const n = root().findAll(x => x.props.testID === id && typeof x.props.onPress === 'function')[0];
  if (!n) throw new Error(`no node ${id}`);
  await act(async () => n.props.onPress());
};
const has = (id: string) => hostNodes(n => n.props.testID === id).length > 0;
const dd = (label: string) => hostNodes(n => n.props.testID === `dd-${label}`)[0];
const ddValues = (label: string) => dd(label).props.data.map((o: any) => o.value);
const ddCurrent = (label: string) => dd(label).props.current?.value;
const slotNode = (from: string, to: string) => {
  const t = hostNodes(n => n.type === 'Text' && textOf(n) === SLOT(from, to))[0];
  return t ? withPress(t) : undefined;
};
const isSelected = (from: string, to: string) => {
  const node = slotNode(from, to);
  return !!node && StyleSheet.flatten(node.props.style).backgroundColor === '#736EFF';
};
const selectedSlots = () =>
  ['08:00', '08:30', '09:00', '09:30', '10:00', '10:30', '11:00', '11:30']
    .filter(f => isSelected(f, moment(f, 'HH:mm').add(30, 'minutes').format('HH:mm')))
    .map(f => f);
const pressSlot = async (from: string) => {
  const to = moment(from, 'HH:mm').add(30, 'minutes').format('HH:mm');
  const node = slotNode(from, to);
  if (!node) throw new Error(`no slot ${from}`);
  await act(async () => node.props.onPress());
};
const flush = async () => {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
};
const mount = async () => {
  await act(async () => {
    renderer = ReactTestRenderer.create(<AddMatch />);
  });
  await flush();
};
const formFields = (fd: any): Record<string, string> => {
  const out: Record<string, string> = {};
  if (fd._parts) fd._parts.forEach(([k, v]: any) => (out[k] = String(v)));
  else for (const [k, v] of fd.entries()) out[k] = String(v);
  return out;
};
const fillCreateForm = async () => {
  await pressSlot('08:00');
  await pressSlot('08:30');
  await press('dd-Sport-1');
  await press('dd-Type-6');
  await press('dd-From Level-10');
  await press('dd-To Level-12');
};

let dateNow: jest.SpyInstance;
beforeEach(() => {
  dateNow = jest.spyOn(Date, 'now').mockReturnValue(NOW);
  jest.spyOn(console, 'log').mockImplementation(() => undefined);
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
  [mockNav.navigate, mockNav.goBack, mockAdd, mockEdit, mockGetMatches, mockSearchMembers, mockToast].forEach(m => m.mockReset());
  mockRoute.params = undefined;
  mockGetMatches.mockResolvedValue({data: []});
  mockAdd.mockResolvedValue({status: 201, data: {id: 500}});
  mockEdit.mockResolvedValue({status: 200, data: {id: 77}});
  mockState.userReducer.userClubs = [{facilityId: 1, admin: 1, roleId: 4}];
  mockState.clubReducer.clubInfo.workHours = [workHours];
  mockPicker.props = null;
});
afterEach(() => {
  act(() => renderer?.unmount());
  jest.restoreAllMocks();
});

describe('AddMatch create (admin)', () => {
  it('shows the create title, post button and the admin Reserve For picker', async () => {
    await mount();
    expect(texts()).toContain('New Match');
    expect(has('btn-Post to Find Players')).toBe(true);
    expect(mockPicker.props).not.toBeNull();
  });

  it('hides Reserve For for a non-admin member', async () => {
    mockState.userReducer.userClubs = [{facilityId: 1, admin: 0, roleId: 1}];
    await mount();
    expect(mockPicker.props).toBeNull();
  });

  it('loads the day for the current club with 8 half-hour slots from working hours', async () => {
    await mount();
    expect(mockGetMatches).toHaveBeenCalledTimes(1);
    expect(mockGetMatches.mock.calls[0].slice(0, 2)).toEqual([1, TODAY]);
    expect(slotNode('08:00', '08:30')).toBeDefined();
    expect(slotNode('11:30', '12:00')).toBeDefined();
    expect(slotNode('12:00', '12:30')).toBeUndefined();
  });

  it('only offers club sports that are not reservation-only', async () => {
    await mount();
    expect(ddValues('Sport')).toEqual(['1', '2']);
  });

  it('shows level dropdowns only after sport (and level-to only after level-from)', async () => {
    await mount();
    expect(dd('From Level')).toBeUndefined();
    await press('dd-Sport-1');
    expect(ddValues('From Level')).toEqual(['10', '11', '12']);
    expect(dd('To Level')).toBeUndefined();
    await press('dd-From Level-11');
    expect(ddValues('To Level')).toEqual(['11', '12']);
  });

  it('raising level-from above level-to clears level-to', async () => {
    await mount();
    await press('dd-Sport-1');
    await press('dd-From Level-10');
    await press('dd-To Level-11');
    await press('dd-From Level-12');
    expect(ddCurrent('To Level')).toBeUndefined();
  });

  it('changing sport clears both levels', async () => {
    await mount();
    await press('dd-Sport-1');
    await press('dd-From Level-10');
    await press('dd-To Level-12');
    await press('dd-Sport-2');
    expect(ddCurrent('From Level')).toBeUndefined();
    expect(dd('To Level')).toBeUndefined();
    expect(ddValues('From Level')).toEqual(['20']);
  });

  it('submitting an empty form shows every error, a toast, and calls no API', async () => {
    await mount();
    await press('btn-Post to Find Players');
    expect(mockAdd).not.toHaveBeenCalled();
    expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({type: 'error', text2: 'Please fill all required fields'}));
    const t = texts();
    expect(t).toContain('Please select at least one time slot');
    expect(t).toContain('Sport is required');
    expect(t).toContain('Type is required');
  });

  it('level errors appear once a sport is picked but levels are missing', async () => {
    await mount();
    await press('dd-Sport-1');
    await press('btn-Post to Find Players');
    expect(texts()).toContain('From level is required');
  });

  it('a missing time slot alone blocks submit', async () => {
    await mount();
    await press('dd-Sport-1');
    await press('dd-Type-2');
    await press('dd-From Level-10');
    await press('dd-To Level-12');
    await press('btn-Post to Find Players');
    expect(mockAdd).not.toHaveBeenCalled();
    expect(texts()).toContain('Please select at least one time slot');
  });

  it('selecting a slot clears the time error', async () => {
    await mount();
    await press('btn-Post to Find Players');
    expect(texts()).toContain('Please select at least one time slot');
    await pressSlot('08:00');
    expect(texts()).not.toContain('Please select at least one time slot');
  });

  it('extends the selection with adjacent slots, and restarts when a non-adjacent slot is tapped', async () => {
    await mount();
    await pressSlot('08:00');
    await pressSlot('08:30');
    await pressSlot('09:00');
    expect(selectedSlots()).toEqual(['08:00', '08:30', '09:00']);
    await pressSlot('10:30');
    expect(selectedSlots()).toEqual(['10:30']);
  });

  it('tapping a selected slot drops it and every slot after it', async () => {
    await mount();
    await pressSlot('08:00');
    await pressSlot('08:30');
    await pressSlot('09:00');
    await pressSlot('08:30');
    expect(selectedSlots()).toEqual(['08:00']);
    await pressSlot('08:00');
    expect(selectedSlots()).toEqual([]);
  });

  it('slots taken by another match are shown reserved and cannot be selected', async () => {
    mockGetMatches.mockResolvedValue({data: [{id: 3, startDate: ts(TODAY, '09:00'), endDate: ts(TODAY, '10:00')}]});
    await mount();
    await pressSlot('09:00');
    await pressSlot('09:30');
    expect(selectedSlots()).toEqual([]);
    await pressSlot('10:00');
    expect(selectedSlots()).toEqual(['10:00']);
  });

  it('hides slots that already ended today', async () => {
    dateNow.mockReturnValue(new Date(2026, 9, 14, 9, 10, 0).getTime());
    await mount();
    expect(slotNode('08:00', '08:30')).toBeUndefined();
    expect(slotNode('09:00', '09:30')).toBeDefined();
  });

  it('shows no slots on a day the club is closed', async () => {
    mockState.clubReducer.clubInfo.workHours = [{...workHours, saturdayFrom: null, saturdayTo: null}];
    mockPickDate.value = '2026-10-17';
    await mount();
    await press('pick-date');
    expect(slotNode('08:00', '08:30')).toBeUndefined();
    await press('btn-Post to Find Players');
    expect(mockAdd).not.toHaveBeenCalled();
  });

  it('changing date reloads slots and clears the previous selection', async () => {
    await mount();
    await pressSlot('08:00');
    mockPickDate.value = '2026-10-16';
    await press('pick-date');
    expect(mockGetMatches.mock.calls[1].slice(0, 2)).toEqual([1, '2026-10-16']);
    expect(selectedSlots()).toEqual([]);
  });

  it('creates the match with the correct multipart payload and shows the success modal', async () => {
    await mount();
    await fillCreateForm();
    await press('btn-Post to Find Players');
    expect(mockAdd).toHaveBeenCalledTimes(1);
    const {clubId, data} = mockAdd.mock.calls[0][0];
    expect(clubId).toBe(1);
    expect(formFields(data)).toEqual({
      name: 'Match at 2026-10-14 08:00 for 4',
      eventCategoryId: '7',
      private: '0',
      capacity: '4',
      sportId: '1',
      levelMinId: '10',
      levelMaxId: '12',
      teamSize: '2',
      genderCode: 'A',
      startDate: String(ts(TODAY, '08:00')),
      endDate: String(ts(TODAY, '09:00')),
      startDateString: '2026-10-14 08:00',
      endDateString: '2026-10-14 09:00',
      facilityId: '1',
    });
    expect(texts()).toContain('Hooray!');
    expect(mockNav.goBack).not.toHaveBeenCalled();
  });

  it('singles types create a 2 player match and doubles a 4 player match', async () => {
    await mount();
    await pressSlot('08:00');
    await press('dd-Sport-1');
    await press('dd-Type-3');
    await press('dd-From Level-10');
    await press('dd-To Level-10');
    await press('btn-Post to Find Players');
    const f = formFields(mockAdd.mock.calls[0][0].data);
    expect([f.capacity, f.teamSize, f.genderCode, f.name]).toEqual(['2', '1', 'F', 'Match at 2026-10-14 08:00 for 2']);
    expect(f.endDateString).toBe('2026-10-14 08:30');
  });

  it('adds the selected member as userId when an admin reserves for someone', async () => {
    await mount();
    await fillCreateForm();
    await act(async () => mockPicker.props.onSelect({id: 55}));
    await press('btn-Post to Find Players');
    expect(formFields(mockAdd.mock.calls[0][0].data).userId).toBe('55');
  });

  it('omits userId after Reserve For is cleared', async () => {
    await mount();
    await fillCreateForm();
    await act(async () => mockPicker.props.onSelect({id: 55}));
    await act(async () => mockPicker.props.onClear());
    await press('btn-Post to Find Players');
    expect(formFields(mockAdd.mock.calls[0][0].data).userId).toBeUndefined();
  });

  it('Reserve For search excludes the admin themself and merges profile info', async () => {
    mockSearchMembers.mockResolvedValue({
      config: {userInfo: [{id: 2, firstName: 'Ann', profileImage: 'p.png'}]},
      data: [{userId: 9}, {userId: 2, role: 'x'}],
    });
    await mount();
    const res = await mockPicker.props.search('a', new AbortController().signal);
    expect(mockSearchMembers).toHaveBeenCalledWith(expect.objectContaining({clubId: 1, query: 'a'}));
    expect(res).toEqual([{id: 2, firstName: 'Ann', profileImage: 'p.png', userId: 2, role: 'x'}]);
  });

  it('Reserve For search returns an empty list when the API gives nothing', async () => {
    mockSearchMembers.mockResolvedValue(undefined);
    await mount();
    await expect(mockPicker.props.search('a', new AbortController().signal)).resolves.toEqual([]);
  });

  it('chat-share flow: hands the created match to onMatchCreated and goes back without the modal', async () => {
    const onMatchCreated = jest.fn();
    mockRoute.params = {onMatchCreated};
    mockAdd.mockResolvedValue({data: {data: {id: 501}}});
    await mount();
    await fillCreateForm();
    await press('btn-Post to Find Players');
    expect(onMatchCreated).toHaveBeenCalledWith({id: 501});
    expect(mockNav.goBack).toHaveBeenCalledTimes(1);
    expect(texts()).not.toContain('Hooray!');
  });

  it('Okay on the success modal closes it and goes back', async () => {
    await mount();
    await fillCreateForm();
    await press('btn-Post to Find Players');
    await pressText('Okay');
    expect(mockNav.goBack).toHaveBeenCalledTimes(1);
    expect(texts()).not.toContain('Hooray!');
  });

  it('shows an error toast and stays on the form when the server rejects the create (false)', async () => {
    mockAdd.mockResolvedValue(false);
    await mount();
    await fillCreateForm();
    await press('btn-Post to Find Players');
    expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({type: 'error'}));
    expect(texts()).not.toContain('Hooray!');
    expect(mockNav.goBack).not.toHaveBeenCalled();
  });

  it('shows an error toast when the create request throws, and lets the admin retry', async () => {
    mockAdd.mockRejectedValueOnce(new Error('network'));
    await mount();
    await fillCreateForm();
    await press('btn-Post to Find Players');
    expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({type: 'error', text2: 'An error occurred'}));
    mockToast.mockClear();
    await press('btn-Post to Find Players');
    expect(mockAdd).toHaveBeenCalledTimes(2);
    expect(texts()).toContain('Hooray!');
  });

  it('Cancel goes back without calling the API', async () => {
    await mount();
    await pressText('Cancel');
    expect(mockNav.goBack).toHaveBeenCalledTimes(1);
    expect(mockAdd).not.toHaveBeenCalled();
  });
});

describe('AddMatch edit (admin update)', () => {
  const other = {id: 3, startDate: ts(EDIT_DAY, '11:00'), endDate: ts(EDIT_DAY, '12:00')};
  const self = () => ({id: 77, startDate: ts(EDIT_DAY, '09:00'), endDate: ts(EDIT_DAY, '10:00')});
  const mountEdit = async (item: any = editItem()) => {
    mockRoute.params = {activeId: item};
    mockGetMatches.mockResolvedValue({data: [self(), other]});
    await mount();
  };

  it('shows the edit title and Save, and hides Reserve For even for admins', async () => {
    await mountEdit();
    expect(texts()).toContain('Edit Match');
    expect(has('btn-Save')).toBe(true);
    expect(mockPicker.props).toBeNull();
  });

  it('loads the match date and prefills sport, type, levels and the current time slots', async () => {
    await mountEdit();
    expect(mockGetMatches.mock.calls[0].slice(0, 2)).toEqual([1, EDIT_DAY]);
    expect(ddCurrent('Sport')).toBe('1');
    expect(ddCurrent('Type')).toBe('2');
    expect(ddCurrent('From Level')).toBe('10');
    expect(ddCurrent('To Level')).toBe('11');
    expect(selectedSlots()).toEqual(['09:00', '09:30']);
  });

  it('does not treat the match being edited as reserved, but still blocks other matches', async () => {
    await mountEdit();
    const own = slotNode('09:00', '09:30');
    expect(own.props.disabled).toBe(false);
    expect(slotNode('11:00', '11:30').props.disabled).toBe(true);
  });

  it('maps NTRP values in the item back to level ids', async () => {
    await mountEdit(editItem({levelMinId: 2.5, levelMaxId: 3.5}));
    expect(ddCurrent('From Level')).toBe('10');
    expect(ddCurrent('To Level')).toBe('12');
  });

  it('derives type from gender code and team size', async () => {
    await mountEdit(editItem({genderCode: 'F', teamSize: 1}));
    expect(ddCurrent('Type')).toBe('3');
    act(() => renderer.unmount());
    await mountEdit(editItem({genderCode: 'A', teamSize: 2}));
    expect(ddCurrent('Type')).toBe('6');
  });

  it('saves unchanged data with the exact update payload, toasts success and goes back', async () => {
    await mountEdit();
    await press('btn-Save');
    expect(mockEdit).toHaveBeenCalledTimes(1);
    expect(mockEdit).toHaveBeenCalledWith({
      clubId: 1,
      eventId: 77,
      data: {
        id: 77,
        private: 0,
        sportId: 1,
        levelMinId: 10,
        levelMaxId: 11,
        teamSize: 2,
        capacity: 4,
        genderCode: 'M',
        startDate: ts(EDIT_DAY, '09:00'),
        endDate: ts(EDIT_DAY, '10:00'),
        startDateString: '2026-10-15 09:00',
        endDateString: '2026-10-15 10:00',
      },
    });
    expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({type: 'success', text2: 'Match updated successfully'}));
    expect(mockNav.goBack).toHaveBeenCalledTimes(1);
    expect(mockAdd).not.toHaveBeenCalled();
  });

  it('updates time, sport, type and levels', async () => {
    await mountEdit();
    await pressSlot('10:30');
    await press('dd-Sport-2');
    await press('dd-Type-3');
    await press('dd-From Level-20');
    await press('dd-To Level-20');
    await press('btn-Save');
    const data = mockEdit.mock.calls[0][0].data;
    expect(data).toMatchObject({
      sportId: 2,
      levelMinId: 20,
      levelMaxId: 20,
      teamSize: 1,
      capacity: 2,
      genderCode: 'F',
      startDate: ts(EDIT_DAY, '10:30'),
      endDate: ts(EDIT_DAY, '11:00'),
    });
  });

  it('can extend the match to more slots', async () => {
    await mountEdit();
    await pressSlot('10:00');
    await press('btn-Save');
    expect(mockEdit.mock.calls[0][0].data.endDateString).toBe('2026-10-15 10:30');
    expect(mockEdit.mock.calls[0][0].data.startDateString).toBe('2026-10-15 09:00');
  });

  it('cannot save after deselecting every slot', async () => {
    await mountEdit();
    await pressSlot('09:00');
    await press('btn-Save');
    expect(mockEdit).not.toHaveBeenCalled();
    expect(texts()).toContain('Please select at least one time slot');
  });

  it('moving to another date applies the new date to the payload', async () => {
    await mountEdit();
    mockPickDate.value = '2026-10-16';
    mockGetMatches.mockResolvedValue({data: []});
    await press('pick-date');
    await press('btn-Save');
    expect(mockEdit.mock.calls[0][0].data).toMatchObject({
      startDateString: '2026-10-16 09:00',
      endDateString: '2026-10-16 10:00',
      startDate: ts('2026-10-16', '09:00'),
    });
  });

  it('does not preselect slots that are already taken on the newly chosen date', async () => {
    await mountEdit();
    mockPickDate.value = '2026-10-16';
    mockGetMatches.mockResolvedValue({data: [{id: 4, startDate: ts('2026-10-16', '09:00'), endDate: ts('2026-10-16', '10:00')}]});
    await press('pick-date');
    expect(selectedSlots()).toEqual([]);
    await press('btn-Save');
    expect(mockEdit).not.toHaveBeenCalled();
  });

  it('clears the selection when the newly chosen date is a closed day', async () => {
    mockState.clubReducer.clubInfo.workHours = [{...workHours, saturdayFrom: null, saturdayTo: null}];
    await mountEdit();
    mockPickDate.value = '2026-10-17';
    mockGetMatches.mockResolvedValue({data: []});
    await press('pick-date');
    expect(selectedSlots()).toEqual([]);
    await press('btn-Save');
    expect(mockEdit).not.toHaveBeenCalled();
  });

  it('shows an error toast and does not leave the screen when the update is rejected (false)', async () => {
    mockEdit.mockResolvedValue(false);
    await mountEdit();
    await press('btn-Save');
    expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({type: 'error'}));
    expect(mockNav.goBack).not.toHaveBeenCalled();
  });

  it('shows an error toast when the update throws, and a retry can succeed', async () => {
    mockEdit.mockRejectedValueOnce(new Error('500'));
    await mountEdit();
    await press('btn-Save');
    expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({type: 'error', text2: 'An error occurred'}));
    expect(mockNav.goBack).not.toHaveBeenCalled();
    await press('btn-Save');
    expect(mockEdit).toHaveBeenCalledTimes(2);
    expect(mockNav.goBack).toHaveBeenCalledTimes(1);
  });
});
