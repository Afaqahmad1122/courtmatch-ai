import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {StyleSheet} from 'react-native';

jest.mock('react-native-css-interop', () => ({
  createInteropElement: require('react').createElement,
}));
jest.mock('react-native-css-interop/jsx-runtime', () => require('react/jsx-runtime'));
jest.mock('react-native-css-interop/jsx-dev-runtime', () => require('react/jsx-dev-runtime'));
jest.mock('@react-navigation/native', () => ({DefaultTheme: {colors: {}}}));
jest.mock('@d11/react-native-fast-image', () => (props: any) =>
  require('react').createElement('MockImage', props),
);
jest.mock('../src/assets/icons', () => ({
  ProfilePlaceholderSvg: () => require('react').createElement('MockPlaceholder'),
}));

import PersonAvatar from '../src/components/PersonAvatar';
import {getGuestAvatarPalette} from '../src/screens/checkins/guestUtils';

const render = (props: any) => {
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(<PersonAvatar {...props} />);
  });
  return r;
};
const initials = (r: ReactTestRenderer.ReactTestRenderer) =>
  r.root.findAll(n => (n.type as any) === 'Text').map(n => n.props.children);
const has = (r: ReactTestRenderer.ReactTestRenderer, type: string) =>
  r.root.findAllByType(type as any).length > 0;
const ringBackground = (r: ReactTestRenderer.ReactTestRenderer) =>
  StyleSheet.flatten(r.root.findAll(n => (n.type as any) === 'View')[0].props.style).backgroundColor;

describe('PersonAvatar', () => {
  it('shows the photo when there is one and never initials', () => {
    const r = render({uri: 'https://x/y.png', firstName: 'Afaq', lastName: 'Ahmad'});
    expect(has(r, 'MockImage')).toBe(true);
    expect(initials(r)).toEqual([]);
    expect(has(r, 'MockPlaceholder')).toBe(false);
  });

  it('shows first and last initials in capitals when there is no photo', () => {
    const r = render({uri: undefined, firstName: 'afaq', lastName: 'ahmad'});
    expect(initials(r)).toEqual(['AA']);
    expect(has(r, 'MockImage')).toBe(false);
    expect(has(r, 'MockPlaceholder')).toBe(false);
  });

  it('shows one initial when there is only a first name', () => {
    expect(initials(render({firstName: 'Rackie'}))).toEqual(['R']);
    expect(initials(render({firstName: 'Rackie', lastName: ''}))).toEqual(['R']);
    expect(initials(render({firstName: 'Rackie', lastName: null}))).toEqual(['R']);
  });

  it('treats an empty photo url like no photo', () => {
    expect(initials(render({uri: '', firstName: 'Afaq', lastName: 'Ahmad'}))).toEqual(['AA']);
    expect(initials(render({uri: null, firstName: 'Afaq'}))).toEqual(['A']);
  });

  it('trims names before taking initials', () => {
    expect(initials(render({firstName: '  afaq ', lastName: '  ahmad '}))).toEqual(['AA']);
  });

  it('falls back to the placeholder when there is no usable name', () => {
    for (const props of [{}, {firstName: ''}, {firstName: '   ', lastName: '  '}, {firstName: null, lastName: null}]) {
      const r = render(props);
      expect(has(r, 'MockPlaceholder')).toBe(true);
      expect(initials(r)).toEqual([]);
    }
  });

  it('uses the same colour for the same first name and the palette colour as background', () => {
    const a = render({firstName: 'Afaq', lastName: 'Ahmad'});
    const b = render({firstName: 'Afaq', lastName: 'Zed'});
    expect(ringBackground(a)).toBe(getGuestAvatarPalette('Afaq').bg);
    expect(ringBackground(a)).toBe(ringBackground(b));
  });

  it('keeps the white background for photos and the placeholder', () => {
    expect(ringBackground(render({uri: 'https://x/y.png', firstName: 'A'}))).toBe('#FFFFFF');
    expect(ringBackground(render({}))).toBe('#FFFFFF');
  });
});
