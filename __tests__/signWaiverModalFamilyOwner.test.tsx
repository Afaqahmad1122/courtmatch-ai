/** SignWaiverModal: "Sign as Family Owner for all" checkbox visibility, submit gating and payload. */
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
  ScrollView: ({children}: any) => children,
}));
jest.mock('react-native-svg', () => ({
  __esModule: true,
  default: () => null,
  Path: () => null,
}));
jest.mock('../src/assets/icons', () => ({BackSvg: () => null}));
jest.mock('../src/assets/images/Doc.svg', () => () => null);
jest.mock('../src/components/Button', () => ({
  __esModule: true,
  default: (props: any) => require('react').createElement('MockButton', props),
}));
jest.mock('../src/components/CheckBox', () => ({
  __esModule: true,
  default: (props: any) => require('react').createElement('MockCheckbox', props),
}));
jest.mock('../src/components/DateField', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('../src/components/HtmlText', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('../src/components/TextInput', () => ({
  __esModule: true,
  default: (props: any) => require('react').createElement('MockInput', props),
}));
jest.mock('react-native-toast-message', () => ({__esModule: true, default: () => null}));
jest.mock('../src/utils/toastConfig', () => ({toastConfig: {}}));
jest.mock('../src/components/WaiverGuardianFields', () => ({
  GuardianFields: (props: any) => require('react').createElement('MockGuardianFields', props),
  SigningForToggle: (props: any) => require('react').createElement('MockSigningFor', props),
  resolveGuardianRelationship: (r: string) => r,
}));

import SignWaiverModal from '../src/screens/checkins/SignWaiverModal';

const guest: any = {
  id: '2',
  firstName: 'Mini',
  lastName: 'Cooper',
  email: '',
  phone: '',
  gender: '',
  dob: '',
  isChild: false,
  confirmed: true,
  waiverSigned: false,
};

const FAMILY_LABEL = /Sign as Family Owner for all/;

const render = (props: any = {}) => {
  const onSubmit = jest.fn();
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(
      <SignWaiverModal
        visible
        guest={guest}
        clubName="Club"
        waiver={{id: 1, name: 'Waiver', content: 'x'} as any}
        onClose={jest.fn()}
        onSubmit={onSubmit}
        {...props}
      />,
    );
  });
  return {r, onSubmit};
};

const checkboxes = (r: ReactTestRenderer.ReactTestRenderer) =>
  r.root.findAllByType('MockCheckbox' as any);
const familyCheckbox = (r: ReactTestRenderer.ReactTestRenderer) =>
  checkboxes(r).find(c => FAMILY_LABEL.test(String(c.props.label)));
const agreeCheckbox = (r: ReactTestRenderer.ReactTestRenderer) =>
  checkboxes(r).find(c => !FAMILY_LABEL.test(String(c.props.label)))!;
const button = (r: ReactTestRenderer.ReactTestRenderer) => r.root.findByType('MockButton' as any);

const fillValidForm = (r: ReactTestRenderer.ReactTestRenderer) => {
  act(() => {
    agreeCheckbox(r).props.onPress();
  });
  const typeToggle = r.root.findAll(
    n => (n.type as any) === 'Text' && n.props.children === 'Type',
  )[0];
  let pressable: any = typeToggle.parent;
  while (pressable && typeof pressable.props.onPress !== 'function') {
    pressable = pressable.parent;
  }
  act(() => {
    pressable.props.onPress();
  });
  const signatureInput = r.root.findAllByType('MockInput' as any).find(
    i => i.props.placeholder === 'Signature',
  )!;
  act(() => {
    signatureInput.props.onChangeText('Kane Williams');
  });
};

describe('SignWaiverModal family owner option', () => {
  test('checkbox is hidden and submit works normally when there are no other members', () => {
    const {r, onSubmit} = render();
    expect(familyCheckbox(r)).toBeUndefined();
    fillValidForm(r);
    expect(button(r).props.disabled).toBeFalsy();
    act(() => {
      button(r).props.onPress();
    });
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit.mock.calls[0][0].applyToAll).toBeUndefined();
  });

  test('checkbox shows the total member count when other members remain', () => {
    const {r} = render({applyToAllCount: 2});
    expect(familyCheckbox(r)!.props.label).toBe('Sign as Family Owner for all 3 selected members');
    expect(familyCheckbox(r)!.props.checked).toBe(false);
  });

  test('submit stays disabled until the family owner checkbox is selected', () => {
    const {r, onSubmit} = render({applyToAllCount: 1});
    fillValidForm(r);
    expect(button(r).props.disabled).toBeTruthy();
    act(() => {
      button(r).props.onPress();
    });
    expect(onSubmit).not.toHaveBeenCalled();

    act(() => {
      familyCheckbox(r)!.props.onPress();
    });
    expect(button(r).props.disabled).toBeFalsy();
  });

  test('checking family owner alone does not enable submit without agreement and signature', () => {
    const {r} = render({applyToAllCount: 1});
    act(() => {
      familyCheckbox(r)!.props.onPress();
    });
    expect(button(r).props.disabled).toBeTruthy();
  });

  test('unchecking the family owner checkbox disables submit again', () => {
    const {r} = render({applyToAllCount: 1});
    fillValidForm(r);
    act(() => {
      familyCheckbox(r)!.props.onPress();
    });
    expect(button(r).props.disabled).toBeFalsy();
    act(() => {
      familyCheckbox(r)!.props.onPress();
    });
    expect(button(r).props.disabled).toBeTruthy();
  });

  test('submit sends applyToAll with the typed signature when the checkbox is selected', () => {
    const {r, onSubmit} = render({applyToAllCount: 2});
    fillValidForm(r);
    act(() => {
      familyCheckbox(r)!.props.onPress();
    });
    act(() => {
      button(r).props.onPress();
    });
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit.mock.calls[0][0]).toMatchObject({
      signatureType: 'type',
      signatureText: 'Kane Williams',
      applyToAll: true,
      filledData: {participantFirstName: 'Mini', participantLastName: 'Cooper'},
    });
  });

  test('checkbox resets when the modal is opened for the next member', () => {
    const {r} = render({applyToAllCount: 1});
    act(() => {
      familyCheckbox(r)!.props.onPress();
    });
    expect(familyCheckbox(r)!.props.checked).toBe(true);
    act(() => {
      r.update(
        <SignWaiverModal
          visible
          guest={{...guest, id: '3', firstName: 'Sheena'}}
          clubName="Club"
          waiver={{id: 2, name: 'Waiver', content: 'x'} as any}
          applyToAllCount={1}
          onClose={jest.fn()}
          onSubmit={jest.fn()}
        />,
      );
    });
    expect(familyCheckbox(r)!.props.checked).toBe(false);
  });
});


describe('hideSigningFor', () => {
  const toggle = (r: ReactTestRenderer.ReactTestRenderer) => r.root.findAllByType('MockSigningFor' as any);
  const guardian = (r: ReactTestRenderer.ReactTestRenderer) => r.root.findAllByType('MockGuardianFields' as any);

  it('shows the Myself / For a minor toggle by default', () => {
    const {r} = render();
    expect(toggle(r)).toHaveLength(1);
  });

  it('hides the toggle when hideSigningFor is set', () => {
    const {r} = render({hideSigningFor: true});
    expect(toggle(r)).toHaveLength(0);
  });

  it('a non-child guest signs for self with no guardian fields when the toggle is hidden', () => {
    const {r} = render({hideSigningFor: true});
    expect(guardian(r)).toHaveLength(0);
  });

  it('a child guest still gets guardian fields when the toggle is hidden', () => {
    const {r} = render({hideSigningFor: true, guest: {...guest, isChild: true}});
    expect(toggle(r)).toHaveLength(0);
    expect(guardian(r)).toHaveLength(1);
  });

  it('keeps the toggle for a child guest when hideSigningFor is not set', () => {
    const {r} = render({guest: {...guest, isChild: true}});
    expect(toggle(r)).toHaveLength(1);
    expect(guardian(r)).toHaveLength(1);
  });

  it('switches the hidden state when the prop changes', () => {
    const {r} = render({hideSigningFor: true});
    act(() => {
      r.update(
        <SignWaiverModal
          visible
          guest={guest}
          clubName="Club"
          waiver={{id: 1, name: 'Waiver', content: 'x'} as any}
          onClose={jest.fn()}
          onSubmit={jest.fn()}
        />,
      );
    });
    expect(toggle(r)).toHaveLength(1);
  });
});
