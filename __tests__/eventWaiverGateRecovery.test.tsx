import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';

const mockModalProps: {current: any} = {current: null};
const mockGetEnrollment = jest.fn();
const mockSign = jest.fn();
const mockToastShow = jest.fn();

jest.mock('react-native-toast-message', () => ({
  __esModule: true,
  default: {show: (...args: any[]) => mockToastShow(...args)},
}));
jest.mock('../src/services/V1/actions', () => ({
  getWaiverEnrollmentAction: (...args: any[]) => mockGetEnrollment(...args),
  signWaiverAction: (...args: any[]) => mockSign(...args),
}));
jest.mock('../src/screens/checkins/SignWaiverModal', () => ({
  __esModule: true,
  default: (props: any) => {
    mockModalProps.current = props;
    return null;
  },
}));

import {useWaiverGate} from '../src/hooks/useWaiverGate';

const waiver = {id: 21, name: 'Event Waiver', content: '<p>x</p>'};
const onProceed = jest.fn();
let nextEventId = 1000;
let gate: ReturnType<typeof useWaiverGate>;
const mounted: ReactTestRenderer.ReactTestRenderer[] = [];

const mount = (eventId: number) => {
  const Harness = () => {
    gate = useWaiverGate({eventId, userId: 7, facilityId: 1, clubName: 'Club', onProceed});
    return gate.WaiverModal;
  };
  act(() => {
    mounted.push(ReactTestRenderer.create(<Harness />));
  });
};

const runGate = async () => {
  await act(async () => {
    await gate.gate();
  });
};

const signature = {signatureType: 'type' as const, signatureText: 'Kane', filledData: {}};
const sign = async () => {
  await act(async () => {
    await mockModalProps.current.onSubmit(signature);
  });
};

beforeEach(() => {
  mockModalProps.current = null;
  onProceed.mockReset().mockResolvedValue(undefined);
  mockGetEnrollment.mockReset().mockResolvedValue({required: true, waivers: [waiver]});
  mockSign.mockReset().mockResolvedValue({id: 1});
  mockToastShow.mockReset();
  nextEventId++;
});

afterEach(() => {
  mounted.splice(0).forEach(r => act(() => r.unmount()));
});

describe('useWaiverGate recovery', () => {
  it('proceeds when no waiver is required', async () => {
    mockGetEnrollment.mockResolvedValue({required: false, waivers: []});
    mount(nextEventId);
    await runGate();
    expect(onProceed).toHaveBeenCalledTimes(1);
    expect(mockModalProps.current.visible).toBe(false);
  });

  it('asks for a signature and does not proceed when a waiver is required', async () => {
    mount(nextEventId);
    await runGate();
    expect(onProceed).not.toHaveBeenCalled();
    expect(mockModalProps.current.visible).toBe(true);
  });

  it('does not let the user through when the waiver check fails on the network', async () => {
    mockGetEnrollment.mockRejectedValue(new Error('Network Error'));
    mount(nextEventId);
    await runGate();
    expect(onProceed).not.toHaveBeenCalled();
    expect(mockModalProps.current.visible).toBe(false);
    expect(mockToastShow).toHaveBeenCalledWith(expect.objectContaining({type: 'error'}));
  });

  it('checks again on retry after a failed waiver check and then asks for the signature', async () => {
    mockGetEnrollment.mockRejectedValueOnce(new Error('Network Error'));
    mount(nextEventId);
    await runGate();
    await runGate();
    expect(mockGetEnrollment).toHaveBeenCalledTimes(2);
    expect(onProceed).not.toHaveBeenCalled();
    expect(mockModalProps.current.visible).toBe(true);
  });

  it('proceeds on retry once the connection is back and no waiver is required', async () => {
    mockGetEnrollment
      .mockRejectedValueOnce(new Error('Network Error'))
      .mockResolvedValueOnce({required: false, waivers: []});
    mount(nextEventId);
    await runGate();
    await runGate();
    expect(onProceed).toHaveBeenCalledTimes(1);
  });

  it('keeps the modal open and shows an error when signing fails on the network', async () => {
    mockSign.mockRejectedValueOnce(new Error('Network Error'));
    mount(nextEventId);
    await runGate();
    await sign();
    expect(onProceed).not.toHaveBeenCalled();
    expect(mockModalProps.current.visible).toBe(true);
    expect(mockModalProps.current.isSubmitting).toBe(false);
    expect(mockToastShow).toHaveBeenCalledWith(expect.objectContaining({type: 'error'}));
  });

  it('does not report success when signing resolves with no data', async () => {
    mockSign.mockResolvedValueOnce(undefined);
    mount(nextEventId);
    await runGate();
    await sign();
    expect(onProceed).not.toHaveBeenCalled();
    expect(mockModalProps.current.visible).toBe(true);
    expect(mockToastShow).toHaveBeenCalledWith(expect.objectContaining({type: 'error'}));
  });

  it('proceeds exactly once after a failed sign is retried successfully', async () => {
    mockSign.mockRejectedValueOnce(new Error('Network Error'));
    mount(nextEventId);
    await runGate();
    await sign();
    await sign();
    expect(mockSign).toHaveBeenCalledTimes(2);
    expect(onProceed).toHaveBeenCalledTimes(1);
    expect(mockModalProps.current.visible).toBe(false);
  });

  it('proceeds directly when there is no event to check', async () => {
    const Harness = () => {
      gate = useWaiverGate({userId: 7, onProceed});
      return gate.WaiverModal;
    };
    act(() => {
      mounted.push(ReactTestRenderer.create(<Harness />));
    });
    await runGate();
    expect(mockGetEnrollment).not.toHaveBeenCalled();
    expect(onProceed).toHaveBeenCalledTimes(1);
  });

  describe('opened from a waiver notification', () => {
    it('signs the waiver without running the enroll step', async () => {
      mount(nextEventId);
      await act(async () => {
        await Promise.resolve();
      });
      await runGate();
      act(() => mockModalProps.current.onClose());
      act(() => gate.openWaiverModalWithoutProceeding());
      expect(mockModalProps.current.visible).toBe(true);
      await sign();
      expect(mockSign).toHaveBeenCalledTimes(1);
      expect(onProceed).not.toHaveBeenCalled();
      expect(mockModalProps.current.visible).toBe(false);
    });

    it('enrolls normally after the notification modal is dismissed and the gate is used again', async () => {
      mount(nextEventId);
      await runGate();
      act(() => mockModalProps.current.onClose());
      act(() => gate.openWaiverModalWithoutProceeding());
      act(() => mockModalProps.current.onClose());
      await runGate();
      await sign();
      expect(onProceed).toHaveBeenCalledTimes(1);
    });

    it('keeps the skip flag when signing fails so a retry still does not enroll', async () => {
      mockSign.mockRejectedValueOnce(new Error('Network Error'));
      mount(nextEventId);
      await runGate();
      act(() => mockModalProps.current.onClose());
      act(() => gate.openWaiverModalWithoutProceeding());
      await sign();
      expect(mockModalProps.current.visible).toBe(true);
      await sign();
      expect(onProceed).not.toHaveBeenCalled();
      expect(mockSign).toHaveBeenCalledTimes(2);
    });

    it('the regular waiver link still enrolls after signing', async () => {
      mount(nextEventId);
      await runGate();
      act(() => mockModalProps.current.onClose());
      act(() => gate.openWaiverModal());
      await sign();
      expect(onProceed).toHaveBeenCalledTimes(1);
    });
  });
});
