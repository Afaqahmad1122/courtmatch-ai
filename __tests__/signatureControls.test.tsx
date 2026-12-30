import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {PanResponder, StyleSheet} from 'react-native';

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
const mockToDataURL = jest.fn();
jest.mock('react-native-svg', () => {
  const React = require('react');
  return {
    __esModule: true,
    default: React.forwardRef((_: any, ref: any) => {
      React.useImperativeHandle(ref, () => ({
        toDataURL: (cb: any) => mockToDataURL(cb),
      }));
      return null;
    }),
    Path: () => null,
  };
});
jest.mock('../src/assets/icons', () => ({BackSvg: () => null, ToastWarningSvg: () => null}));
jest.mock('../src/assets/images/Doc.svg', () => () => null);
jest.mock('../src/components/Button', () => ({
  __esModule: true,
  default: (props: any) => require('react').createElement('MockButton', props),
}));
jest.mock('../src/components/CheckBox', () => ({
  __esModule: true,
  default: (props: any) => require('react').createElement('MockCheckbox', props),
}));
jest.mock('../src/components/DateField', () => ({__esModule: true, default: () => null}));
jest.mock('../src/components/HtmlText', () => ({__esModule: true, default: () => null}));
jest.mock('../src/components/TextInput', () => ({
  __esModule: true,
  default: (props: any) => require('react').createElement('MockInput', props),
}));
jest.mock('react-native-toast-message', () => {
  const Toast: any = () => null;
  Toast.show = jest.fn();
  return {__esModule: true, default: Toast};
});
jest.mock('../src/utils/toastConfig', () => ({toastConfig: {}}));
jest.mock('../src/components/WaiverGuardianFields', () => ({
  GuardianFields: () => null,
  SigningForToggle: () => null,
  resolveGuardianRelationship: (r: string) => r,
}));
jest.mock('../src/redux/hooks', () => ({
  useAppSelector: (sel: any) => sel({clubReducer: {clubInfo: {id: 1, name: 'Club'}}}),
}));
jest.mock('../src/hooks/useAbortOnUnmount', () => ({useAbortOnUnmount: () => undefined}));
const mockSignWaiver = jest.fn();
jest.mock('../src/services/V1/actions', () => ({
  getCheckinQrStatusAction: jest.fn(async () => ({status: 'CHECK_IN_SUCCESS'})),
  getWaiverCheckinAction: jest.fn(async () => ({waiver: {id: 9, content: 'x'}})),
  signWaiverAction: (...args: any[]) => mockSignWaiver(...args),
}));

import SignWaiverModal from '../src/screens/checkins/SignWaiverModal';
import ClubWaiver from '../src/screens/home/ClubWaiver';

let panConfig: any;
beforeEach(() => {
  panConfig = undefined;
  mockToDataURL.mockReset();
  mockSignWaiver.mockReset();
  jest.spyOn(PanResponder, 'create').mockImplementation(((config: any) => {
    panConfig = config;
    return {panHandlers: {}};
  }) as any);
});
afterEach(() => jest.restoreAllMocks());

const evt = (x: number, y: number) => ({nativeEvent: {locationX: x, locationY: y}});
const drawStroke = (points: Array<[number, number]>) => {
  act(() => panConfig.onPanResponderGrant(evt(...points[0])));
  points.slice(1).forEach(p => act(() => panConfig.onPanResponderMove(evt(...p))));
  act(() => panConfig.onPanResponderRelease());
};
const tap = (x: number, y: number) => drawStroke([[x, y]]);

const textNodes = (r: ReactTestRenderer.ReactTestRenderer, label: string) =>
  r.root.findAll(n => (n.type as any) === 'Text' && n.props.children === label);
const pressOf = (node: ReactTestRenderer.ReactTestInstance) => {
  let p: any = node;
  while (p && typeof p.props.onPress !== 'function') p = p.parent;
  return p;
};
const press = (r: ReactTestRenderer.ReactTestRenderer, label: string) =>
  act(() => pressOf(textNodes(r, label)[0]).props.onPress());
const button = (r: ReactTestRenderer.ReactTestRenderer) => r.root.findByType('MockButton' as any);
const agree = (r: ReactTestRenderer.ReactTestRenderer) =>
  act(() => r.root.findAllByType('MockCheckbox' as any)[0].props.onPress());

const guest: any = {
  id: '2',
  firstName: 'Mini',
  lastName: 'Cooper',
  isChild: false,
  confirmed: true,
  waiverSigned: false,
};

describe('SignWaiverModal signature controls', () => {
  const render = () => {
    const onSubmit = jest.fn();
    let r!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      r = ReactTestRenderer.create(
        <SignWaiverModal
          visible
          guest={guest}
          waiver={{id: 1, name: 'W', content: 'x'} as any}
          onClose={jest.fn()}
          onSubmit={onSubmit}
        />,
      );
    });
    agree(r);
    return {r, onSubmit};
  };

  test('a tap without a stroke is not a signature', () => {
    const {r} = render();
    tap(10, 10);
    expect(button(r).props.disabled).toBeTruthy();
    expect(textNodes(r, 'Clear')).toHaveLength(0);
  });

  test('draw: a real stroke enables submit and sends a draw payload', () => {
    const {r, onSubmit} = render();
    drawStroke([[5, 5], [20, 30], [40, 10]]);
    expect(button(r).props.disabled).toBeFalsy();
    act(() => button(r).props.onPress());
    expect(mockToDataURL).toHaveBeenCalledTimes(1);
    act(() => mockToDataURL.mock.calls[0][0]('BASE64'));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit.mock.calls[0][0]).toMatchObject({
      signatureType: 'draw',
      signatureBase64: 'BASE64',
    });
  });

  test('draw: double pressing submit before the capture returns sends once', () => {
    const {r, onSubmit} = render();
    drawStroke([[5, 5], [20, 30]]);
    act(() => button(r).props.onPress());
    act(() => button(r).props.onPress());
    expect(mockToDataURL).toHaveBeenCalledTimes(1);
    act(() => mockToDataURL.mock.calls[0][0]('B'));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  test('draw: Clear removes the signature and makes a new one mandatory', () => {
    const {r, onSubmit} = render();
    drawStroke([[5, 5], [20, 30]]);
    press(r, 'Clear');
    expect(textNodes(r, 'Clear')).toHaveLength(0);
    expect(button(r).props.disabled).toBeTruthy();
    act(() => button(r).props.onPress());
    expect(mockToDataURL).not.toHaveBeenCalled();
    expect(onSubmit).not.toHaveBeenCalled();
    drawStroke([[1, 1], [9, 9]]);
    expect(button(r).props.disabled).toBeFalsy();
  });

  test('draw: a tap after a stroke does not add an invisible stroke on top', () => {
    const {r} = render();
    drawStroke([[5, 5], [20, 30]]);
    tap(50, 50);
    press(r, 'Clear');
    expect(button(r).props.disabled).toBeTruthy();
  });

  test('type: typed text enables submit and sends a type payload', () => {
    const {r, onSubmit} = render();
    press(r, 'Type');
    const input = () => r.root.findAllByType('MockInput' as any).find(i => i.props.placeholder === 'Signature')!;
    act(() => input().props.onChangeText('  Kane  '));
    expect(button(r).props.disabled).toBeFalsy();
    act(() => button(r).props.onPress());
    expect(onSubmit.mock.calls[0][0]).toMatchObject({signatureType: 'type', signatureText: 'Kane'});
  });

  test('type: whitespace only is not a signature', () => {
    const {r} = render();
    press(r, 'Type');
    const input = r.root.findAllByType('MockInput' as any).find(i => i.props.placeholder === 'Signature')!;
    act(() => input.props.onChangeText('   '));
    expect(button(r).props.disabled).toBeTruthy();
  });

  test('type: Clear empties the signature and blocks submit', () => {
    const {r, onSubmit} = render();
    press(r, 'Type');
    const input = () => r.root.findAllByType('MockInput' as any).find(i => i.props.placeholder === 'Signature')!;
    act(() => input().props.onChangeText('Kane'));
    press(r, 'Clear');
    expect(input().props.value).toBe('');
    expect(button(r).props.disabled).toBeTruthy();
    act(() => button(r).props.onPress());
    expect(onSubmit).not.toHaveBeenCalled();
  });

  test('switching modes validates the active mode only', () => {
    const {r} = render();
    drawStroke([[5, 5], [20, 30]]);
    press(r, 'Type');
    expect(button(r).props.disabled).toBeTruthy();
    press(r, 'Draw');
    expect(button(r).props.disabled).toBeFalsy();
  });
});

describe('ClubWaiver signature pad', () => {
  const render = async () => {
    const navigation = {replace: jest.fn(), goBack: jest.fn()};
    let r!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      r = ReactTestRenderer.create(
        <ClubWaiver route={{params: {id: 1, userId: 3, token: 't'}}} navigation={navigation} />,
      );
    });
    agree(r);
    return {r, navigation};
  };

  test('a tap without a stroke is not a signature', async () => {
    const {r} = await render();
    tap(10, 10);
    expect(button(r).props.disabled).toBeTruthy();
    expect(textNodes(r, 'Clear')).toHaveLength(0);
  });

  test('Clear sits outside the draw pad so the pad cannot swallow its touch', async () => {
    const {r} = await render();
    drawStroke([[5, 5], [20, 30]]);
    expect(button(r).props.disabled).toBeFalsy();
    const clear = textNodes(r, 'Clear')[0];
    let node: any = clear.parent;
    while (node) {
      expect(StyleSheet.flatten(node.props.style)?.overflow).not.toBe('hidden');
      node = node.parent;
    }
    press(r, 'Clear');
    expect(button(r).props.disabled).toBeTruthy();
  });

  test('submit sends the drawn signature once even when pressed twice', async () => {
    mockSignWaiver.mockResolvedValue({});
    const {r, navigation} = await render();
    drawStroke([[5, 5], [20, 30]]);
    await act(async () => {
      button(r).props.onPress();
      button(r).props.onPress();
    });
    expect(mockSignWaiver).toHaveBeenCalledTimes(1);
    expect(mockSignWaiver.mock.calls[0][0].data.signatureType).toBe('draw');
    expect(navigation.replace).toHaveBeenCalledWith('ClubCheckinSuccess', expect.anything());
  });
});
