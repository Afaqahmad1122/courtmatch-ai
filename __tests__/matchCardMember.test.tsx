/** MatchCard member side: join, leave, full match + waitlist, gender restriction, past matches, chat, and error handling. */
import React, {useState} from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import moment from 'moment';

jest.mock('react-native-css-interop', () => ({createInteropElement: require('react').createElement}));
jest.mock('react-native-css-interop/jsx-runtime', () => require('react/jsx-runtime'));
jest.mock('react-native-css-interop/jsx-dev-runtime', () => require('react/jsx-dev-runtime'));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('react-i18next', () => {
  const en = require('../src/translation/lang/en.json');
  const t = (k: string, o?: any) => {
    let s: string = en[k] ?? k;
    if (o && typeof o === 'object') s = s.replace(/{{(\w+)}}/g, (_m, v) => String(o[v] ?? ''));
    return s;
  };
  return {useTranslation: () => ({t, i18n: {language: 'en'}})};
});

const mockNav = {navigate: jest.fn()};
jest.mock('@react-navigation/native', () => ({DefaultTheme: {colors: {}}, useNavigation: () => mockNav}));

const mockAddUser = jest.fn();
const mockRemoveUser = jest.fn();
const mockJoinWaitlist = jest.fn();
const mockLeaveWaitlist = jest.fn();
const mockGames = jest.fn();
const mockCreateChat = jest.fn();
jest.mock('../src/services/V1/actions', () => ({
  addUserToEventAction: (...a: any[]) => mockAddUser(...a),
  removeUserFromMatchAction: (...a: any[]) => mockRemoveUser(...a),
  joinEventWaitlistAction: (...a: any[]) => mockJoinWaitlist(...a),
  leaveEventWaitlistAction: (...a: any[]) => mockLeaveWaitlist(...a),
  getTournamentGamesAction: (...a: any[]) => mockGames(...a),
  cancelEventAction: jest.fn(),
  ensureGameForEventAction: jest.fn(),
}));
jest.mock('../src/services/V1/Chat', () => ({createChat: (...a: any[]) => mockCreateChat(...a)}));
jest.mock('../src/screens/tournaments/scheduleReserve', () => ({openReserveCourtForMatch: jest.fn()}));
const mockToast = jest.fn();
jest.mock('react-native-toast-message', () => ({__esModule: true, default: {show: (...a: any[]) => mockToast(...a)}}));

const mockState: any = {
  clubReducer: {
    clubInfo: {id: 1, timeFormat: 12},
    sports: [{id: 1, name: 'Tennis'}],
    sportsLevel: [
      {id: 10, sportId: 1, name: '2.5'},
      {id: 11, sportId: 1, name: '3.0'},
    ],
  },
  userReducer: {
    userInfo: {userId: 9, firstName: 'Me', profileImage: '', gender: {code: 'M'}},
    userClubs: [{facilityId: 1, roleId: 1}],
  },
};
jest.mock('../src/redux/hooks', () => ({useAppSelector: (s: any) => s(mockState)}));
jest.mock('../src/constants/golobalStyle', () => ({useLanguageStyles: () => ({flexDirection: 'row'})}));
jest.mock('../src/constants/data', () => ({calendarAssetsHandler: () => ({icon: null})}));
jest.mock('../src/utils/functions', () => ({Logger: jest.fn(), checkImageUri: () => false}));
jest.mock('react-native-paper', () => ({ActivityIndicator: () => null}));
jest.mock('@d11/react-native-fast-image', () => () => null);
jest.mock('../src/components/ProfilePlaceholder', () => () => null);
jest.mock('../src/components/SubmitScoreModal', () => () => null);
jest.mock('../src/assets/icons', () => {
  const I = () => null;
  return {CourtSvg: I, ProgramCalendarSvg: I, ChartSvg: I, PeopleSvg: I, CloseSvg: I, SuccessSvg: I};
});
jest.mock('../src/assets/icons/svg/ClockIcon', () => () => null);
jest.mock('../src/assets/icons/svg/MenuChat', () => () => {
  const {Text} = require('react-native');
  return <Text>chat-icon</Text>;
});
jest.mock('../src/assets/icons/svg/WaitlistIcon', () => () => null);
jest.mock('../src/assets/icons/svg/MatchPlayerPlaceholder', () => () => null);
jest.mock('react-native-modal', () => (p: any) => (p.isVisible ? <>{p.children}</> : null));
jest.mock('../src/components/BottomSheetModalLayout', () => (p: any) => (p.isBottomSheetOpen ? <>{p.children}</> : null));
jest.mock('../src/components/Button', () => () => null);

import MatchCard from '../src/components/MatchCard';

const future = (days: number, h: number) => moment().startOf('day').add(days, 'days').hour(h).unix();
const baseItem = (extra: any = {}) => ({
  id: 10,
  createdBy: 2,
  startDate: future(2, 10),
  endDate: future(2, 11),
  teamSize: 2,
  sportId: 1,
  genderCode: 'A',
  levelMinId: 10,
  levelMaxId: 11,
  userEvents: [{userId: 2}],
  users: [{userId: 2, firstName: 'Creator', profileImage: ''}],
  ...extra,
});
const fullItem = (extra: any = {}) =>
  baseItem({
    userEvents: [{userId: 2}, {userId: 3}, {userId: 4}, {userId: 5}],
    users: [2, 3, 4, 5].map(id => ({userId: id, firstName: `P${id}`, profileImage: ''})),
    ...extra,
  });
const joinedItem = (extra: any = {}) =>
  baseItem({
    userEvents: [{userId: 2}, {userId: 9}],
    users: [
      {userId: 2, firstName: 'Creator', profileImage: ''},
      {userId: 9, firstName: 'Me', profileImage: ''},
    ],
    ...extra,
  });

let renderer: ReactTestRenderer.ReactTestRenderer;
const hostNodes = (pred: (n: any) => boolean) => renderer.root.findAll(n => typeof n.type === 'string' && pred(n));
const textOf = (n: any) => [].concat(n.props.children ?? []).join('');
const texts = () => hostNodes(n => n.type === 'Text').map(textOf);
const pressText = async (text: string) => {
  const t = hostNodes(n => n.type === 'Text' && textOf(n) === text)[0];
  if (!t) throw new Error(`no text ${text}`);
  let cur: any = t;
  while (cur && typeof cur.props.onPress !== 'function') cur = cur.parent;
  if (cur.props.disabled) return;
  await act(async () => {
    cur.props.onPress();
  });
};
const flush = async () => {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
};
const onUpdate = jest.fn();
const onDelete = jest.fn();
const Harness = ({initial}: {initial: any}) => {
  const [item, setItem] = useState(initial);
  return (
    <MatchCard
      item={item}
      userInfo={() => undefined}
      onUpdate={(u: any) => {
        onUpdate(u);
        setItem(u);
      }}
      onDelete={onDelete}
    />
  );
};
const mount = async (item: any = baseItem()) => {
  await act(async () => {
    renderer = ReactTestRenderer.create(<Harness initial={item} />);
  });
  await flush();
};

beforeEach(() => {
  jest.spyOn(console, 'log').mockImplementation(() => undefined);
  [mockNav.navigate, mockAddUser, mockRemoveUser, mockJoinWaitlist, mockLeaveWaitlist, mockGames, mockCreateChat, mockToast, onUpdate, onDelete].forEach(m => m.mockReset());
  mockAddUser.mockResolvedValue({status: 201});
  mockRemoveUser.mockResolvedValue({status: 200});
  mockJoinWaitlist.mockResolvedValue({status: 201});
  mockLeaveWaitlist.mockResolvedValue({status: 200});
  mockGames.mockResolvedValue([]);
  mockState.userReducer.userInfo = {userId: 9, firstName: 'Me', profileImage: '', gender: {code: 'M'}};
  mockState.userReducer.userClubs = [{facilityId: 1, roleId: 1}];
});
afterEach(() => act(() => renderer?.unmount()));

describe('member join', () => {
  it('shows Join with the remaining spots and no admin menu', async () => {
    await mount();
    expect(texts()).toContain('Join');
    expect(texts()).not.toContain('Leave');
    expect(texts()).not.toContain('•••');
    expect(texts()).toEqual(expect.arrayContaining(['3', '4', ' spots remaining']));
  });

  it('singles matches have 2 spots in total', async () => {
    await mount(baseItem({teamSize: 1}));
    expect(texts()).toEqual(expect.arrayContaining(['1', '2']));
  });

  it('joins with the member id and event id, then switches to Leave and shows the success modal', async () => {
    await mount();
    await pressText('Join');
    expect(mockAddUser).toHaveBeenCalledWith({userIds: [9], eventId: 10});
    expect(onUpdate).toHaveBeenCalledTimes(1);
    const updated = onUpdate.mock.calls[0][0];
    expect(updated.userEvents).toHaveLength(2);
    expect(updated.userEvents[1]).toMatchObject({userId: 9, confirmed: 1, firstName: 'Me'});
    expect(texts()).toContain("You're In!");
    expect(texts()).toContain('Leave');
    expect(texts()).not.toContain('Join');
    expect(texts()).toContain('2');
  });

  it('Okay closes the success modal', async () => {
    await mount();
    await pressText('Join');
    await pressText('Okay');
    expect(texts()).not.toContain("You're In!");
  });

  it('does not mutate the original item when joining', async () => {
    const item = baseItem();
    await mount(item);
    await pressText('Join');
    expect(item.userEvents).toHaveLength(1);
  });

  it('shows the server error message and stays on Join when the join is refused', async () => {
    mockAddUser.mockResolvedValue({error: 'Event is full'});
    await mount();
    await pressText('Join');
    expect(mockToast).toHaveBeenCalledWith({type: 'error', text2: 'Event is full'});
    expect(onUpdate).not.toHaveBeenCalled();
    expect(texts()).toContain('Join');
  });

  it('shows a generic error when the response is false', async () => {
    mockAddUser.mockResolvedValue(false);
    await mount();
    await pressText('Join');
    expect(mockToast).toHaveBeenCalledWith({type: 'error', text2: 'An error occurred'});
    expect(onUpdate).not.toHaveBeenCalled();
  });

  it('can retry after a failed join', async () => {
    mockAddUser.mockResolvedValueOnce({error: 'Busy'});
    await mount();
    await pressText('Join');
    await pressText('Join');
    expect(mockAddUser).toHaveBeenCalledTimes(2);
    expect(texts()).toContain('Leave');
  });

  it('ignores a second tap while the join request is in flight', async () => {
    let resolve!: (v: any) => void;
    mockAddUser.mockReturnValue(new Promise(r => (resolve = r)));
    await mount();
    await pressText('Join');
    await pressText('Join');
    expect(mockAddUser).toHaveBeenCalledTimes(1);
    await act(async () => resolve({status: 201}));
    expect(onUpdate).toHaveBeenCalledTimes(1);
  });

  it('does nothing when the member id is missing', async () => {
    mockState.userReducer.userInfo = {};
    await mount();
    await pressText('Join');
    expect(mockAddUser).not.toHaveBeenCalled();
  });

  it('joins the last open spot, after which the match shows as full', async () => {
    await mount(baseItem({userEvents: [{userId: 2}, {userId: 3}, {userId: 4}], users: [2, 3, 4].map(id => ({userId: id, firstName: `P${id}`, profileImage: ''}))}));
    await pressText('Join');
    await pressText('Okay');
    expect(texts()).toContain('Leave');
    expect(texts()).toContain('No open spots');
    expect(texts()).not.toContain('Join Waitlist');
  });
});

describe('member gender restrictions', () => {
  it('blocks a woman from a men-only match without calling the API', async () => {
    mockState.userReducer.userInfo.gender = {code: 'F'};
    await mount(baseItem({genderCode: 'M'}));
    await pressText('Join');
    expect(mockAddUser).not.toHaveBeenCalled();
    expect(mockToast).toHaveBeenCalledWith({type: 'error', text2: 'This event is open to Men only.'});
  });

  it('blocks a man from a women-only match', async () => {
    await mount(baseItem({genderCode: 'F'}));
    await pressText('Join');
    expect(mockAddUser).not.toHaveBeenCalled();
    expect(mockToast).toHaveBeenCalledWith({type: 'error', text2: 'This event is open to Women only.'});
  });

  it('allows a matching gender, string genders, mixed matches and unknown gender', async () => {
    await mount(baseItem({genderCode: 'M'}));
    await pressText('Join');
    expect(mockAddUser).toHaveBeenCalledTimes(1);
    act(() => renderer.unmount());

    mockAddUser.mockClear();
    mockState.userReducer.userInfo.gender = 'F';
    await mount(baseItem({genderCode: 'F'}));
    await pressText('Join');
    expect(mockAddUser).toHaveBeenCalledTimes(1);
    act(() => renderer.unmount());

    mockAddUser.mockClear();
    await mount(baseItem({genderCode: 'A'}));
    await pressText('Join');
    expect(mockAddUser).toHaveBeenCalledTimes(1);
    act(() => renderer.unmount());

    mockAddUser.mockClear();
    mockState.userReducer.userInfo.gender = undefined;
    await mount(baseItem({genderCode: 'M'}));
    await pressText('Join');
    expect(mockAddUser).toHaveBeenCalledTimes(1);
  });
});

describe('member leave', () => {
  it('a joined member sees Leave instead of Join', async () => {
    await mount(joinedItem());
    expect(texts()).toContain('Leave');
    expect(texts()).not.toContain('Join');
  });

  it('leaves with the member id and event id, removes only themself, toasts and switches back to Join', async () => {
    await mount(joinedItem());
    await pressText('Leave');
    expect(mockRemoveUser).toHaveBeenCalledWith({userIds: [9], eventId: 10});
    const updated = onUpdate.mock.calls[0][0];
    expect(updated.userEvents).toEqual([{userId: 2}]);
    expect(mockToast).toHaveBeenCalledWith({type: 'success', text2: 'You left the match successfully'});
    expect(texts()).toContain('Join');
    expect(texts()).not.toContain('Leave');
  });

  it('shows an error and keeps the member in the match when the request returns false', async () => {
    mockRemoveUser.mockResolvedValue(false);
    await mount(joinedItem());
    await pressText('Leave');
    expect(onUpdate).not.toHaveBeenCalled();
    expect(mockToast).toHaveBeenCalledWith({type: 'error', text2: 'An error occurred'});
    expect(texts()).toContain('Leave');
  });

  it('shows an error and keeps the member in the match when the server returns an error object', async () => {
    mockRemoveUser.mockResolvedValue({error: 'Cannot leave'});
    await mount(joinedItem());
    await pressText('Leave');
    expect(onUpdate).not.toHaveBeenCalled();
    expect(mockToast).not.toHaveBeenCalledWith(expect.objectContaining({type: 'success'}));
    expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({type: 'error'}));
    expect(texts()).toContain('Leave');
  });

  it('ignores a second tap while the leave request is in flight', async () => {
    let resolve!: (v: any) => void;
    mockRemoveUser.mockReturnValue(new Promise(r => (resolve = r)));
    await mount(joinedItem());
    await pressText('Leave');
    await pressText('Leave');
    expect(mockRemoveUser).toHaveBeenCalledTimes(1);
    await act(async () => resolve({status: 200}));
    expect(onUpdate).toHaveBeenCalledTimes(1);
  });

  it('does nothing when the member id is missing', async () => {
    mockState.userReducer.userInfo = {userId: undefined};
    await mount(joinedItem());
    expect(texts()).not.toContain('Leave');
  });

  it('a full match member can still leave and sees no waitlist button', async () => {
    await mount(fullItem({userEvents: [{userId: 2}, {userId: 3}, {userId: 4}, {userId: 9}]}));
    expect(texts()).toContain('Leave');
    expect(texts()).not.toContain('Join Waitlist');
  });

  it('join then leave then join again works as a full cycle', async () => {
    await mount();
    await pressText('Join');
    await pressText('Okay');
    await pressText('Leave');
    expect(texts()).toContain('Join');
    await pressText('Join');
    expect(mockAddUser).toHaveBeenCalledTimes(2);
    expect(mockRemoveUser).toHaveBeenCalledTimes(1);
    expect(texts()).toContain('Leave');
  });
});

describe('member full match and waitlist', () => {
  it('shows No open spots and Join Waitlist, but no Join button', async () => {
    await mount(fullItem());
    expect(texts()).toContain('No open spots');
    expect(texts()).toContain('Join Waitlist');
    expect(texts()).not.toContain('Join');
  });

  it('joins the waitlist without auto-book and shows the confirmation', async () => {
    await mount(fullItem());
    await pressText('Join Waitlist');
    expect(mockJoinWaitlist).toHaveBeenCalledWith({userIds: [9], eventId: 10, autoBook: false});
    expect(texts()).toContain('Joined the Waitlist');
    expect(texts()).toContain('Joined Waitlist');
  });

  it('tapping the joined-waitlist button leaves the waitlist', async () => {
    await mount(fullItem());
    await pressText('Join Waitlist');
    await pressText('Cancel');
    await pressText('Joined Waitlist');
    expect(mockLeaveWaitlist).toHaveBeenCalledWith(10);
    expect(mockToast).toHaveBeenCalledWith({type: 'success', text2: 'You left the waitlist'});
    expect(texts()).toContain('Join Waitlist');
  });

  it('keeps the member on the waitlist when leaving fails', async () => {
    mockLeaveWaitlist.mockResolvedValue({error: 'nope'});
    await mount(fullItem());
    await pressText('Join Waitlist');
    await pressText('Cancel');
    await pressText('Joined Waitlist');
    expect(mockToast).toHaveBeenCalledWith({type: 'error', text2: 'nope'});
    expect(texts()).toContain('Joined Waitlist');
  });

  it('an "already on waitlist" server reply flips the button to joined without an error toast', async () => {
    mockJoinWaitlist.mockResolvedValue({error: 'User is already on the waitlist'});
    await mount(fullItem());
    await pressText('Join Waitlist');
    expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({type: 'info'}));
    expect(texts()).toContain('Joined Waitlist');
  });

  it('other waitlist errors show the error and keep Join Waitlist', async () => {
    mockJoinWaitlist.mockResolvedValue({error: 'Server down'});
    await mount(fullItem());
    await pressText('Join Waitlist');
    expect(mockToast).toHaveBeenCalledWith({type: 'error', text2: 'Server down'});
    expect(texts()).toContain('Join Waitlist');
  });

  it('a false waitlist response shows the generic error', async () => {
    mockJoinWaitlist.mockResolvedValue(false);
    await mount(fullItem());
    await pressText('Join Waitlist');
    expect(mockToast).toHaveBeenCalledWith({type: 'error', text2: 'An error occurred'});
  });

  it('a member who leaves a match that was full sees the Join button again', async () => {
    await mount(fullItem({userEvents: [{userId: 2}, {userId: 3}, {userId: 4}, {userId: 9}]}));
    await pressText('Leave');
    expect(texts()).toContain('Join');
    expect(texts()).not.toContain('Join Waitlist');
  });
});

describe('member past matches', () => {
  const past = (extra: any = {}) => baseItem({startDate: future(-2, 10), endDate: future(-2, 11), ...extra});

  it('shows Completed for a finished match', async () => {
    await mount(past());
    expect(texts()).toContain('Completed');
  });

  it('does not offer Join on a finished match', async () => {
    await mount(past());
    expect(texts()).not.toContain('Join');
  });

  it('does not offer Join Waitlist on a finished full match', async () => {
    await mount(fullItem({startDate: future(-2, 10), endDate: future(-2, 11)}));
    expect(texts()).not.toContain('Join Waitlist');
  });

  it('a match that ended earlier today counts as completed, one still running does not', async () => {
    const start = moment().subtract(3, 'hours').unix();
    await mount(baseItem({startDate: start, endDate: moment().subtract(1, 'hour').unix()}));
    expect(texts()).toContain('Completed');
    act(() => renderer.unmount());
    await mount(baseItem({startDate: moment().subtract(1, 'hour').unix(), endDate: moment().add(1, 'hour').unix()}));
    expect(texts()).not.toContain('Completed');
  });
});

describe('member chat and display', () => {
  it('a member who has not joined still sees the chat button on an upcoming match', async () => {
    await mount();
    expect(texts()).toContain('chat-icon');
  });

  it('a member who has not joined has no chat button on a past match', async () => {
    await mount(baseItem({startDate: moment().subtract(3, 'hour').unix(), endDate: moment().subtract(2, 'hour').unix()}));
    expect(texts()).not.toContain('chat-icon');
  });

  it('a joined member can open the match chat with every participant', async () => {
    mockCreateChat.mockResolvedValue({data: {_id: 'chat1'}});
    await mount(joinedItem());
    await pressText('chat-icon');
    expect(mockCreateChat).toHaveBeenCalledWith(
      expect.objectContaining({facilityId: 1, eventId: 10, participants: expect.arrayContaining([{userId: 2}, {userId: 9}])}),
    );
    expect(mockNav.navigate).toHaveBeenCalledWith('MessageIndex', {id: 'chat1'});
  });

  it('shows an error when the chat cannot be created', async () => {
    mockCreateChat.mockResolvedValue({data: {}});
    await mount(joinedItem());
    await pressText('chat-icon');
    expect(mockNav.navigate).not.toHaveBeenCalled();
    expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({type: 'error'}));
  });

  it('shows an error when the chat request throws', async () => {
    mockCreateChat.mockRejectedValue(new Error('x'));
    await mount(joinedItem());
    await pressText('chat-icon');
    expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({type: 'error'}));
  });

  it('labels the creator as You only for their own match and Unknown when missing', async () => {
    await mount();
    expect(texts()).toContain('Creator');
    act(() => renderer.unmount());
    await mount(baseItem({users: []}));
    expect(texts()).toContain('Unknown');
  });

  it('shows the match type, gender label and level range', async () => {
    await mount(baseItem({genderCode: 'F', teamSize: 1}));
    expect(texts()).toEqual(expect.arrayContaining(["Women's Singles", '2.5 - 3.0', 'Tennis']));
  });
});
