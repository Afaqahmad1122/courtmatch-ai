/** SignWaiverModal: minor waivers must record the child as participant and the parent/guardian as signer. */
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

const adult: any = { id: '1', firstName: 'Kane', lastName: 'Williams', email: '', phone: '', gender: '', dob: '', isChild: false, confirmed: true, waiverSigned: false };
const child: any = { ...adult, id: '2', firstName: 'Mini', lastName: 'Cooper', isChild: true };

const render = (props: any = {}) => {
  const onSubmit = jest.fn();
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(
      <SignWaiverModal visible guest={adult} clubName="Club" waiver={{ id: 1, name: 'W', content: 'x' } as any} onClose={jest.fn()} onSubmit={onSubmit} {...props} />,
    );
  });
  return { r, onSubmit };
};

const inputs = (r: ReactTestRenderer.ReactTestRenderer) => r.root.findAllByType('MockInput' as any);
const participant = (r: ReactTestRenderer.ReactTestRenderer) => {
  const [first, last] = inputs(r).filter(i => i.props.placeholder === 'First Name' || i.props.placeholder === 'Last Name');
  return [first?.props.value, last?.props.value];
};
const guardian = (r: ReactTestRenderer.ReactTestRenderer) => r.root.findAllByType('MockGuardianFields' as any)[0];
const toggle = (r: ReactTestRenderer.ReactTestRenderer) => r.root.findAllByType('MockSigningFor' as any)[0];
const pick = (r: ReactTestRenderer.ReactTestRenderer, v: 'self' | 'minor') => act(() => { toggle(r).props.onSigningForChange(v); });

const completeAndSubmit = (r: ReactTestRenderer.ReactTestRenderer, onSubmit: jest.Mock) => {
  const agree = r.root.findAllByType('MockCheckbox' as any)[0];
  act(() => { agree.props.onPress(); });
  const typeToggle = r.root.findAll(n => (n.type as any) === 'Text' && n.props.children === 'Type')[0];
  let pressable: any = typeToggle.parent;
  while (pressable && typeof pressable.props.onPress !== 'function') pressable = pressable.parent;
  act(() => { pressable.props.onPress(); });
  act(() => { r.root.findAllByType('MockInput' as any).find(i => /Signature$/.test(String(i.props.placeholder)))!.props.onChangeText('Kane Williams'); });
  act(() => { guardian(r).props.onGuardianRelationshipChange('Parent'); });
  act(() => { r.root.findByType('MockButton' as any).props.onPress(); });
  return onSubmit.mock.calls[0]?.[0];
};

describe('SignWaiverModal minor / guardian identity', () => {
  test('adult starts as self with their own name as participant and no guardian', () => {
    const { r } = render();
    expect(participant(r)).toEqual(['Kane', 'Williams']);
    expect(guardian(r)).toBeUndefined();
  });

  test('choosing minor clears the adult name from participant and makes the adult the guardian', () => {
    const { r } = render();
    pick(r, 'minor');
    expect(participant(r)).toEqual(['', '']);
    expect(guardian(r).props.guardianFirstName).toBe('Kane');
    expect(guardian(r).props.guardianLastName).toBe('Williams');
  });

  test('switching back to self restores the adult as participant and drops the guardian', () => {
    const { r } = render();
    pick(r, 'minor');
    pick(r, 'self');
    expect(participant(r)).toEqual(['Kane', 'Williams']);
    expect(guardian(r)).toBeUndefined();
  });

  test('minor submit needs a child name different from blank and sends child + guardian separately', () => {
    const { r, onSubmit } = render();
    pick(r, 'minor');
    const [first, last] = inputs(r).filter(i => i.props.placeholder === 'First Name' || i.props.placeholder === 'Last Name').slice(0, 2);
    act(() => { first.props.onChangeText('Mini'); });
    act(() => { last.props.onChangeText('Williams'); });
    const payload = completeAndSubmit(r, onSubmit);
    expect(payload.filledData).toMatchObject({
      signingFor: 'minor',
      participantFirstName: 'Mini',
      participantLastName: 'Williams',
      firstName: 'Mini',
      lastName: 'Williams',
      guardianFirstName: 'Kane',
      guardianLastName: 'Williams',
      guardianRelationship: 'Parent',
    });
  });

  test('minor submit is blocked while the child name is still blank', () => {
    const { r, onSubmit } = render();
    pick(r, 'minor');
    expect(completeAndSubmit(r, onSubmit)).toBeUndefined();
  });

  test('child guest opens as minor with the child as participant and the signer as guardian', () => {
    const { r } = render({ guest: child, signer: { firstName: 'Kane', lastName: 'Williams' } });
    expect(participant(r)).toEqual(['Mini', 'Cooper']);
    expect(guardian(r).props.guardianFirstName).toBe('Kane');
    expect(guardian(r).props.guardianLastName).toBe('Williams');
  });

  test('child guest without a known signer leaves the guardian blank (never the child)', () => {
    const { r } = render({ guest: child });
    expect(participant(r)).toEqual(['Mini', 'Cooper']);
    expect(guardian(r).props.guardianFirstName).toBe('');
  });

  test('another member signed for by the owner: minor uses the owner as guardian, not the member', () => {
    const { r } = render({ guest: { ...adult, id: '3', firstName: 'Sheena', lastName: 'Williams' }, signer: { firstName: 'Kane', lastName: 'Williams' } });
    pick(r, 'minor');
    expect(participant(r)).toEqual(['', '']);
    expect(guardian(r).props.guardianFirstName).toBe('Kane');
  });
});
