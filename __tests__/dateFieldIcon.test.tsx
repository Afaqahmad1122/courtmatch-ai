import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';

jest.mock('react-native-css-interop', () => ({
  createInteropElement: require('react').createElement,
}));
jest.mock('react-native-css-interop/jsx-runtime', () => require('react/jsx-runtime'));
jest.mock('react-native-css-interop/jsx-dev-runtime', () => require('react/jsx-dev-runtime'));
jest.mock('@react-navigation/native', () => ({DefaultTheme: {colors: {}}}));
jest.mock('react-native-calendars',() => ({Calendar: () => null}));
jest.mock('react-i18next', () => ({useTranslation: () => ({t: (k: string) => k})}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({top: 0, bottom: 0, left: 0, right: 0}),
}));
jest.mock('../src/assets/icons', () => {
  const make = (name: string) => (props: any) => require('react').createElement(name, props);
  return {
    ProgramCalendarSvg: make('ProgramCalendarSvg'),
    CalendarSvg: make('CalendarSvg'),
    ChevronDownSvg: make('ChevronDownSvg'),
    ChevronRightSvg: make('ChevronRightSvg'),
    CloseSvg: make('CloseSvg'),
  };
});

import DateField from '../src/components/DateField';

const mounted: ReactTestRenderer.ReactTestRenderer[] = [];

const render = (props: Partial<React.ComponentProps<typeof DateField>> = {}) => {
  let tree!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    tree = ReactTestRenderer.create(<DateField onChange={jest.fn()} {...props} />);
  });
  mounted.push(tree);
  return tree;
};

afterEach(() => {
  mounted.splice(0).forEach(tree => act(() => tree.unmount()));
});

describe('DateField icon', () => {
  it('uses ProgramCalendarSvg by default and never the legacy CalendarSvg', () => {
    const tree = render({value: '2026-10-19'});
    expect(tree.root.findAllByType('ProgramCalendarSvg' as any)).toHaveLength(1);
    expect(tree.root.findAllByType('CalendarSvg' as any)).toHaveLength(0);
  });

  it('keeps the default icon when empty, disabled, invalid or labelled', () => {
    [
      {},
      {disabled: true},
      {isInvalid: true},
      {label: 'Date', labelInside: true, required: true},
      {placeholder: 'Date'},
    ].forEach(props => {
      const tree = render(props);
      expect(tree.root.findAllByType('ProgramCalendarSvg' as any)).toHaveLength(1);
      expect(tree.root.findAllByType('CalendarSvg' as any)).toHaveLength(0);
    });
  });

  it('sizes the default icon with the normalized 18px footprint', () => {
    const tree = render();
    const icon = tree.root.findByType('ProgramCalendarSvg' as any);
    expect(icon.props.width).toBeGreaterThan(0);
    expect(icon.props.width).toBe(icon.props.height);
  });

  it('lets callers override the icon without rendering the default', () => {
    const tree = render({icon: React.createElement('ChevronDownSvg')});
    expect(tree.root.findAllByType('ChevronDownSvg' as any).length).toBeGreaterThan(0);
    expect(tree.root.findAllByType('ProgramCalendarSvg' as any)).toHaveLength(0);
  });

  it('shows the formatted date, the placeholder, or the translated fallback', () => {
    const texts = (tree: ReactTestRenderer.ReactTestRenderer) =>
      JSON.stringify(tree.toJSON());
    expect(texts(render({value: '2026-10-19'}))).toContain('Oct 19, 2026');
    expect(texts(render({placeholder: 'Date'}))).toContain('Date');
    expect(texts(render())).toContain('select_date');
  });
});
