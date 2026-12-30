import React from 'react';
import {PanResponder} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';

const mockToastShow = jest.fn();
const mockGetWaiver = jest.fn();
const mockSign = jest.fn();
const mockQrStatus = jest.fn();

jest.mock('react-native-toast-message', () => ({
  __esModule: true,
  default: {show: (...args: any[]) => mockToastShow(...args)},
}));
jest.mock('react-native-css-interop', () => ({
  createInteropElement: require('react').createElement,
}));
jest.mock('react-native-css-interop/jsx-runtime', () => require('react/jsx-runtime'));
jest.mock('react-native-css-interop/jsx-dev-runtime', () => require('react/jsx-dev-runtime'));
jest.mock('@react-navigation/native', () => ({DefaultTheme: {colors: {}}}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({children}: any) => children,
}));
jest.mock('react-native-gesture-handler', () => ({
  ScrollView: ({children}: any) => children,
}));
jest.mock('react-native-svg', () => ({
  __esModule: true,
  default: ({children}: any) => children,
  Path: () => null,
}));
jest.mock('../src/assets/icons', () => ({
  BackSvg: () => null,
  ToastWarningSvg: () => null,
}));
jest.mock('../src/assets/images/Doc.svg', () => () => null);
jest.mock('../src/components/HtmlText', () => ({__esModule: true, default: () => null}));
jest.mock('../src/components/Button', () => ({
  __esModule: true,
  default: (props: any) => require('react').createElement('MockButton', props),
}));
jest.mock('../src/components/CheckBox', () => ({
  __esModule: true,
  default: (props: any) => require('react').createElement('MockCheckbox', props),
}));
jest.mock('../src/redux/hooks', () => ({
  useAppSelector: (sel: any) => sel({clubReducer: {clubInfo: {id: 1, name: 'Club'}}}),
}));
jest.mock('../src/services/V1/actions', () => ({
  getWaiverCheckinAction: (...args: any[]) => mockGetWaiver(...args),
  signWaiverAction: (...args: any[]) => mockSign(...args),
  getCheckinQrStatusAction: (...args: any[]) => mockQrStatus(...args),
}));

import ClubWaiver from '../src/screens/home/ClubWaiver';

const params = {id: 1, userId: 7, token: 'QR-TOKEN'};
const navigation = {replace: jest.fn(), goBack: jest.fn()};
let panConfig: any;
const mounted: ReactTestRenderer.ReactTestRenderer[] = [];

const flush = () => act(async () => {});

const mount = async (routeParams: any = params) => {
  let r!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    r = ReactTestRenderer.create(<ClubWaiver route={{params: routeParams}} navigation={navigation} />);
  });
  mounted.push(r);
  return r;
};

const fillForm = async (r: ReactTestRenderer.ReactTestRenderer) => {
  const agree = r.root.findAllByType('MockCheckbox' as any)[0];
  await act(async () => {
    agree.props.onPress();
  });
  await act(async () => {
    panConfig.onPanResponderGrant({nativeEvent: {locationX: 10, locationY: 10}});
    panConfig.onPanResponderMove({nativeEvent: {locationX: 40, locationY: 30}});
    panConfig.onPanResponderRelease();
  });
};

const submit = async (r: ReactTestRenderer.ReactTestRenderer) => {
  await act(async () => {
    await r.root.findByType('MockButton' as any).props.onPress();
  });
};

beforeEach(() => {
  panConfig = null;
  jest.spyOn(PanResponder, 'create').mockImplementation((cfg: any) => {
    panConfig = cfg;
    return {panHandlers: {}} as any;
  });
  navigation.replace.mockReset();
  mockToastShow.mockReset();
  mockGetWaiver.mockReset().mockResolvedValue({required: true, waiver: {id: 5, content: '<p>x</p>'}});
  mockSign.mockReset().mockResolvedValue({id: 1});
  mockQrStatus.mockReset().mockResolvedValue({status: 'CHECK_IN_SUCCESS'});
});

afterEach(() => {
  mounted.splice(0).forEach(r => act(() => r.unmount()));
  jest.restoreAllMocks();
});

describe('ClubWaiver network recovery', () => {
  it('signs then finalizes and goes to the success screen', async () => {
    const r = await mount();
    await fillForm(r);
    await submit(r);
    expect(mockSign).toHaveBeenCalledTimes(1);
    expect(mockSign.mock.calls[0][0]).toMatchObject({
      waiverId: 5,
      data: {participantType: 'member', userId: 7, facilityId: 1, signatureType: 'draw'},
    });
    expect(mockQrStatus).toHaveBeenCalledWith('QR-TOKEN', expect.anything());
    expect(navigation.replace).toHaveBeenCalledWith('ClubCheckinSuccess', params);
  });

  it('treats ALREADY_CHECKED_IN as success', async () => {
    mockQrStatus.mockResolvedValue({status: 'ALREADY_CHECKED_IN'});
    const r = await mount();
    await fillForm(r);
    await submit(r);
    expect(navigation.replace).toHaveBeenCalledWith('ClubCheckinSuccess', params);
  });

  it('goes straight to success when there is no qr token', async () => {
    const r = await mount({id: 1, userId: 7});
    await fillForm(r);
    await submit(r);
    expect(mockSign).toHaveBeenCalledTimes(1);
    expect(mockQrStatus).not.toHaveBeenCalled();
    expect(navigation.replace).toHaveBeenCalledWith('ClubCheckinSuccess', {id: 1, userId: 7});
  });

  it('stays on the screen with an error when the sign request fails on the network', async () => {
    mockSign.mockRejectedValueOnce(new Error('Network Error'));
    const r = await mount();
    await fillForm(r);
    await submit(r);
    expect(navigation.replace).not.toHaveBeenCalled();
    expect(mockQrStatus).not.toHaveBeenCalled();
    expect(mockToastShow).toHaveBeenCalledWith(expect.objectContaining({type: 'error'}));
    expect(r.root.findByType('MockButton' as any).props.isLoading).toBe(false);
    expect(r.root.findByType('MockButton' as any).props.disabled).toBe(false);
  });

  it('keeps the entered data and succeeds when the user retries after a sign failure', async () => {
    mockSign.mockRejectedValueOnce(new Error('Network Error'));
    const r = await mount();
    await fillForm(r);
    await submit(r);
    await submit(r);
    expect(mockSign).toHaveBeenCalledTimes(2);
    expect(navigation.replace).toHaveBeenCalledTimes(1);
    expect(navigation.replace).toHaveBeenCalledWith('ClubCheckinSuccess', params);
  });

  it('shows the server message when the sign request is rejected with one', async () => {
    mockSign.mockRejectedValueOnce({message: 'Waiver is no longer active'});
    const r = await mount();
    await fillForm(r);
    await submit(r);
    expect(mockToastShow).toHaveBeenCalledWith(
      expect.objectContaining({type: 'error', text2: 'Waiver is no longer active'}),
    );
    expect(navigation.replace).not.toHaveBeenCalled();
  });

  it('does not report success when the sign call resolves with no data', async () => {
    mockSign.mockResolvedValueOnce(undefined);
    const r = await mount();
    await fillForm(r);
    await submit(r);
    expect(navigation.replace).not.toHaveBeenCalled();
    expect(mockQrStatus).not.toHaveBeenCalled();
    expect(mockToastShow).toHaveBeenCalledWith(expect.objectContaining({type: 'error'}));
  });

  it('never signs twice when only the final check-in call fails', async () => {
    mockQrStatus.mockRejectedValueOnce(new Error('Network Error'));
    const r = await mount();
    await fillForm(r);
    await submit(r);
    expect(navigation.replace).not.toHaveBeenCalled();
    expect(mockToastShow).toHaveBeenCalledWith(expect.objectContaining({type: 'error'}));
    await submit(r);
    expect(mockSign).toHaveBeenCalledTimes(1);
    expect(mockQrStatus).toHaveBeenCalledTimes(2);
    expect(navigation.replace).toHaveBeenCalledWith('ClubCheckinSuccess', params);
  });

  it('survives repeated final check-in failures without re-signing', async () => {
    mockQrStatus
      .mockRejectedValueOnce(new Error('Network Error'))
      .mockRejectedValueOnce(new Error('Network Error'));
    const r = await mount();
    await fillForm(r);
    await submit(r);
    await submit(r);
    await submit(r);
    expect(mockSign).toHaveBeenCalledTimes(1);
    expect(mockQrStatus).toHaveBeenCalledTimes(3);
    expect(navigation.replace).toHaveBeenCalledTimes(1);
  });

  it('ignores a second tap while a submit is in flight', async () => {
    let resolveSign!: (v: any) => void;
    mockSign.mockReturnValueOnce(new Promise(res => (resolveSign = res)));
    const r = await mount();
    await fillForm(r);
    const button = r.root.findByType('MockButton' as any);
    let first!: Promise<void>;
    await act(async () => {
      first = button.props.onPress();
    });
    await act(async () => {
      await r.root.findByType('MockButton' as any).props.onPress();
    });
    expect(mockSign).toHaveBeenCalledTimes(1);
    await act(async () => {
      resolveSign({id: 1});
      await first;
    });
    expect(mockSign).toHaveBeenCalledTimes(1);
    expect(navigation.replace).toHaveBeenCalledTimes(1);
  });

  it('retries the finalize once on WAIVER_REQUIRED then reports the failure', async () => {
    mockQrStatus.mockResolvedValue({status: 'WAIVER_REQUIRED'});
    const r = await mount();
    await fillForm(r);
    await submit(r);
    expect(mockQrStatus).toHaveBeenCalledTimes(2);
    expect(navigation.replace).not.toHaveBeenCalled();
    expect(mockToastShow).toHaveBeenCalledWith(expect.objectContaining({type: 'error'}));
  });

  it('sends the member back to the QR screen when the token is rejected', async () => {
    mockQrStatus.mockResolvedValue({status: 'ERROR', message: 'Invalid QR token'});
    const r = await mount();
    await fillForm(r);
    await submit(r);
    expect(navigation.replace).toHaveBeenCalledWith('ClubCheckin');
    expect(mockToastShow).toHaveBeenCalledWith(
      expect.objectContaining({type: 'error', text2: 'Invalid QR token'}),
    );
  });

  it('refuses to submit when the waiver failed to load', async () => {
    mockGetWaiver.mockResolvedValue(undefined);
    const r = await mount();
    await fillForm(r);
    await submit(r);
    expect(mockSign).not.toHaveBeenCalled();
    expect(navigation.replace).not.toHaveBeenCalled();
  });

  it('refuses to submit when the waiver load throws', async () => {
    mockGetWaiver.mockRejectedValue(new Error('Network Error'));
    const r = await mount();
    await fillForm(r);
    await submit(r);
    expect(mockSign).not.toHaveBeenCalled();
    expect(mockToastShow).toHaveBeenCalledWith(expect.objectContaining({type: 'error'}));
  });

  it('does not submit without agreement and a drawn signature', async () => {
    const r = await mount();
    await submit(r);
    expect(mockSign).not.toHaveBeenCalled();
    expect(r.root.findByType('MockButton' as any).props.disabled).toBe(true);
    await flush();
  });
});
