import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';

const mockModalProps: {current: any} = {current: null};
const mockGetWaiverCheckin = jest.fn();
const mockGetWaiverSettings = jest.fn();
const mockSignWaiver = jest.fn();
const mockToastShow = jest.fn();

jest.mock('react-native-toast-message', () => ({
  __esModule: true,
  default: {show: (...args: any[]) => mockToastShow(...args)},
}));
jest.mock('../src/services/V1/actions', () => ({
  getWaiverCheckinAction: (...args: any[]) => mockGetWaiverCheckin(...args),
  getWaiverSettingsAction: (...args: any[]) => mockGetWaiverSettings(...args),
  signWaiverAction: (...args: any[]) => mockSignWaiver(...args),
}));
jest.mock('../src/screens/checkins/SignWaiverModal', () => ({
  __esModule: true,
  default: (props: any) => {
    mockModalProps.current = props;
    return null;
  },
}));

import {useReservationWaiverGate} from '../src/hooks/useReservationWaiverGate';

const ME = 7;
const waiver = {id: 11, name: 'Club Waiver', content: '<p>x</p>'};
const extra = {id: 12, name: 'Extra', content: '<p>y</p>'};
const onProceed = jest.fn();

let gate: ReturnType<typeof useReservationWaiverGate>;
const Harness = () => {
  gate = useReservationWaiverGate({
    clubId: 3,
    reservationId: 99,
    clubName: 'Club',
    userInfo: {userId: ME, firstName: 'Kane'},
    onProceed,
  });
  return gate.WaiverModal;
};

const runGate = async () => {
  await act(async () => {
    await gate.gate();
  });
};

beforeEach(() => {
  mockModalProps.current = null;
  onProceed.mockReset().mockResolvedValue(undefined);
  mockGetWaiverCheckin.mockReset();
  mockGetWaiverSettings.mockReset().mockResolvedValue({clubWaiver: null});
  mockSignWaiver.mockReset().mockResolvedValue({ok: true});
  mockToastShow.mockReset();
  act(() => {
    ReactTestRenderer.create(<Harness />);
  });
});

describe('useReservationWaiverGate', () => {
  it('proceeds without a prompt when no waiver is required', async () => {
    mockGetWaiverCheckin.mockResolvedValue({required: false, waiver, additionalWaivers: [], clubCheckedIn: false});
    await runGate();
    expect(onProceed).toHaveBeenCalledTimes(1);
    expect(mockModalProps.current.visible).toBe(false);
  });

  it('recognises an already signed member and does not ask to sign again', async () => {
    mockGetWaiverCheckin.mockResolvedValue({
      required: true,
      waiver,
      additionalWaivers: [],
      clubCheckedIn: false,
      participants: [{userId: ME, signed: true}],
    });
    await runGate();
    expect(onProceed).toHaveBeenCalledTimes(1);
    expect(mockModalProps.current.visible).toBe(false);
    expect(mockSignWaiver).not.toHaveBeenCalled();
  });

  it('prompts when the member entry is unsigned', async () => {
    mockGetWaiverCheckin.mockResolvedValue({
      required: true,
      waiver,
      additionalWaivers: [],
      clubCheckedIn: false,
      participants: [{userId: ME, signed: false}],
    });
    await runGate();
    expect(onProceed).not.toHaveBeenCalled();
    expect(mockModalProps.current.visible).toBe(true);
    expect(mockModalProps.current.waiver.id).toBe(waiver.id);
  });

  it('does not treat another participant signing as the member signing', async () => {
    mockGetWaiverCheckin.mockResolvedValue({
      required: true,
      waiver,
      additionalWaivers: [],
      clubCheckedIn: false,
      participants: [{userId: ME + 1, signed: true}, {guestId: ME, signed: true}],
    });
    await runGate();
    expect(onProceed).not.toHaveBeenCalled();
    expect(mockModalProps.current.visible).toBe(true);
  });

  it('prompts when participants are missing from the response', async () => {
    mockGetWaiverCheckin.mockResolvedValue({required: true, waiver, additionalWaivers: [], clubCheckedIn: false});
    await runGate();
    expect(onProceed).not.toHaveBeenCalled();
    expect(mockModalProps.current.visible).toBe(true);
  });

  it('signs every required waiver in order, then proceeds once', async () => {
    mockGetWaiverCheckin.mockResolvedValue({required: true, waiver, additionalWaivers: [extra, waiver], clubCheckedIn: false});
    await runGate();
    expect(mockModalProps.current.waiver.id).toBe(waiver.id);
    const payload = {signatureType: 'draw', signatureBase64: 'AAA', filledData: {}};
    await act(async () => {
      await mockModalProps.current.onSubmit(payload);
    });
    expect(mockModalProps.current.waiver.id).toBe(extra.id);
    expect(onProceed).not.toHaveBeenCalled();
    await act(async () => {
      await mockModalProps.current.onSubmit(payload);
    });
    expect(mockSignWaiver).toHaveBeenCalledTimes(2);
    expect(mockSignWaiver.mock.calls[0][0].data.userId).toBe(ME);
    expect(onProceed).toHaveBeenCalledTimes(1);
    expect(mockModalProps.current.visible).toBe(false);
  });

  it('fails closed and shows an error when the waiver status cannot be loaded', async () => {
    mockGetWaiverCheckin.mockRejectedValue(new Error('network'));
    await runGate();
    expect(onProceed).not.toHaveBeenCalled();
    expect(mockToastShow).toHaveBeenCalledWith(expect.objectContaining({type: 'error'}));
  });

  it('fails closed when the response is empty', async () => {
    mockGetWaiverCheckin.mockResolvedValue(undefined);
    await runGate();
    expect(onProceed).not.toHaveBeenCalled();
    expect(mockToastShow).toHaveBeenCalledWith(expect.objectContaining({type: 'error'}));
  });

  it('keeps the modal open and does not proceed when signing fails on the network', async () => {
    mockGetWaiverCheckin.mockResolvedValue({required: true, waiver, additionalWaivers: [], clubCheckedIn: false});
    mockSignWaiver.mockRejectedValueOnce(new Error('Network Error'));
    await runGate();
    const payload = {signatureType: 'draw', signatureBase64: 'AAA', filledData: {}};
    await act(async () => {
      await mockModalProps.current.onSubmit(payload);
    });
    expect(onProceed).not.toHaveBeenCalled();
    expect(mockModalProps.current.visible).toBe(true);
    expect(mockModalProps.current.isSubmitting).toBe(false);
    expect(mockToastShow).toHaveBeenCalledWith(expect.objectContaining({type: 'error'}));
    await act(async () => {
      await mockModalProps.current.onSubmit(payload);
    });
    expect(mockSignWaiver).toHaveBeenCalledTimes(2);
    expect(onProceed).toHaveBeenCalledTimes(1);
  });

  it('does not treat an empty sign response as success', async () => {
    mockGetWaiverCheckin.mockResolvedValue({required: true, waiver, additionalWaivers: [], clubCheckedIn: false});
    mockSignWaiver.mockResolvedValueOnce(undefined);
    await runGate();
    await act(async () => {
      await mockModalProps.current.onSubmit({signatureType: 'draw', signatureBase64: 'AAA', filledData: {}});
    });
    expect(onProceed).not.toHaveBeenCalled();
    expect(mockModalProps.current.visible).toBe(true);
    expect(mockToastShow).toHaveBeenCalledWith(expect.objectContaining({type: 'error'}));
  });
});
