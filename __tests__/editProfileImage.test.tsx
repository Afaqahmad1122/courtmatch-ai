import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';

jest.mock('react-native-css-interop', () => ({
  createInteropElement: require('react').createElement,
}));
jest.mock('react-native-css-interop/jsx-runtime', () => require('react/jsx-runtime'));
jest.mock('react-native-css-interop/jsx-dev-runtime', () => require('react/jsx-dev-runtime'));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k: string) => k, i18n: { language: 'en' } }),
}));

const mockNav = { navigate: jest.fn(), goBack: jest.fn() };
jest.mock('@react-navigation/native', () => ({
  DefaultTheme: { colors: {} },
  useNavigation: () => mockNav,
}));

let mockState: any;
jest.mock('../src/redux/hooks', () => ({
  useAppSelector: (fn: (s: any) => any) => fn(mockState),
  useAppDispatch: () => jest.fn(),
}));

const mockSetUserInfo = jest.fn();
jest.mock('../src/redux/actions/userActions', () => ({
  __esModule: true,
  setUserInfo: (...a: any[]) => mockSetUserInfo(...a),
}));

const mockDeleteImageProfile = jest.fn();
const mockUpdateProfile = jest.fn();
jest.mock('../src/services/V1/actions', () => {
  const resolved = () => jest.fn().mockResolvedValue(undefined);
  return new Proxy(
    {
      __esModule: true,
      deleteImageProfile: (...a: any[]) => mockDeleteImageProfile(...a),
      updateProfile: (...a: any[]) => mockUpdateProfile(...a),
    } as any,
    { get: (t, k) => (k in t ? t[k] : resolved()) },
  );
});

const mockPicker = { openPicker: jest.fn(), openCamera: jest.fn() };
jest.mock('react-native-image-crop-picker', () => ({
  __esModule: true,
  default: {
    openPicker: (...a: any[]) => mockPicker.openPicker(...a),
    openCamera: (...a: any[]) => mockPicker.openCamera(...a),
  },
}));

const mockToast = { show: jest.fn() };
jest.mock('react-native-toast-message', () => ({ __esModule: true, default: { show: (...a: any[]) => mockToast.show(...a) } }));

const mockClearMemory = jest.fn();
const mockClearDisk = jest.fn();
jest.mock('@d11/react-native-fast-image', () => {
  const { View } = require('react-native');
  const FastImage: any = (p: any) => <View testID="fastimage" {...p} />;
  FastImage.clearMemoryCache = (...a: any[]) => mockClearMemory(...a);
  FastImage.clearDiskCache = (...a: any[]) => mockClearDisk(...a);
  return { __esModule: true, default: FastImage };
});

jest.mock('@stripe/stripe-react-native', () => ({
  useStripe: () => ({ initPaymentSheet: jest.fn(), presentPaymentSheet: jest.fn(), retrieveSetupIntent: jest.fn() }),
}));
jest.mock('react-native-modal', () => () => null);
jest.mock('../src/assets/icons', () => {
  const { View } = require('react-native');
  const Icon = () => <View />;
  return new Proxy({ __esModule: true }, { get: (t: any, k) => (k in t ? t[k] : Icon) });
});
jest.mock('../src/assets/icons/svg/Plus', () => () => null);
jest.mock('../src/components/MyHeader', () => {
  const { Pressable } = require('react-native');
  return ({ onPressRight }: any) => <Pressable testID="save" onPress={onPressRight} />;
});
jest.mock('../src/components/ImageModal', () => {
  const { View, Pressable } = require('react-native');
  return ({ galleryHandler, cameraHandler }: any) => (
    <View>
      <Pressable testID="gallery" onPress={galleryHandler} />
      <Pressable testID="camera" onPress={cameraHandler} />
    </View>
  );
});
jest.mock('../src/components/TextInput', () => () => null);
jest.mock('../src/components/DropdownComponent', () => () => null);
jest.mock('../src/components/DeleteAccountModal', () => () => null);
jest.mock('../src/components/loading/LoadingOverlay', () => () => null);
jest.mock('../src/components/Spinner', () => () => null);

import EditProfile from '../src/screens/profile/EditProfile';
import { Text } from 'react-native';

const OLD_URL = 'https://api.example.com/attachment/file/user_1_profile.png';

const buildState = (profileImage: string | null = OLD_URL) => ({
  userReducer: {
    userInfo: {
      userId: 1,
      firstName: 'Mo',
      lastName: 'Ali',
      email: 'mo@example.com',
      phone: '123',
      profileImage,
      address: { city: 'X', zipCodePostalCode: '1', stateProvinceCode: 'S', line1: 'L' },
      gender: { code: 'M', description: 'Male' },
      sports: [],
    },
    userClubs: [{ facilityId: 7, roleId: 2 }],
  },
  clubReducer: { clubInfo: { id: 7 }, sportsLevel: [] },
});

const mount = async (profileImage: string | null = OLD_URL) => {
  mockState = buildState(profileImage);
  let r!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    r = ReactTestRenderer.create(<EditProfile />);
  });
  return r;
};

const previewUri = (r: ReactTestRenderer.ReactTestRenderer) =>
  r.root.findAllByProps({ testID: 'fastimage' }).map(n => n.props.source?.uri)[0];

const tap = (r: ReactTestRenderer.ReactTestRenderer, testID: string) =>
  act(async () => {
    await r.root.findByProps({ testID }).props.onPress();
  });

const pick = async (r: ReactTestRenderer.ReactTestRenderer, path: string) => {
  mockPicker.openPicker.mockResolvedValueOnce({ path, mime: 'image/jpeg' });
  await tap(r, 'gallery');
};

const tapRemove = (r: ReactTestRenderer.ReactTestRenderer) => {
  const label = r.root.findAll(n => n.type === Text && n.props.children === 'remove')[0];
  let node: any = label;
  while (node && typeof node.props.onPress !== 'function') node = node.parent;
  return act(async () => {
    await node.props.onPress();
  });
};

const flush = () => act(async () => { await Promise.resolve(); });

beforeEach(() => {
  jest.clearAllMocks();
  mockClearMemory.mockResolvedValue(undefined);
  mockClearDisk.mockResolvedValue(undefined);
  mockUpdateProfile.mockImplementation(async () => ({ ...buildState().userReducer.userInfo, profileImage: OLD_URL }));
  mockDeleteImageProfile.mockResolvedValue({ status: 200 });
});

describe('EditProfile image update', () => {
  it('uploads the picked image, clears the image caches before updating redux, and closes', async () => {
    const r = await mount();
    await pick(r, 'file:///new1.jpg');
    expect(previewUri(r)).toBe('file:///new1.jpg');

    await tap(r, 'save');

    expect(mockUpdateProfile).toHaveBeenCalledTimes(1);
    expect(mockUpdateProfile.mock.calls[0][0].file).toMatchObject({ path: 'file:///new1.jpg', mime: 'image/jpeg' });
    expect(mockClearMemory).toHaveBeenCalledTimes(1);
    expect(mockClearDisk).toHaveBeenCalledTimes(1);
    const clearOrder = Math.max(mockClearMemory.mock.invocationCallOrder[0], mockClearDisk.mock.invocationCallOrder[0]);
    expect(clearOrder).toBeLessThan(mockSetUserInfo.mock.invocationCallOrder[0]);
    expect(mockSetUserInfo).toHaveBeenCalledTimes(1);
    expect(mockToast.show).toHaveBeenCalledWith(expect.objectContaining({ type: 'success' }));
    expect(mockNav.goBack).toHaveBeenCalledTimes(1);
  });

  it('works again for a second update, clearing caches each time with the new file', async () => {
    const first = await mount();
    await pick(first, 'file:///new1.jpg');
    await tap(first, 'save');

    const second = await mount();
    await pick(second, 'file:///new2.jpg');
    expect(previewUri(second)).toBe('file:///new2.jpg');
    await tap(second, 'save');

    expect(mockUpdateProfile).toHaveBeenCalledTimes(2);
    expect(mockUpdateProfile.mock.calls[1][0].file.path).toBe('file:///new2.jpg');
    expect(mockClearMemory).toHaveBeenCalledTimes(2);
    expect(mockClearDisk).toHaveBeenCalledTimes(2);
    expect(mockSetUserInfo).toHaveBeenCalledTimes(2);
  });

  it('re-picking within one session uploads only the last image', async () => {
    const r = await mount();
    await pick(r, 'file:///a.jpg');
    await pick(r, 'file:///b.jpg');
    await tap(r, 'save');
    expect(mockUpdateProfile).toHaveBeenCalledTimes(1);
    expect(mockUpdateProfile.mock.calls[0][0].file.path).toBe('file:///b.jpg');
    expect(mockClearDisk).toHaveBeenCalledTimes(1);
  });

  it('camera capture is uploaded the same way', async () => {
    const r = await mount();
    mockPicker.openCamera.mockResolvedValueOnce({ path: 'file:///cam.jpg', mime: 'image/png' });
    await tap(r, 'camera');
    await tap(r, 'save');
    expect(mockUpdateProfile.mock.calls[0][0].file).toMatchObject({ path: 'file:///cam.jpg', mime: 'image/png' });
    expect(mockClearDisk).toHaveBeenCalledTimes(1);
  });

  it('does not touch caches when saving without a new image', async () => {
    const r = await mount();
    await tap(r, 'save');
    expect(mockUpdateProfile).toHaveBeenCalledTimes(1);
    expect(mockUpdateProfile.mock.calls[0][0].file.mime).toBeUndefined();
    expect(mockClearMemory).not.toHaveBeenCalled();
    expect(mockClearDisk).not.toHaveBeenCalled();
    expect(mockSetUserInfo).toHaveBeenCalledTimes(1);
  });

  it('keeps the current image when the picker is cancelled', async () => {
    const r = await mount();
    mockPicker.openPicker.mockRejectedValueOnce(new Error('User cancelled'));
    await tap(r, 'gallery');
    expect(previewUri(r)).toBe(OLD_URL);
    await tap(r, 'save');
    expect(mockClearDisk).not.toHaveBeenCalled();
  });

  it('does not clear caches or update redux when the server rejects the update', async () => {
    mockUpdateProfile.mockResolvedValueOnce(undefined);
    const r = await mount();
    await pick(r, 'file:///new1.jpg');
    await tap(r, 'save');
    expect(mockClearMemory).not.toHaveBeenCalled();
    expect(mockClearDisk).not.toHaveBeenCalled();
    expect(mockSetUserInfo).not.toHaveBeenCalled();
    expect(mockNav.goBack).not.toHaveBeenCalled();
  });

  it('still saves when clearing the cache fails', async () => {
    mockClearDisk.mockRejectedValueOnce(new Error('disk'));
    const r = await mount();
    await pick(r, 'file:///new1.jpg');
    await tap(r, 'save');
    expect(mockSetUserInfo).toHaveBeenCalledTimes(1);
    expect(mockNav.goBack).toHaveBeenCalledTimes(1);
  });
});

describe('EditProfile image delete', () => {
  it('removes the image on the server, nulls it in redux and clears the preview', async () => {
    const r = await mount();
    expect(previewUri(r)).toBe(OLD_URL);
    await tapRemove(r);
    expect(mockDeleteImageProfile).toHaveBeenCalledTimes(1);
    expect(mockSetUserInfo).toHaveBeenCalledWith(expect.objectContaining({ userId: 1, profileImage: null }));
    expect(mockToast.show).toHaveBeenCalledWith(expect.objectContaining({ type: 'success' }));
    expect(previewUri(r)).toBeUndefined();
  });

  it('does not upload or clear caches when saving after a delete', async () => {
    const r = await mount();
    await tapRemove(r);
    await tap(r, 'save');
    expect(mockUpdateProfile.mock.calls[0][0].file).toEqual({});
    expect(mockClearDisk).not.toHaveBeenCalled();
  });

  it('can upload a new image after deleting and then reflects it', async () => {
    const r = await mount();
    await tapRemove(r);
    await pick(r, 'file:///after-delete.jpg');
    expect(previewUri(r)).toBe('file:///after-delete.jpg');
    await tap(r, 'save');
    expect(mockUpdateProfile.mock.calls[0][0].file.path).toBe('file:///after-delete.jpg');
    expect(mockClearMemory).toHaveBeenCalledTimes(1);
    expect(mockClearDisk).toHaveBeenCalledTimes(1);
  });

  it('can delete again after a fresh upload (upload, delete, upload, delete)', async () => {
    const r = await mount();
    await pick(r, 'file:///one.jpg');
    await tapRemove(r);
    expect(previewUri(r)).toBeUndefined();
    await pick(r, 'file:///two.jpg');
    expect(previewUri(r)).toBe('file:///two.jpg');
    await tapRemove(r);
    expect(previewUri(r)).toBeUndefined();
    expect(mockDeleteImageProfile).toHaveBeenCalledTimes(2);
    expect(mockSetUserInfo).toHaveBeenCalledTimes(2);
  });

  it('works for a user who has no image yet', async () => {
    const r = await mount(null);
    expect(previewUri(r)).toBeUndefined();
    await pick(r, 'file:///first.jpg');
    await tap(r, 'save');
    expect(mockUpdateProfile.mock.calls[0][0].file.path).toBe('file:///first.jpg');
    expect(mockClearDisk).toHaveBeenCalledTimes(1);
  });

  it('keeps showing the image and leaves redux alone when the server delete fails', async () => {
    mockDeleteImageProfile.mockResolvedValueOnce(undefined);
    const r = await mount();
    await tapRemove(r);
    await flush();
    expect(mockSetUserInfo).not.toHaveBeenCalled();
    expect(previewUri(r)).toBe(OLD_URL);
  });

  it('keeps showing the image when the delete request throws', async () => {
    mockDeleteImageProfile.mockRejectedValueOnce(new Error('network'));
    const r = await mount();
    await tapRemove(r);
    await flush();
    expect(mockSetUserInfo).not.toHaveBeenCalled();
    expect(previewUri(r)).toBe(OLD_URL);
  });
});
