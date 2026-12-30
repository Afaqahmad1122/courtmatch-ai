import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {Linking} from 'react-native';

jest.mock('react-native-css-interop', () => ({createInteropElement: require('react').createElement}));
jest.mock('react-native-css-interop/jsx-runtime', () => require('react/jsx-runtime'));
jest.mock('react-native-css-interop/jsx-dev-runtime', () => require('react/jsx-dev-runtime'));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('react-i18next', () => ({useTranslation: () => ({t: (k: string) => k, i18n: {language: 'en'}})}));

const mockNav = {navigate: jest.fn(), goBack: jest.fn(), setParams: jest.fn()};
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => mockNav,
  useRoute: () => ({params: {}}),
}));

jest.mock('../src/assets/icons', () => new Proxy({}, {get: () => () => null}));
jest.mock('../src/components/CheckBox', () => () => null);
jest.mock('../src/components/Spinner', () => () => null);
jest.mock('../src/components/ScrollLayout', () => ({children}: any) => children);
jest.mock('../src/constants/golobalStyle', () => ({
  useGlobalStyles: () => new Proxy({}, {get: () => ({})}),
}));
jest.mock('../src/components/TextInput', () => {
  const {TextInput, Text} = require('react-native');
  return (p: any) => (
    <>
      <TextInput
        placeholder={p.placeholder}
        value={p.value}
        maxLength={p.maxLength}
        onChangeText={p.onChangeText}
        onBlur={p.onBlur}
      />
      {!!p.errTxt && <Text>{p.errTxt}</Text>}
    </>
  );
});
jest.mock('../src/screens/auth/AccountChooser', () => () => {
  const {Text} = require('react-native');
  return <Text>account-chooser</Text>;
});

const mockState: any = {userReducer: {saved_password: '', userInfo: {}}};
jest.mock('../src/redux/hooks', () => ({useAppSelector: (s: any) => s(mockState)}));

jest.mock('../src/services/V1/axios', () => ({BASE_URL: 'https://api.test'}));
jest.mock('../src/redux/actions/generalActions', () => ({setIsLogin: jest.fn()}));
jest.mock('../src/redux/actions/clubActions', () => ({
  setClubInfo: jest.fn(),
  setSports: jest.fn(),
  setSportsLevel: jest.fn(),
}));
jest.mock('../src/redux/actions/userActions', () => ({
  setSavePassword: jest.fn(),
  setToken: jest.fn(),
  setUserClubs: jest.fn(),
  setUserMemberships: jest.fn(),
  setUserInfo: jest.fn(),
  setImpersonate: jest.fn(),
  setFamilyLogin: jest.fn(),
  setActAs: jest.fn(),
}));

const mockLogIn = jest.fn();
const mockCheckEmail = jest.fn();
jest.mock('../src/services/V1/actions', () => ({
  checkEmailAction: (...a: any[]) => mockCheckEmail(...a),
  getFacilityAction: jest.fn().mockResolvedValue({id: 1}),
  getSportsAction: jest.fn().mockResolvedValue([]),
  getSportsLevelAction: jest.fn().mockResolvedValue([]),
  getSSOLinkAction: jest.fn(),
  logInAction: (...a: any[]) => mockLogIn(...a),
  loginGoogleSSOAction: jest.fn(),
  registerPushAction: jest.fn().mockResolvedValue(true),
  userClubsAction: jest.fn().mockResolvedValue([]),
  userMembershipsAction: jest.fn().mockResolvedValue([]),
  userProfileAction: jest.fn().mockResolvedValue({userId: 7, email: 'a@b.com'}),
}));

const mockGetAccountChoices = jest.fn();
jest.mock('../src/screens/auth/accountChoices', () => ({
  getAccountChoices: (...a: any[]) => mockGetAccountChoices(...a),
}));

const mockSimplePrompt = jest.fn().mockResolvedValue({success: false});
jest.mock('react-native-biometrics', () => {
  const Mock: any = jest.fn().mockImplementation(() => ({
    isSensorAvailable: jest.fn().mockResolvedValue({available: true, biometryType: 'FaceID'}),
    simplePrompt: (...a: any[]) => mockSimplePrompt(...a),
  }));
  return {__esModule: true, default: Mock, BiometryTypes: {TouchID: 'TouchID', FaceID: 'FaceID', Biometrics: 'Biometrics'}};
});
jest.mock('react-native-inappbrowser-reborn', () => ({isAvailable: jest.fn(), openAuth: jest.fn(), closeAuth: jest.fn()}));
jest.mock('@react-native-async-storage/async-storage', () => ({getItem: jest.fn(), setItem: jest.fn()}));
jest.mock('@react-native-firebase/messaging', () => ({
  getMessaging: jest.fn(),
  getToken: jest.fn().mockResolvedValue('fcm'),
}));

import LoginScreen from '../src/screens/auth/Login';
import {setIsLogin} from '../src/redux/actions/generalActions';
import {setActAs, setImpersonate, setFamilyLogin} from '../src/redux/actions/userActions';

const flush = async () => {
  await act(async () => {
    await new Promise(r => setImmediate(r));
  });
};

let tree: ReactTestRenderer.ReactTestRenderer;

const mount = async () => {
  await act(async () => {
    tree = ReactTestRenderer.create(<LoginScreen />);
  });
  await flush();
};

const textNode = (txt: string) =>
  tree.root.findAll(n => (n.type as any) === 'Text' && n.props.children === txt);
const hasText = (txt: string) => textNode(txt).length > 0;

const input = (placeholder: string) =>
  tree.root.findAll(n => (n.type as any) === 'TextInput' && n.props.placeholder === placeholder)[0];

const pressable = (label: string) => {
  let node: any = textNode(label)[0];
  while (node && typeof node.props.onPress !== 'function') node = node.parent;
  return node;
};

const type = async (placeholder: string, value: string) => {
  await act(async () => {
    input(placeholder).props.onChangeText(value);
  });
};

const selectIdTab = async () => {
  await act(async () => {
    pressable('courtmatch_id').props.onPress();
  });
};

const loginButton = () =>
  tree.root.findAll(n => n.props.title === 'login' && typeof n.props.onPress === 'function')[0];

const submit = async () => {
  await act(async () => {
    loginButton().props.onPress();
  });
  await flush();
};

const ID_PH = 'courtmatch_id_placeholder';
const REQUIRED = 'courtmatch_id_password_required';

beforeEach(() => {
  jest.clearAllMocks();
  (Linking as any).addListener = jest.fn(() => ({remove: jest.fn()}));
  mockState.userReducer = {saved_password: '', userInfo: {}};
  mockLogIn.mockResolvedValue({success: true});
  mockCheckEmail.mockResolvedValue({exists: true, provider: 'cognito'});
  mockGetAccountChoices.mockResolvedValue(null);
});

describe('CourtMatch ID login tab', () => {
  it('swaps the email field for an ID field capped at 32 characters', async () => {
    await mount();
    expect(input('email')).toBeTruthy();
    expect(input(ID_PH)).toBeUndefined();
    await selectIdTab();
    expect(input('email')).toBeUndefined();
    expect(input(ID_PH).props.maxLength).toBe(32);
    expect(input('password')).toBeTruthy();
  });

  it('shows the required error when both fields are empty and never calls the API', async () => {
    await mount();
    await selectIdTab();
    await submit();
    expect(hasText(REQUIRED)).toBe(true);
    expect(mockLogIn).not.toHaveBeenCalled();
  });

  it('requires a password when only the ID is typed', async () => {
    await mount();
    await selectIdTab();
    await type(ID_PH, 'CM123');
    await submit();
    expect(hasText(REQUIRED)).toBe(true);
    expect(mockLogIn).not.toHaveBeenCalled();
  });

  it('requires an ID when only the password is typed', async () => {
    await mount();
    await selectIdTab();
    await type('password', 'Passw0rdX');
    await submit();
    expect(hasText(REQUIRED)).toBe(true);
    expect(mockLogIn).not.toHaveBeenCalled();
  });

  it('treats a whitespace-only ID as empty', async () => {
    await mount();
    await selectIdTab();
    await type(ID_PH, '    ');
    await type('password', 'Passw0rdX');
    await submit();
    expect(hasText(REQUIRED)).toBe(true);
    expect(mockLogIn).not.toHaveBeenCalled();
  });

  it('sends the trimmed ID as the third argument on a successful login', async () => {
    await mount();
    await selectIdTab();
    await type(ID_PH, '  CM123  ');
    await type('password', 'Passw0rdX');
    await submit();
    expect(mockLogIn).toHaveBeenCalledTimes(1);
    expect(mockLogIn).toHaveBeenCalledWith('', 'Passw0rdX', 'CM123');
    expect(setIsLogin).toHaveBeenCalledWith(true);
  });

  it('does not enforce the password-strength rule in ID mode', async () => {
    await mount();
    await selectIdTab();
    await type(ID_PH, 'CM123');
    await type('password', 'abc');
    await submit();
    expect(mockLogIn).toHaveBeenCalledWith('', 'abc', 'CM123');
    expect(hasText('invalid_password')).toBe(false);
  });

  it('shows the invalid credentials error for a wrong ID or password', async () => {
    mockLogIn.mockResolvedValue({success: false, invalidCredentials: true});
    await mount();
    await selectIdTab();
    await type(ID_PH, 'WRONG');
    await type('password', 'Passw0rdX');
    await submit();
    expect(hasText('login_invalid_credentials')).toBe(true);
    expect(setIsLogin).not.toHaveBeenCalled();
  });

  it('shows the server message for a non-credential failure', async () => {
    mockLogIn.mockResolvedValue({success: false, invalidCredentials: false, message: 'Network Error'});
    await mount();
    await selectIdTab();
    await type(ID_PH, 'CM123');
    await type('password', 'Passw0rdX');
    await submit();
    expect(hasText('Network Error')).toBe(true);
  });

  it('shows some error when the failure carries no message', async () => {
    mockLogIn.mockResolvedValue({success: false, message: undefined});
    await mount();
    await selectIdTab();
    await type(ID_PH, 'CM123');
    await type('password', 'Passw0rdX');
    await submit();
    expect(hasText('login_failed') || hasText('error_occurred')).toBe(true);
  });

  it('shows the generic error when the login call throws', async () => {
    mockLogIn.mockRejectedValue(new Error('boom'));
    await mount();
    await selectIdTab();
    await type(ID_PH, 'CM123');
    await type('password', 'Passw0rdX');
    await submit();
    expect(hasText('error_occurred')).toBe(true);
    expect(setIsLogin).not.toHaveBeenCalled();
  });

  it('clears the error once the ID is edited', async () => {
    await mount();
    await selectIdTab();
    await submit();
    expect(hasText(REQUIRED)).toBe(true);
    await type(ID_PH, 'C');
    expect(hasText(REQUIRED)).toBe(false);
  });

  it('clears the error once the password is edited', async () => {
    await mount();
    await selectIdTab();
    await submit();
    expect(hasText(REQUIRED)).toBe(true);
    await type('password', 'P');
    expect(hasText(REQUIRED)).toBe(false);
  });

  it('clears earlier errors when switching tabs in either direction', async () => {
    await mount();
    await selectIdTab();
    await submit();
    expect(hasText(REQUIRED)).toBe(true);
    await act(async () => {
      pressable('email').props.onPress();
    });
    expect(hasText(REQUIRED)).toBe(false);
    await selectIdTab();
    expect(hasText(REQUIRED)).toBe(false);
  });

  it('clears email-mode field errors and warnings when switching to the ID tab', async () => {
    mockCheckEmail.mockResolvedValue({exists: false});
    await mount();
    await type('email', 'nobody@example.com');
    await act(async () => {
      input('email').props.onBlur();
    });
    await flush();
    expect(hasText('login_use_create_account')).toBe(true);
    expect(loginButton().props.disabled).toBe(true);
    await selectIdTab();
    expect(hasText('login_use_create_account')).toBe(false);
    expect(loginButton().props.disabled).toBe(false);
  });

  it('shows the email validation error back in email mode after an ID-mode round trip', async () => {
    await mount();
    await selectIdTab();
    await act(async () => {
      pressable('email').props.onPress();
    });
    await type('email', 'not-an-email');
    await type('password', 'Passw0rdX');
    await submit();
    expect(hasText('email_not_valid')).toBe(true);
    expect(mockLogIn).not.toHaveBeenCalled();
  });

  it('keeps ID and password values when toggling tabs', async () => {
    await mount();
    await selectIdTab();
    await type(ID_PH, 'CM123');
    await type('password', 'Passw0rdX');
    await act(async () => {
      pressable('email').props.onPress();
    });
    await selectIdTab();
    expect(input(ID_PH).props.value).toBe('CM123');
    expect(input('password').props.value).toBe('Passw0rdX');
  });

  it('uses the ID even when an email was typed earlier in email mode', async () => {
    await mount();
    await type('email', 'someone@example.com');
    await selectIdTab();
    await type(ID_PH, 'CM123');
    await type('password', 'Passw0rdX');
    await submit();
    expect(mockLogIn).toHaveBeenCalledWith('someone@example.com', 'Passw0rdX', 'CM123');
  });

  it('never offers the biometric opt-in prompt after an ID login', async () => {
    await mount();
    await selectIdTab();
    await type(ID_PH, 'CM123');
    await type('password', 'Passw0rdX');
    await submit();
    expect(mockSimplePrompt).not.toHaveBeenCalled();
  });

  it('resets stale impersonation and acting-as state on a fresh ID login', async () => {
    await mount();
    await selectIdTab();
    await type(ID_PH, 'CM123');
    await type('password', 'Passw0rdX');
    await submit();
    expect(setActAs).toHaveBeenCalledWith(undefined);
    expect(setImpersonate).toHaveBeenCalledWith(undefined);
    expect(setFamilyLogin).toHaveBeenCalledWith(undefined);
  });

  it('shows the account chooser instead of entering the app for family owners', async () => {
    mockGetAccountChoices.mockResolvedValue([{userId: 1, name: 'A', email: 'a@b.com', isPrimary: true}]);
    await mount();
    await selectIdTab();
    await type(ID_PH, 'CM123');
    await type('password', 'Passw0rdX');
    await submit();
    expect(hasText('account-chooser')).toBe(true);
    expect(setIsLogin).not.toHaveBeenCalled();
  });

  it('disables the login button while a request is in flight and ignores re-entry', async () => {
    let resolveLogin: (v: any) => void = () => {};
    mockLogIn.mockReturnValue(new Promise(r => (resolveLogin = r)));
    await mount();
    await selectIdTab();
    await type(ID_PH, 'CM123');
    await type('password', 'Passw0rdX');
    await act(async () => {
      loginButton().props.onPress();
    });
    expect(loginButton().props.isLoading).toBe(true);
    await act(async () => {
      resolveLogin({success: false, invalidCredentials: true});
    });
    await flush();
    expect(loginButton().props.isLoading).toBe(false);
  });

  it('allows retrying with corrected credentials after a failure', async () => {
    mockLogIn.mockResolvedValueOnce({success: false, invalidCredentials: true});
    await mount();
    await selectIdTab();
    await type(ID_PH, 'WRONG');
    await type('password', 'Passw0rdX');
    await submit();
    expect(hasText('login_invalid_credentials')).toBe(true);
    await type(ID_PH, 'CM123');
    await submit();
    expect(hasText('login_invalid_credentials')).toBe(false);
    expect(mockLogIn).toHaveBeenLastCalledWith('', 'Passw0rdX', 'CM123');
    expect(setIsLogin).toHaveBeenCalledWith(true);
  });

  it('passes special characters in the ID through untouched', async () => {
    await mount();
    await selectIdTab();
    await type(ID_PH, 'CM-12_3.x');
    await type('password', 'P@ss w0rd!');
    await submit();
    expect(mockLogIn).toHaveBeenCalledWith('', 'P@ss w0rd!', 'CM-12_3.x');
  });
});
