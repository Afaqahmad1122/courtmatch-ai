/** Toast body: capped at 8 lines by default, expandable per toast via props.text2Lines. */
import React from 'react';
import {Text} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';

jest.mock('react-native-css-interop', () => ({createInteropElement: require('react').createElement}));
jest.mock('react-native-css-interop/jsx-runtime', () => require('react/jsx-runtime'));
jest.mock('react-native-css-interop/jsx-dev-runtime', () => require('react/jsx-dev-runtime'));
jest.mock('react-native-safe-area-context', () => ({SafeAreaView: ({children}: any) => children}));
jest.mock('react-native-toast-message', () => ({__esModule: true, default: {hide: jest.fn()}}));
jest.mock('../src/assets/icons', () => new Proxy({}, {get: () => () => null}));
jest.mock('../src/constants/theme', () => ({myColors: new Proxy({}, {get: () => '#000'})}));
jest.mock('../src/utils/responsive', () => ({normalize: (n: number) => n}));

import {toastConfig} from '../src/utils/toastConfig';

const body = (props: any) => {
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(<>{toastConfig.error(props)}</>);
  });
  return r.root.findAllByType(Text).find(n => n.props.children === props.text2);
};

describe('toastConfig text2 lines', () => {
  const long = 'Event cancelled, but 2 refund(s) could not be processed. Please refund them manually from Billings.';

  it('keeps the 8 line cap by default', () => {
    expect(body({text2: long})!.props.numberOfLines).toBe(8);
    expect(body({text2: long, props: {}})!.props.numberOfLines).toBe(8);
  });

  it('honours a per-toast line limit', () => {
    expect(body({text2: long, props: {text2Lines: 2}})!.props.numberOfLines).toBe(2);
  });

  it('renders nothing without text', () => {
    let r!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      r = ReactTestRenderer.create(<>{toastConfig.success({})}</>);
    });
    expect(r.toJSON()).toBeNull();
  });
});
