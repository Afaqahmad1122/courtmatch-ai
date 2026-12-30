import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';

jest.mock('react-native-css-interop', () => ({
  createInteropElement: require('react').createElement,
}));
jest.mock('react-native-css-interop/jsx-runtime', () => require('react/jsx-runtime'));
jest.mock('react-native-css-interop/jsx-dev-runtime', () => require('react/jsx-dev-runtime'));
jest.mock('@react-navigation/native', () => ({DefaultTheme: {colors: {}}}));
jest.mock('react-i18next', () => ({useTranslation: () => ({t: (key: string) => key})}));
jest.mock('react-native-gesture-handler', () => ({
  ScrollView: (props: any) => require('react').createElement('MockScroll', props, props.children),
}));
jest.mock('../src/assets/icons', () => ({
  CloseSvg: () => require('react').createElement('MockClose'),
  TickSvg: () => require('react').createElement('MockTick'),
}));
jest.mock('../src/components/TextInput', () => ({
  __esModule: true,
  default: (props: any) => require('react').createElement('MockInput', props),
}));
jest.mock('../src/components/DropdownComponent', () => ({
  __esModule: true,
  default: (props: any) => require('react').createElement('MockDropdown', props),
}));

import GuestFormModal from '../src/components/GuestFormModal';
import {upsertAt} from '../src/screens/checkins/guestUtils';

const genders = [
  {code: 'M', description: 'Male'},
  {code: 'F', description: 'Female'},
];

const onSubmit = jest.fn();
const onClose = jest.fn();

const render = (props: any = {}) => {
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(
      <GuestFormModal visible genders={genders} onClose={onClose} onSubmit={onSubmit} {...props} />,
    );
  });
  return r;
};
const input = (r: ReactTestRenderer.ReactTestRenderer, placeholder: string) =>
  r.root.findAll(n => (n.type as any) === 'MockInput' && n.props.placeholder === placeholder)[0];
const type = (r: ReactTestRenderer.ReactTestRenderer, placeholder: string, value: string) =>
  act(() => input(r, placeholder).props.onChangeText(value));
const press = (node: ReactTestRenderer.ReactTestInstance) => {
  let p: any = node;
  while (p && typeof p.props.onPress !== 'function') p = p.parent;
  return p.props.onPress();
};
const tick = async (r: ReactTestRenderer.ReactTestRenderer) =>
  act(async () => {
    await press(r.root.findByType('MockTick' as any));
  });
const fill = (r: ReactTestRenderer.ReactTestRenderer) => {
  type(r, 'first_name', ' Jack ');
  type(r, 'last_name', 'Ma');
  type(r, 'phone_number', ' 8175551234 ');
  type(r, 'email', ' jckma@yahoo.com ');
};

beforeEach(() => {
  onSubmit.mockReset();
  onClose.mockReset();
});

describe('GuestFormModal', () => {
  it('rejects an empty form and shows every required error', async () => {
    const r = render();
    await tick(r);
    expect(onSubmit).not.toHaveBeenCalled();
    expect(input(r, 'first_name').props.errTxt).toBe('first_name_required');
    expect(input(r, 'last_name').props.errTxt).toBe('last_name_required');
    expect(input(r, 'phone_number').props.errTxt).toBeUndefined();
    expect(input(r, 'email').props.errTxt).toBe('email_required');
  });

  it('rejects whitespace-only names, a bad email and a bad phone', async () => {
    const r = render();
    type(r, 'first_name', '   ');
    type(r, 'last_name', ' ');
    type(r, 'phone_number', '123');
    type(r, 'email', 'jack@x');
    await tick(r);
    expect(onSubmit).not.toHaveBeenCalled();
    expect(input(r, 'first_name').props.errTxt).toBe('first_name_required');
    expect(input(r, 'last_name').props.errTxt).toBe('last_name_required');
    expect(input(r, 'phone_number').props.errTxt).toBe('invalid_inputs');
    expect(input(r, 'email').props.errTxt).toBe('email_not_valid');
  });

  it('submits trimmed values once for a valid guest, with gender optional', async () => {
    const r = render();
    fill(r);
    await tick(r);
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledWith({
      firstName: 'Jack',
      lastName: 'Ma',
      phone: '8175551234',
      email: 'jckma@yahoo.com',
      genderCode: '',
    });
  });

  it('submits a guest without a phone number', async () => {
    const r = render();
    type(r, 'first_name', 'Jack');
    type(r, 'last_name', 'Ma');
    type(r, 'email', 'jckma@yahoo.com');
    await tick(r);
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit.mock.calls[0][0].phone).toBe('');
  });

  it('includes the chosen gender', async () => {
    const r = render();
    fill(r);
    act(() => r.root.findByType('MockDropdown' as any).props.onValueChange({value: 'F'}));
    expect(r.root.findByType('MockDropdown' as any).props.value).toEqual({value: 'F', label: 'Female'});
    await tick(r);
    expect(onSubmit.mock.calls[0][0].genderCode).toBe('F');
  });

  it('clears a field error as soon as that field is edited', async () => {
    const r = render();
    await tick(r);
    type(r, 'first_name', 'Jack');
    expect(input(r, 'first_name').props.errTxt).toBeUndefined();
    expect(input(r, 'last_name').props.errTxt).toBe('last_name_required');
  });

  it('prefills when editing and resets to empty when reopened for a new guest', () => {
    const initial = {firstName: 'Jack', lastName: 'Ma', phone: '8175551234', email: 'j@x.com', genderCode: 'M'};
    const r = render({initialValues: initial});
    expect(input(r, 'first_name').props.value).toBe('Jack');
    expect(r.root.findByType('MockDropdown' as any).props.value).toEqual({value: 'M', label: 'Male'});
    act(() =>
      r.update(
        <GuestFormModal visible={false} genders={genders} onClose={onClose} onSubmit={onSubmit} />,
      ),
    );
    act(() =>
      r.update(<GuestFormModal visible genders={genders} onClose={onClose} onSubmit={onSubmit} />),
    );
    expect(input(r, 'first_name').props.value).toBe('');
    expect(input(r, 'email').props.value).toBe('');
  });

  it('blocks submit and shows the message when the email validator rejects', async () => {
    const validateEmail = jest.fn().mockResolvedValue('This email is already a member of the facility.');
    const r = render({validateEmail});
    fill(r);
    await tick(r);
    expect(validateEmail).toHaveBeenCalledWith('jckma@yahoo.com');
    expect(onSubmit).not.toHaveBeenCalled();
    expect(input(r, 'email').props.errTxt).toBe('This email is already a member of the facility.');
    type(r, 'email', 'other@x.com');
    validateEmail.mockResolvedValue(undefined);
    await tick(r);
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('does not run the validator when local validation fails', async () => {
    const validateEmail = jest.fn();
    const r = render({validateEmail});
    await tick(r);
    expect(validateEmail).not.toHaveBeenCalled();
  });

  it('submits once when the tick is pressed twice while the email is being checked', async () => {
    let finish!: (v?: string) => void;
    const validateEmail = jest.fn(() => new Promise<string | undefined>(res => (finish = res)));
    const r = render({validateEmail});
    fill(r);
    await act(async () => {
      press(r.root.findByType('MockTick' as any));
      press(r.root.findByType('MockTick' as any));
    });
    await act(async () => finish(undefined));
    expect(validateEmail).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('does not block the guest when the email validator throws', async () => {
    const validateEmail = jest.fn().mockRejectedValue(new Error('network'));
    const r = render({validateEmail});
    fill(r);
    await tick(r);
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(input(r, 'email').props.errTxt).toBeUndefined();
  });

  it('closes without submitting', () => {
    const r = render();
    act(() => press(r.root.findByType('MockClose' as any)));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onSubmit).not.toHaveBeenCalled();
  });
});

describe('upsertAt', () => {
  it('appends when the index is null, negative or out of range', () => {
    expect(upsertAt([1, 2], null, 3)).toEqual([1, 2, 3]);
    expect(upsertAt([1, 2], -1, 3)).toEqual([1, 2, 3]);
    expect(upsertAt([1, 2], 2, 3)).toEqual([1, 2, 3]);
  });

  it('replaces the guest at a valid index without mutating the original', () => {
    const list = [1, 2, 3];
    expect(upsertAt(list, 1, 9)).toEqual([1, 9, 3]);
    expect(list).toEqual([1, 2, 3]);
  });

  it('works on an empty list', () => {
    expect(upsertAt([], null, 'a')).toEqual(['a']);
    expect(upsertAt([], 0, 'a')).toEqual(['a']);
  });
});
