import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { Alert, ActivityIndicator } from 'react-native';

jest.mock('react-native-modal', () => ({ __esModule: true, default: ({ isVisible, children }: any) => (isVisible ? children : null) }));

jest.mock('react-native-css-interop', () => ({ createInteropElement: require('react').createElement }));
jest.mock('react-native-css-interop/jsx-runtime', () => require('react/jsx-runtime'));
jest.mock('react-native-css-interop/jsx-dev-runtime', () => require('react/jsx-dev-runtime'));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (k: string) => k, i18n: { language: 'en' } }) }));

const mockNav = { navigate: jest.fn(), goBack: jest.fn() };
let mockRoute: any;
jest.mock('@react-navigation/native', () => ({
  DefaultTheme: { colors: {} },
  useNavigation: () => mockNav,
  useRoute: () => mockRoute,
}));
jest.mock('../src/redux/hooks', () => ({
  useAppSelector: (fn: any) =>
    fn({ clubReducer: { clubInfo: { id: 1 } }, userReducer: { userInfo: { email: 'owner@email.com' } } }),
  useAppDispatch: () => jest.fn(),
}));
jest.mock('react-native-linear-gradient', () => 'LinearGradient');
jest.mock('@d11/react-native-fast-image', () => ({ __esModule: true, default: 'FastImage' }));
jest.mock('react-native-toast-message', () => ({ __esModule: true, default: { show: jest.fn() } }));
jest.mock('../src/components/TitleText', () => {
  const { Text } = require('react-native');
  return { __esModule: true, default: ({ children }: any) => <Text>{children}</Text> };
});
jest.mock('../src/components/ProfilePlaceholder', () => () => null);
jest.mock('../src/components/TextInput', () => () => null);
jest.mock('../src/components/Button', () => {
  const { Pressable, Text } = require('react-native');
  return { __esModule: true, default: ({ title, onPress }: any) => (<Pressable onPress={onPress}><Text>{title}</Text></Pressable>) };
});
jest.mock('../src/components/DateField', () => () => null);
const mockDropdowns: any[] = [];
jest.mock('../src/components/DropdownComponent', () => ({
  __esModule: true,
  default: (p: any) => { mockDropdowns.push(p); return null; },
}));
jest.mock('../src/components/FamilyPermissionsPanel', () => () => null);
jest.mock('../src/components/FamilyChatAccessPanel', () => ({ __esModule: true, default: () => null }));
jest.mock('../src/components/FamilyInfoBox', () => () => null);
jest.mock('../src/assets/icons', () => {
  const { View } = require('react-native');
  const make = (name: string) => (p: any) => <View testID={name} color={p.color} />;
  return new Proxy({ __esModule: true }, { get: (t: any, k: string) => (k in t ? t[k] : make(k)) });
});

const mockRevoke = jest.fn();
const mockDelete = jest.fn();
const mockDeleteTemp = jest.fn();
const mockGraduate = jest.fn();
const mockUpdateRole = jest.fn();
const mockSavePerms = jest.fn();
jest.mock('../src/services/V1/actions', () => {
  const resolved = () => jest.fn().mockResolvedValue(undefined);
  return new Proxy(
    {
      __esModule: true,
      revokeFamilyMemberAccessAction: (...a: any[]) => mockRevoke(...a),
      deleteFamilyMemberAction: (...a: any[]) => mockDelete(...a),
      deleteTemporaryFamilyMemberAction: (...a: any[]) => mockDeleteTemp(...a),
      graduateFamilyMemberAction: (...a: any[]) => mockGraduate(...a),
      updateFamilyMemberAction: (...a: any[]) => mockUpdateRole(...a),
      saveFamilyMemberPermissionsAction: (...a: any[]) => mockSavePerms(...a),
    } as any,
    { get: (t, k) => (k in t ? t[k] : resolved()) },
  );
});

import Toast from 'react-native-toast-message';
import EditFamilyMember from '../src/screens/profile/EditFamilyMember';

const baseMember = {
  id: 9,
  userId: 42,
  firstName: 'Brianna',
  lastName: 'Bell',
  email: 'bellan8373@email.com',
  birthDate: '2015-01-01',
  memberType: 3,
  genderCode: 'F',
  hasLogin: true,
};

const flush = () => act(async () => { await Promise.resolve(); });

const render = async (member: any) => {
  mockRoute = { params: { member } };
  let r!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => { r = ReactTestRenderer.create(<EditFamilyMember />); });
  return r;
};

const textsOf = (r: ReactTestRenderer.ReactTestRenderer) =>
  r.root.findAll(n => (n.type as any) === 'Text').map(n => [].concat(n.props.children).join(''));
const pressRevokeButton = (r: ReactTestRenderer.ReactTestRenderer) => {
  const texts = r.root.findAll(n => (n.type as any) === 'Text' && [].concat(n.props.children).join('') === 'Revoke Sign-in Access');
  if (!texts.length) return null;
  let node: any = texts[0];
  while (node && !node.props?.onPress) node = node.parent;
  return node;
};

const pressText = (r: ReactTestRenderer.ReactTestRenderer, label: string, first = false) => {
  const texts = r.root.findAll(n => (n.type as any) === 'Text' && [].concat(n.props.children).join('') === label);
  if (!texts.length) return null;
  let node: any = first ? texts[0] : texts[texts.length - 1];
  while (node && !node.props?.onPress) node = node.parent;
  return node;
};
const openModal = async (r: ReactTestRenderer.ReactTestRenderer) => {
  await act(async () => { pressRevokeButton(r).props.onPress(); });
};
const confirm = async (r: ReactTestRenderer.ReactTestRenderer) => {
  await act(async () => { await pressText(r, 'Yes, revoke')!.props.onPress(); });
};
let alertSpy: jest.SpyInstance;

beforeEach(() => {
  jest.clearAllMocks();
  mockDropdowns.length = 0;
  alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});

describe('Revoke Sign-in Access', () => {
  it('shows the button when a password is set', async () => {
    const r = await render(baseMember);
    expect(pressRevokeButton(r)).toBeTruthy();
    expect(textsOf(r)).toContain('Reset Password');
  });

  it('hides the button when no password is set', async () => {
    const r = await render({ ...baseMember, hasLogin: false });
    expect(pressRevokeButton(r)).toBeNull();
  });

  it('hides the button for temporary members', async () => {
    const r = await render({ ...baseMember, temporary: true });
    expect(pressRevokeButton(r)).toBeNull();
  });

  it('hides the button when the member has no userId', async () => {
    const r = await render({ ...baseMember, userId: undefined });
    expect(pressRevokeButton(r)).toBeNull();
  });

  it('opens a custom modal (not a native alert) and does not call the API before confirming', async () => {
    const r = await render(baseMember);
    expect(pressText(r, 'Yes, revoke')).toBeNull();
    await openModal(r);
    expect(alertSpy).not.toHaveBeenCalled();
    expect(pressText(r, 'Yes, revoke')).toBeTruthy();
    expect(textsOf(r).some(t => t.includes("Revoke Brianna's access?"))).toBe(true);
    expect(mockRevoke).not.toHaveBeenCalled();
  });

  it('cancel closes the modal without calling the API', async () => {
    const r = await render(baseMember);
    await openModal(r);
    await act(async () => { pressText(r, 'cancel', true)!.props.onPress(); });
    expect(pressText(r, 'Yes, revoke')).toBeNull();
    expect(mockRevoke).not.toHaveBeenCalled();
  });

  it('revokes, toasts and navigates back on success', async () => {
    mockRevoke.mockResolvedValue(true);
    const r = await render(baseMember);
    await openModal(r);
    await confirm(r);
    expect(mockRevoke).toHaveBeenCalledWith(42);
    expect(mockRevoke).toHaveBeenCalledTimes(1);
    expect((Toast.show as jest.Mock).mock.calls[0][0]).toMatchObject({ type: 'success' });
    expect(mockNav.goBack).toHaveBeenCalledTimes(1);
    expect(pressText(r, 'Yes, revoke')).toBeNull();
  });

  it('closes the modal and shows the server error when the API rejects', async () => {
    mockRevoke.mockRejectedValue({ message: 'Not allowed' });
    const r = await render(baseMember);
    await openModal(r);
    await confirm(r);
    expect(mockNav.goBack).not.toHaveBeenCalled();
    expect(pressText(r, 'Yes, revoke')).toBeNull();
    expect(textsOf(r)).toContain('Not allowed');
    expect(r.root.findAllByType(ActivityIndicator)).toHaveLength(0);
  });

  it('falls back to a generic error for an empty error', async () => {
    mockRevoke.mockRejectedValue({});
    const r = await render(baseMember);
    await openModal(r);
    await confirm(r);
    expect(textsOf(r)).toContain('Could not revoke access.');
    expect(mockNav.goBack).not.toHaveBeenCalled();
  });

  it('treats a falsy (non 200/201) response as failure', async () => {
    mockRevoke.mockResolvedValue(false);
    const r = await render(baseMember);
    await openModal(r);
    await confirm(r);
    expect(textsOf(r)).toContain('Could not revoke access.');
    expect(mockNav.goBack).not.toHaveBeenCalled();
    expect(Toast.show as jest.Mock).not.toHaveBeenCalled();
  });

  it('blocks double confirm and cancel while a revoke is in flight', async () => {
    let resolve!: (v: boolean) => void;
    mockRevoke.mockReturnValue(new Promise<boolean>(res => { resolve = res; }));
    const r = await render(baseMember);
    await openModal(r);
    await act(async () => { pressText(r, 'Yes, revoke')!.props.onPress(); });
    expect(r.root.findAllByType(ActivityIndicator).length).toBeGreaterThan(0);
    expect(pressText(r, 'Yes, revoke')!.props.disabled).toBe(true);
    expect(pressText(r, 'cancel', true)!.props.disabled).toBe(true);
    await act(async () => { pressText(r, 'Yes, revoke')!.props.onPress(); });
    await act(async () => { pressText(r, 'cancel', true)!.props.onPress(); });
    await act(async () => { resolve(true); });
    expect(mockRevoke).toHaveBeenCalledTimes(1);
    expect(mockNav.goBack).toHaveBeenCalledTimes(1);
  });

  it('remove uses the custom modal (no native alert), deletes and goes back', async () => {
    mockDelete.mockResolvedValue(true);
    const r = await render(baseMember);
    await act(async () => { pressText(r, 'remove_family_member')!.props.onPress(); });
    expect(alertSpy).not.toHaveBeenCalled();
    expect(mockDelete).not.toHaveBeenCalled();
    expect(textsOf(r)).toContain('remove_from_family');
    await act(async () => { await pressText(r, 'remove')!.props.onPress(); });
    expect(mockDelete).toHaveBeenCalledWith(9);
    expect(mockNav.goBack).toHaveBeenCalledTimes(1);
  });

  it('remove failure closes the modal, toasts an error and stays', async () => {
    mockDelete.mockRejectedValue(new Error('x'));
    const r = await render(baseMember);
    await act(async () => { pressText(r, 'remove_family_member')!.props.onPress(); });
    await act(async () => { await pressText(r, 'remove')!.props.onPress(); });
    expect(mockNav.goBack).not.toHaveBeenCalled();
    expect((Toast.show as jest.Mock).mock.calls[0][0]).toMatchObject({ type: 'error' });
    expect(pressText(r, 'remove')).toBeNull();
  });

  it('remove of a temporary member uses the temporary delete', async () => {
    mockDeleteTemp.mockResolvedValue(true);
    const r = await render({ ...baseMember, temporary: true });
    await act(async () => { pressText(r, 'remove_family_member')!.props.onPress(); });
    await act(async () => { await pressText(r, 'remove')!.props.onPress(); });
    expect(mockDeleteTemp).toHaveBeenCalledWith(9);
    expect(mockDelete).not.toHaveBeenCalled();
  });

  it('graduate uses the custom modal and sends the invite on confirm', async () => {
    mockGraduate.mockResolvedValue(true);
    const r = await render(baseMember);
    await act(async () => { pressText(r, 'send_graduation_invite')!.props.onPress(); });
    expect(alertSpy).not.toHaveBeenCalled();
    expect(mockGraduate).not.toHaveBeenCalled();
    await act(async () => { await pressText(r, 'Send Invite')!.props.onPress(); });
    expect(mockGraduate).toHaveBeenCalledWith(42, 'bellan8373@email.com');
    expect(mockNav.goBack).toHaveBeenCalledTimes(1);
  });

  it('graduate failure shows the error and stays', async () => {
    mockGraduate.mockRejectedValue({ message: 'Email taken' });
    const r = await render(baseMember);
    await act(async () => { pressText(r, 'send_graduation_invite')!.props.onPress(); });
    await act(async () => { await pressText(r, 'Send Invite')!.props.onPress(); });
    expect(mockNav.goBack).not.toHaveBeenCalled();
    expect(pressText(r, 'Send Invite')).toBeNull();
  });

  describe('Save Changes', () => {
    const adultMember = { ...baseMember, memberType: 1, birthDate: '1990-01-01' };

    it('with no changes it stays on the screen and shows an info toast', async () => {
      const r = await render(adultMember);
      await act(async () => { await pressText(r, 'save_changes')!.props.onPress(); });
      expect(mockNav.goBack).not.toHaveBeenCalled();
      expect((Toast.show as jest.Mock).mock.calls[0][0]).toMatchObject({ type: 'info' });
      expect(mockUpdateRole).not.toHaveBeenCalled();
    });

    const inconsistent = { ...baseMember, memberType: 3, birthDate: '1990-01-01' };
    const pickAdult = async (r: ReactTestRenderer.ReactTestRenderer) => {
      const dd = mockDropdowns.filter(d => d.label === 'family_role').pop();
      await act(async () => { dd.onValueChange({ value: 'Adult', label: 'Adult' }); });
    };

    it('a role change saves, shows a success toast, stays open and is not re-saved', async () => {
      mockUpdateRole.mockResolvedValue(true);
      const r = await render(inconsistent);
      await pickAdult(r);
      await act(async () => { await pressText(r, 'save_changes')!.props.onPress(); });
      expect(mockUpdateRole).toHaveBeenCalledWith(9, 1);
      expect((Toast.show as jest.Mock).mock.calls[0][0]).toMatchObject({ type: 'success' });
      expect(mockNav.goBack).not.toHaveBeenCalled();
      (Toast.show as jest.Mock).mockClear();
      await act(async () => { await pressText(r, 'save_changes')!.props.onPress(); });
      expect(mockUpdateRole).toHaveBeenCalledTimes(1);
      expect((Toast.show as jest.Mock).mock.calls[0][0]).toMatchObject({ type: 'info' });
      expect(mockNav.goBack).not.toHaveBeenCalled();
    });

    it('a failed save shows the error toast, stays open and can be retried', async () => {
      mockUpdateRole.mockRejectedValueOnce({ message: 'Server said no' }).mockResolvedValueOnce(true);
      const r = await render(inconsistent);
      await pickAdult(r);
      await act(async () => { await pressText(r, 'save_changes')!.props.onPress(); });
      expect((Toast.show as jest.Mock).mock.calls[0][0]).toMatchObject({ type: 'error', text2: 'Server said no' });
      expect(mockNav.goBack).not.toHaveBeenCalled();
      (Toast.show as jest.Mock).mockClear();
      await act(async () => { await pressText(r, 'save_changes')!.props.onPress(); });
      expect(mockUpdateRole).toHaveBeenCalledTimes(2);
      expect((Toast.show as jest.Mock).mock.calls[0][0]).toMatchObject({ type: 'success' });
      expect(mockNav.goBack).not.toHaveBeenCalled();
    });
  });
});
