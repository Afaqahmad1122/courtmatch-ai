import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';

jest.mock('react-native-css-interop', () => ({createInteropElement: require('react').createElement}));
jest.mock('react-native-css-interop/jsx-runtime', () => require('react/jsx-runtime'));
jest.mock('react-native-css-interop/jsx-dev-runtime', () => require('react/jsx-dev-runtime'));
jest.mock('react-i18next', () => {
  const en = require('../src/translation/lang/en.json');
  return {useTranslation: () => ({t: (k: string) => en[k] ?? k})};
});
jest.mock('@d11/react-native-fast-image', () => 'FastImage');
jest.mock('../src/assets/icons', () => ({CrossSvg: () => null, ProfilePlaceholderSvg: () => null, SearchSvg: () => null}));
jest.mock('../src/constants/theme', () => ({myColors: new Proxy({}, {get: () => '#000'})}));
jest.mock('../src/constants/golobalStyle', () => ({useLanguageStyles: () => ({flexDirection: 'row'})}));
jest.mock('../src/utils/responsive', () => ({normalize: (n: number) => n}));
jest.mock('../src/redux/hooks', () => ({useAppSelector: () => ({clubInfo: {id: 1}})}));
jest.mock('../src/components/style', () => ({__esModule: true, default: {text14reg40: {}}}));
jest.mock('../src/components/ROW', () => 'ROW');

import AddPlayers from '../src/components/AddPlayers';

const textOf = (n: any): string =>
  typeof n === 'string' ? n : (n.children ?? []).map(textOf).join('');

const mount = async (props: any) => {
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = ReactTestRenderer.create(
      <AddPlayers
        selectedItems={[]}
        onPressRemove={jest.fn()}
        onSelect={jest.fn()}
        search={jest.fn(async () => [])}
        checkMembership={jest.fn(async () => true)}
        {...props}
      />,
    );
  });
  return tree;
};

describe('AddPlayers locked instructor chip', () => {
  it('shows a read-only chip with the Instructor tag and no remove button', async () => {
    const onPressRemove = jest.fn();
    const tree = await mount({lockedInstructor: {name: 'Jacob Thomas'}, onPressRemove});
    const text = textOf(tree.root.findAll(() => true)[0] as any);
    expect(text).toContain('Jacob Thomas');
    expect(text).toContain('Instructor');
    expect(tree.root.findAll((n: any) => typeof n.props?.onPress === 'function')).toHaveLength(0);
  });

  it('renders the instructor chip alongside removable players', async () => {
    const tree = await mount({
      lockedInstructor: {name: 'Jacob Thomas', profileImage: 'http://x/y.png'},
      selectedItems: [{id: 5, firstName: 'Pal'}],
    });
    const text = textOf(tree.root.findAll(() => true)[0] as any);
    expect(text).toContain('Jacob Thomas');
    expect(text).toContain('Pal');
    expect(tree.root.findAll((n: any) => typeof n.props?.onPress === 'function')).toHaveLength(1);
  });

  it('renders no chip area without players or instructor', async () => {
    const tree = await mount({});
    expect(textOf(tree.root.findAll(() => true)[0] as any)).not.toContain('Instructor');
  });
});
