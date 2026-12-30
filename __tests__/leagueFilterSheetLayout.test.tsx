/** League filter drawer: every filter dropdown is stacked in a single full-width column. */
import React from 'react';
import {StyleSheet} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';

jest.mock('react-native-css-interop', () => ({createInteropElement: require('react').createElement}));
jest.mock('react-native-css-interop/jsx-runtime', () => require('react/jsx-runtime'));
jest.mock('react-native-css-interop/jsx-dev-runtime', () => require('react/jsx-dev-runtime'));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('react-native-actions-sheet', () => ({SheetManager: {show: jest.fn(), hide: jest.fn()}}));
jest.mock('react-native-calendars', () => ({
  Calendar: 'Calendar',
  LocaleConfig: {defaultLocale: '', locales: {'': {dayNamesShort: ['a']}}},
}));
jest.mock('@react-navigation/native', () => ({DefaultTheme: {colors: {}}}));
jest.mock('react-i18next', () => ({useTranslation: () => ({t: (k: string) => k})}));
jest.mock('../src/components/DropdownComponent', () => 'DropdownComponent');
jest.mock('../src/assets/icons', () => ({ChevronRightSvg: 'ChevronRightSvg', CloseSvg: 'CloseSvg'}));

import LeagueFilterSheet from '../src/sheets/LeagueFilterSheet';

const render = (payload: any = {}) => {
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(<LeagueFilterSheet {...({sheetId: 's', payload} as any)} />);
  });
  return r;
};

const dropdowns = (r: ReactTestRenderer.ReactTestRenderer) =>
  r.root.findAll(n => (n.type as any) === 'DropdownComponent');

const parentOf = (node: ReactTestRenderer.ReactTestInstance) => node.parent!;

describe('LeagueFilterSheet layout', () => {
  it('renders status, sport, type and gender dropdowns in that order', () => {
    const labels = dropdowns(render()).map(d => d.props.label);
    expect(labels).toEqual(['status', 'sport', 'type', 'gender_competition']);
  });

  it('gives every dropdown a full-width container', () => {
    dropdowns(render()).forEach(d => {
      expect(StyleSheet.flatten(d.props.containerStyle).width).toBe('100%');
    });
  });

  it('stacks the dropdowns in a column that neither wraps nor spreads horizontally', () => {
    const [first] = dropdowns(render());
    const list = StyleSheet.flatten(parentOf(first).props.style);
    expect(list.flexDirection).toBe('column');
    expect(list.flexWrap).toBeUndefined();
    expect(list.justifyContent).toBeUndefined();
    expect(list.rowGap).toBeGreaterThan(0);
  });

  it('keeps all four dropdowns inside the same single container', () => {
    const parents = new Set(dropdowns(render()).map(parentOf));
    expect(parents.size).toBe(1);
  });

  it('still renders the column with an empty or missing payload', () => {
    expect(dropdowns(render(undefined))).toHaveLength(4);
    expect(dropdowns(render({}))).toHaveLength(4);
  });

  it('applies a selection and triggers the parent refetch', () => {
    const setSelectedStatus = jest.fn();
    const onFilterPress = jest.fn();
    const statusDropdown = [{id: 0, label: 'All'}, {id: 3, label: 'Open'}];
    const [status] = dropdowns(render({setSelectedStatus, onFilterPress, statusDropdown}));
    act(() => status.props.onValueChange({id: 3}));
    expect(setSelectedStatus).toHaveBeenCalledWith(3);
    act(() => status.props.onValueChange({id: 0}));
    expect(setSelectedStatus).toHaveBeenLastCalledWith(undefined);
    expect(onFilterPress).toHaveBeenCalledTimes(2);
  });

  it('maps the all option to undefined for type and gender', () => {
    const setSelectedType = jest.fn();
    const setSelectedGender = jest.fn();
    const ds = dropdowns(render({setSelectedType, setSelectedGender}));
    act(() => ds[2].props.onValueChange({code: 'all'}));
    act(() => ds[2].props.onValueChange({code: 'singles'}));
    act(() => ds[3].props.onValueChange({code: 'all'}));
    act(() => ds[3].props.onValueChange({code: 'mixed'}));
    expect(setSelectedType.mock.calls).toEqual([[undefined], ['singles']]);
    expect(setSelectedGender.mock.calls).toEqual([[undefined], ['mixed']]);
  });

  it('does not throw when callbacks are missing', () => {
    const ds = dropdowns(render({}));
    expect(() => act(() => ds[0].props.onValueChange({id: 1}))).not.toThrow();
  });
});
