/** Tournament Teams step: the Players capacity is saved on blur, when leaving the step and before generating. */
import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';

jest.mock('react-native-css-interop', () => ({createInteropElement: require('react').createElement}));
jest.mock('react-native-css-interop/jsx-runtime', () => require('react/jsx-runtime'));
jest.mock('react-native-css-interop/jsx-dev-runtime', () => require('react/jsx-dev-runtime'));
jest.mock('react-i18next', () => {
  const en = require('../src/translation/lang/en.json');
  return {useTranslation: () => ({t: (k: string) => en[k], i18n: {language: 'en'}})};
});
jest.mock('@react-navigation/native', () => ({DefaultTheme: {colors: {}}, useNavigation: () => ({}), useRoute: () => ({params: {}})}));
jest.mock('react-native-gesture-handler', () => ({TextInput: require('react-native').TextInput}));
const mockToast = jest.fn();
jest.mock('react-native-toast-message', () => ({__esModule: true, default: {show: (...a: any[]) => mockToast(...a)}}));
jest.mock('@d11/react-native-fast-image', () => () => null);
jest.mock('../src/components/Button', () => (p: any) => require('react').createElement('MockButton', p));
jest.mock('../src/components/ProfilePlaceholder', () => () => null);
jest.mock('../src/assets/icons', () => new Proxy({}, {get: () => () => null}));
jest.mock('../src/redux/hooks', () => ({
  useAppSelector: (s: any) => s({clubReducer: {clubInfo: {id: 1}}}),
}));
jest.mock('../src/screens/tournaments/admin/teams/CalcuttaPairingsModal', () => () => null);

const mockEdit = jest.fn();
const mockSettings = jest.fn();
const mockFill = jest.fn();
jest.mock('../src/services/V1/actions', () => new Proxy(
  {
    editEventAction: (...a: any[]) => mockEdit(...a),
    updateTournamentSettingsAction: (...a: any[]) => mockSettings(...a),
    fillTournamentBracketAction: (...a: any[]) => mockFill(...a),
  },
  {get: (t: any, k: string) => (k in t ? t[k] : jest.fn(async () => undefined))},
));

import {TextInput} from 'react-native';
import TournamentTeams from '../src/screens/tournaments/admin/teams/TournamentTeams';

const mounted: any[] = [];
const flush = async (n = 6) => {
  for (let i = 0; i < n; i++) await act(async () => {await Promise.resolve();});
};

const EVENT = {id: 77, tournamentType: 'single_elimination', teamSize: 1, genderCode: 'M', capacity: 0, userEvents: []};

const render = async (event: any = EVENT, onChanged = jest.fn()) => {
  let tree: any;
  await act(async () => {
    tree = ReactTestRenderer.create(
      <TournamentTeams event={event} tournamentData={null} onChanged={onChanged} onManagePlayers={jest.fn()} />,
    );
  });
  await flush();
  mounted.push(tree);
  return {tree, onChanged};
};

const input = (tree: any) => tree.root.findAllByType(TextInput)[0];
const type = async (tree: any, v: string) => act(async () => input(tree).props.onChangeText(v));
const blur = async (tree: any) => {
  await act(async () => {
    await input(tree).props.onBlur();
  });
  await flush();
};
const unmount = async (tree: any) => {
  await act(async () => tree.unmount());
  mounted.splice(mounted.indexOf(tree), 1);
  await flush();
};

beforeEach(() => {
  jest.clearAllMocks();
  mockEdit.mockResolvedValue({data: {}});
  mockSettings.mockResolvedValue({});
  mockFill.mockResolvedValue({});
});
afterEach(() => {
  mounted.splice(0).forEach(t => act(() => t.unmount()));
});

describe('capacity is saved when the field is blurred', () => {
  it('sends the typed value and refreshes the parent', async () => {
    const {tree, onChanged} = await render();
    await type(tree, '12');
    await blur(tree);
    expect(mockEdit).toHaveBeenCalledWith({clubId: 1, eventId: 77, data: {capacity: 12}});
    expect(onChanged).toHaveBeenCalledTimes(1);
  });

  it('ignores non-numeric input', async () => {
    const {tree} = await render();
    await type(tree, '12');
    await type(tree, '1a2');
    expect(input(tree).props.value).toBe('12');
    await type(tree, '12');
    expect(input(tree).props.value).toBe('12');
  });

  it.each([['empty', ''], ['zero', '0']])('does not save %s', async (_n, v) => {
    const {tree} = await render();
    await type(tree, v);
    await blur(tree);
    expect(mockEdit).not.toHaveBeenCalled();
  });

  it('does not save an unchanged value again', async () => {
    const {tree} = await render({...EVENT, capacity: 12});
    await blur(tree);
    expect(mockEdit).not.toHaveBeenCalled();
    await type(tree, '12');
    await blur(tree);
    expect(mockEdit).not.toHaveBeenCalled();
  });

  it('saves only once for blur followed by leaving the step', async () => {
    const {tree} = await render();
    await type(tree, '12');
    await blur(tree);
    await unmount(tree);
    expect(mockEdit).toHaveBeenCalledTimes(1);
  });
});

describe('capacity is saved when the step is left without blurring', () => {
  it('flushes the pending value on unmount', async () => {
    const {tree, onChanged} = await render();
    await type(tree, '12');
    await unmount(tree);
    expect(mockEdit).toHaveBeenCalledWith({clubId: 1, eventId: 77, data: {capacity: 12}});
    expect(onChanged).toHaveBeenCalled();
  });

  it('flushes the latest of several edits only', async () => {
    const {tree} = await render();
    await type(tree, '1');
    await type(tree, '12');
    await unmount(tree);
    expect(mockEdit).toHaveBeenCalledTimes(1);
    expect(mockEdit.mock.calls[0][0].data.capacity).toBe(12);
  });

  it('does not save on unmount when nothing was typed', async () => {
    const {tree} = await render();
    await unmount(tree);
    expect(mockEdit).not.toHaveBeenCalled();
  });

  it('a remount shows the saved value from the refreshed event', async () => {
    const {tree} = await render();
    await type(tree, '12');
    await unmount(tree);
    const again = await render({...EVENT, capacity: 12});
    expect(input(again.tree).props.value).toBe('12');
  });
});

describe('failures', () => {
  it.each([
    ['rejects', () => mockEdit.mockRejectedValue(new Error('boom'))],
    ['returns nothing', () => mockEdit.mockResolvedValue(false)],
  ])('shows an error and keeps the value when saving %s, then retries on the next blur', async (_n, arrange) => {
    arrange();
    const {tree, onChanged} = await render();
    await type(tree, '12');
    await blur(tree);
    expect(mockToast).toHaveBeenCalledWith({type: 'error', text2: 'An error occurred'});
    expect(onChanged).not.toHaveBeenCalled();
    expect(input(tree).props.value).toBe('12');
    mockEdit.mockResolvedValue({data: {}});
    await blur(tree);
    expect(mockEdit).toHaveBeenCalledTimes(2);
    expect(onChanged).toHaveBeenCalledTimes(1);
  });

  it('shares one request when blur happens while a save is in flight', async () => {
    let release!: (v: any) => void;
    mockEdit.mockReturnValueOnce(new Promise(r => (release = r)));
    const {tree} = await render();
    await type(tree, '12');
    const first = act(async () => {
      input(tree).props.onBlur();
    });
    await first;
    await unmount(tree);
    expect(mockEdit).toHaveBeenCalledTimes(1);
    await act(async () => release({data: {}}));
    await flush();
    expect(mockEdit).toHaveBeenCalledTimes(1);
  });

  it('saves a newer value typed while the previous save was in flight', async () => {
    let release!: (v: any) => void;
    mockEdit.mockReturnValueOnce(new Promise(r => (release = r)));
    const {tree} = await render();
    await type(tree, '12');
    await act(async () => {
      input(tree).props.onBlur();
    });
    await type(tree, '16');
    await act(async () => {
      input(tree).props.onBlur();
    });
    await act(async () => release({data: {}}));
    await flush(10);
    expect(mockEdit.mock.calls.map(c => c[0].data.capacity)).toEqual([12, 16]);
  });
});

describe('generating saves the capacity first', () => {
  const findGenerate = (tree: any) =>
    tree.root.findAllByType('MockButton' as any).find((b: any) => /generate/i.test(String(b.props.title)));

  it('persists the typed capacity before updating the settings', async () => {
    const {tree} = await render();
    await type(tree, '12');
    await act(async () => {
      await findGenerate(tree).props.onPress();
    });
    await flush();
    expect(mockEdit).toHaveBeenCalledTimes(1);
    expect(mockSettings).toHaveBeenCalledWith(77, {tournamentTeamCount: 12});
    expect(mockEdit.mock.invocationCallOrder[0]).toBeLessThan(mockSettings.mock.invocationCallOrder[0]);
  });

  it('does not generate when saving the capacity fails', async () => {
    mockEdit.mockResolvedValue(false);
    const {tree} = await render();
    await type(tree, '12');
    await act(async () => {
      await findGenerate(tree).props.onPress();
    });
    await flush();
    expect(mockSettings).not.toHaveBeenCalled();
  });

  it('asks for players first when the capacity is too small, without saving', async () => {
    const {tree} = await render();
    await type(tree, '1');
    await act(async () => {
      await findGenerate(tree).props.onPress();
    });
    await flush();
    expect(mockEdit).not.toHaveBeenCalled();
    expect(mockSettings).not.toHaveBeenCalled();
    expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({type: 'error'}));
  });
});
