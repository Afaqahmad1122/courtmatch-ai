/** Family enrollment waiver gate: per-member signing and "Sign as Family Owner for all" flow. */
import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';

const mockModalProps: {current: any} = {current: null};
const mockSignWaiverAction = jest.fn();
const mockResolveWaiver = jest.fn();
const mockMarkWaiverSigned = jest.fn();
const mockToastShow = jest.fn();

jest.mock('react-native-toast-message', () => ({
  __esModule: true,
  default: {show: (...args: any[]) => mockToastShow(...args)},
}));
jest.mock('../src/services/V1/actions', () => ({
  signWaiverAction: (...args: any[]) => mockSignWaiverAction(...args),
}));
jest.mock('../src/redux/hooks', () => ({
  useAppSelector: (selector: any) =>
    selector({
      userReducer: {userInfo: {userId: 1, firstName: 'Kane', lastName: 'Williams'}},
      clubReducer: {clubInfo: {id: 77, name: 'Club'}},
    }),
}));
jest.mock('../src/hooks/useWaiverGate', () => ({
  resolveWaiver: (...args: any[]) => mockResolveWaiver(...args),
  markWaiverSigned: (...args: any[]) => mockMarkWaiverSigned(...args),
}));
jest.mock('../src/screens/checkins/SignWaiverModal', () => ({
  __esModule: true,
  default: (props: any) => {
    mockModalProps.current = props;
    return null;
  },
}));

import {useFamilyWaiverGate} from '../src/hooks/useFamilyWaiverGate';

const EVENT_ID = 500;
const people = {
  2: {firstName: 'Mini', lastName: 'Cooper'},
  3: {firstName: 'Sheena', lastName: 'Williams'},
  4: {firstName: 'Sam', lastName: 'Williams'},
};

const filled = {
  signingFor: 'minor' as const,
  participantFirstName: 'Kane',
  participantLastName: 'Williams',
  participantDate: '2026-10-14',
  guardianFirstName: 'Kane',
  guardianLastName: 'Williams',
  guardianRelationship: 'Parent',
};
const drawPayload = (extra: any = {}) => ({
  signatureType: 'draw' as const,
  signatureBase64: 'data:image/png;base64,AAA',
  filledData: filled,
  ...extra,
});

let gate: ReturnType<typeof useFamilyWaiverGate>;

const Harness = () => {
  gate = useFamilyWaiverGate();
  return gate.FamilyWaiverModal;
};

const settle = async () => {
  for (let i = 0; i < 6; i++) {
    await act(async () => {
      jest.advanceTimersByTime(500);
    });
  }
};

const startGate = (userIds: number[], peopleOverride: any = people) => {
  const result: {value?: boolean} = {};
  let promise!: Promise<boolean>;
  act(() => {
    promise = gate.gateUsers(EVENT_ID, userIds, peopleOverride).then(v => {
      result.value = v;
      return v;
    });
  });
  return {result, promise};
};

const submit = async (payload: any) => {
  await act(async () => {
    await mockModalProps.current.onSubmit(payload);
  });
  await settle();
};

const waiverFor = (userId: number) => ({id: 900 + userId, name: `waiver-${userId}`});

beforeEach(() => {
  jest.useFakeTimers();
  mockModalProps.current = null;
  mockSignWaiverAction.mockReset().mockResolvedValue({ok: true});
  mockMarkWaiverSigned.mockReset();
  mockToastShow.mockReset();
  mockResolveWaiver.mockReset().mockImplementation(async (_e: number, userId: number) => waiverFor(userId));
  act(() => {
    ReactTestRenderer.create(<Harness />);
  });
});

afterEach(() => {
  jest.useRealTimers();
});

describe('useFamilyWaiverGate', () => {
  test('resolves true without showing a modal when no waiver is required', async () => {
    mockResolveWaiver.mockResolvedValue(null);
    const {result} = startGate([1, 2, 3]);
    await settle();
    expect(result.value).toBe(true);
    expect(mockModalProps.current.visible).toBe(false);
    expect(mockSignWaiverAction).not.toHaveBeenCalled();
  });

  test('single member: no apply-to-all option and one member-type signature', async () => {
    const {result} = startGate([1]);
    await settle();
    expect(mockModalProps.current.visible).toBe(true);
    expect(mockModalProps.current.applyToAllCount).toBe(0);
    await submit(drawPayload());
    expect(result.value).toBe(true);
    expect(mockSignWaiverAction).toHaveBeenCalledTimes(1);
    expect(mockSignWaiverAction.mock.calls[0][0].data).toMatchObject({
      participantType: 'member',
      userId: 1,
      facilityId: 77,
    });
  });

  test('family member only: signs as family_member', async () => {
    const {result} = startGate([2]);
    await settle();
    await submit(drawPayload());
    expect(result.value).toBe(true);
    expect(mockSignWaiverAction.mock.calls[0][0].data.participantType).toBe('family_member');
    expect(mockSignWaiverAction.mock.calls[0][0].data.userId).toBe(2);
  });

  test('apply to all: one modal, one signature reused for every selected member', async () => {
    const {result} = startGate([1, 2, 3]);
    await settle();
    expect(mockModalProps.current.applyToAllCount).toBe(2);
    expect(mockModalProps.current.guest.id).toBe('1');

    await submit(drawPayload({applyToAll: true}));

    expect(result.value).toBe(true);
    expect(mockSignWaiverAction).toHaveBeenCalledTimes(3);
    const calls = mockSignWaiverAction.mock.calls.map(c => c[0]);
    expect(calls.map(c => c.data.userId)).toEqual([1, 2, 3]);
    expect(calls.map(c => c.data.participantType)).toEqual(['member', 'family_member', 'family_member']);
    expect(calls.map(c => c.waiverId)).toEqual([901, 902, 903]);
    calls.forEach(c => {
      expect(c.data.signatureBase64).toBe('data:image/png;base64,AAA');
      expect(c.data.signatureType).toBe('draw');
      expect(c.data.facilityId).toBe(77);
      expect(c.data.filledData.signingFor).toBe('minor');
      expect(c.data.filledData.guardianFirstName).toBe('Kane');
      expect(c.data.filledData.guardianRelationship).toBe('Parent');
      expect(c.data.filledData.applyToAll).toBeUndefined();
    });
    expect(calls[1].data.filledData).toMatchObject({participantFirstName: 'Mini', participantLastName: 'Cooper'});
    expect(calls[2].data.filledData).toMatchObject({participantFirstName: 'Sheena', participantLastName: 'Williams'});
    expect(mockMarkWaiverSigned.mock.calls.map(c => c[1])).toEqual([1, 2, 3]);
    expect(mockModalProps.current.visible).toBe(false);
  });

  test('apply to all with typed signature carries signatureText to every member', async () => {
    const {result} = startGate([2, 3]);
    await settle();
    await submit({
      signatureType: 'type',
      signatureText: 'Kane Williams',
      filledData: filled,
      applyToAll: true,
    });
    expect(result.value).toBe(true);
    const calls = mockSignWaiverAction.mock.calls.map(c => c[0]);
    expect(calls).toHaveLength(2);
    calls.forEach(c => {
      expect(c.data.signatureType).toBe('type');
      expect(c.data.signatureText).toBe('Kane Williams');
      expect(c.data.signatureBase64).toBeUndefined();
    });
  });

  test('without apply-to-all each member gets their own modal and signature', async () => {
    const {result} = startGate([1, 2]);
    await settle();
    expect(mockModalProps.current.guest.id).toBe('1');
    await submit(drawPayload());
    expect(result.value).toBeUndefined();
    expect(mockModalProps.current.visible).toBe(true);
    expect(mockModalProps.current.guest.id).toBe('2');
    expect(mockModalProps.current.applyToAllCount).toBe(0);
    await submit(drawPayload());
    expect(result.value).toBe(true);
    expect(mockSignWaiverAction).toHaveBeenCalledTimes(2);
  });

  test('members who need no waiver are excluded from the apply-to-all count and signing', async () => {
    mockResolveWaiver.mockImplementation(async (_e: number, userId: number) =>
      userId === 3 ? null : waiverFor(userId),
    );
    const {result} = startGate([1, 2, 3, 4]);
    await settle();
    expect(mockModalProps.current.applyToAllCount).toBe(2);
    await submit(drawPayload({applyToAll: true}));
    expect(result.value).toBe(true);
    expect(mockSignWaiverAction.mock.calls.map(c => c[0].data.userId)).toEqual([1, 2, 4]);
  });

  test('only one member needs a waiver among several selected: no apply-to-all option', async () => {
    mockResolveWaiver.mockImplementation(async (_e: number, userId: number) =>
      userId === 2 ? waiverFor(2) : null,
    );
    const {result} = startGate([1, 2, 3]);
    await settle();
    expect(mockModalProps.current.applyToAllCount).toBe(0);
    expect(mockModalProps.current.guest.id).toBe('2');
    await submit(drawPayload());
    expect(result.value).toBe(true);
    expect(mockSignWaiverAction).toHaveBeenCalledTimes(1);
  });

  test('apply-to-all from a later modal only covers members that remain', async () => {
    const {result} = startGate([1, 2, 3, 4]);
    await settle();
    await submit(drawPayload());
    expect(mockModalProps.current.guest.id).toBe('2');
    expect(mockModalProps.current.applyToAllCount).toBe(2);
    await submit(drawPayload({applyToAll: true}));
    expect(result.value).toBe(true);
    expect(mockSignWaiverAction.mock.calls.map(c => c[0].data.userId)).toEqual([1, 2, 3, 4]);
  });

  test('closing the modal cancels the whole flow without signing anyone', async () => {
    const {result} = startGate([1, 2, 3]);
    await settle();
    await act(async () => {
      mockModalProps.current.onClose();
    });
    await settle();
    expect(result.value).toBe(false);
    expect(mockSignWaiverAction).not.toHaveBeenCalled();
    expect(mockModalProps.current.visible).toBe(false);
  });

  test('first signature fails (falsy response): modal stays open and nobody else is signed', async () => {
    mockSignWaiverAction.mockResolvedValueOnce(undefined);
    const {result} = startGate([1, 2, 3]);
    await settle();
    await submit(drawPayload({applyToAll: true}));
    expect(result.value).toBeUndefined();
    expect(mockModalProps.current.visible).toBe(true);
    expect(mockSignWaiverAction).toHaveBeenCalledTimes(1);
    expect(mockToastShow).toHaveBeenCalledWith(expect.objectContaining({type: 'error'}));
    await submit(drawPayload({applyToAll: true}));
    expect(result.value).toBe(true);
  });

  test('first signature throws: modal stays open so the owner can retry', async () => {
    mockSignWaiverAction.mockRejectedValueOnce({description: ['Not allowed']});
    const {result} = startGate([1, 2]);
    await settle();
    await submit(drawPayload({applyToAll: true}));
    expect(result.value).toBeUndefined();
    expect(mockModalProps.current.visible).toBe(true);
    expect(mockToastShow).toHaveBeenCalledWith(expect.objectContaining({text2: 'Not allowed'}));
    expect(mockMarkWaiverSigned).not.toHaveBeenCalled();
  });

  test('a later member fails with a falsy response: flow stops, signed members are kept, enroll is blocked', async () => {
    mockSignWaiverAction
      .mockResolvedValueOnce({ok: true})
      .mockResolvedValueOnce(undefined);
    const {result} = startGate([1, 2, 3]);
    await settle();
    await submit(drawPayload({applyToAll: true}));
    expect(result.value).toBe(false);
    expect(mockSignWaiverAction).toHaveBeenCalledTimes(2);
    expect(mockMarkWaiverSigned.mock.calls.map(c => c[1])).toEqual([1]);
    expect(mockModalProps.current.visible).toBe(false);
  });

  test('a later member throws: flow stops, owner is not asked to re-sign the first member, enroll is blocked', async () => {
    mockSignWaiverAction
      .mockResolvedValueOnce({ok: true})
      .mockRejectedValueOnce({description: 'Forbidden'});
    const {result} = startGate([1, 2, 3]);
    await settle();
    await submit(drawPayload({applyToAll: true}));
    expect(result.value).toBe(false);
    expect(mockSignWaiverAction).toHaveBeenCalledTimes(2);
    expect(mockMarkWaiverSigned.mock.calls.map(c => c[1])).toEqual([1]);
    expect(mockModalProps.current.visible).toBe(false);
    expect(mockToastShow).toHaveBeenCalledWith(expect.objectContaining({type: 'error', text2: 'Forbidden'}));
  });

  test('retry after a partial failure only prompts for members still needing a waiver', async () => {
    mockSignWaiverAction
      .mockResolvedValueOnce({ok: true})
      .mockRejectedValueOnce({description: 'Forbidden'});
    const first = startGate([1, 2, 3]);
    await settle();
    await submit(drawPayload({applyToAll: true}));
    expect(first.result.value).toBe(false);

    mockSignWaiverAction.mockReset().mockResolvedValue({ok: true});
    mockResolveWaiver.mockImplementation(async (_e: number, userId: number) =>
      userId === 1 ? null : waiverFor(userId),
    );
    const second = startGate([1, 2, 3]);
    await settle();
    expect(mockModalProps.current.guest.id).toBe('2');
    expect(mockModalProps.current.applyToAllCount).toBe(1);
    await submit(drawPayload({applyToAll: true}));
    expect(second.result.value).toBe(true);
    expect(mockSignWaiverAction.mock.calls.map(c => c[0].data.userId)).toEqual([2, 3]);
  });

  test('apply-to-all state does not leak into a second run of the gate', async () => {
    const first = startGate([1, 2]);
    await settle();
    await submit(drawPayload({applyToAll: true}));
    expect(first.result.value).toBe(true);

    mockSignWaiverAction.mockClear();
    const second = startGate([1, 2]);
    await settle();
    expect(mockModalProps.current.guest.id).toBe('1');
    await submit(drawPayload());
    expect(mockModalProps.current.guest.id).toBe('2');
    await submit(drawPayload());
    expect(second.result.value).toBe(true);
    expect(mockSignWaiverAction).toHaveBeenCalledTimes(2);
  });

  describe('minor vs adult identity', () => {
    const typed = {
      2: {firstName: 'Mini', lastName: 'Cooper', memberType: 3},
      3: {firstName: 'Sheena', lastName: 'Williams', memberType: 1},
      4: {firstName: 'Teen', lastName: 'Williams', birthDate: '2015-01-01'},
    };

    test('child family member opens as a child with the owner as signer', async () => {
      const {result} = startGate([2], typed);
      await settle();
      expect(mockModalProps.current.guest.isChild).toBe(true);
      expect(mockModalProps.current.signer).toMatchObject({firstName: 'Kane', lastName: 'Williams'});
      await submit(drawPayload());
      expect(result.value).toBe(true);
    });

    test('adult family member and the owner are not children; age under 18 is a child', async () => {
      startGate([3], typed);
      await settle();
      expect(mockModalProps.current.guest.isChild).toBe(false);
    });

    test('birthDate under 18 marks the member as a child', async () => {
      startGate([4], typed);
      await settle();
      expect(mockModalProps.current.guest.isChild).toBe(true);
    });

    test('apply to all: each child keeps a guardian, each adult is recorded as self with no guardian', async () => {
      const {result} = startGate([2, 3, 4], typed);
      await settle();
      await submit(drawPayload({applyToAll: true}));
      expect(result.value).toBe(true);
      const calls = mockSignWaiverAction.mock.calls.map(c => c[0].data.filledData);
      expect(calls[0]).toMatchObject({signingFor: 'minor', guardianFirstName: 'Kane', guardianRelationship: 'Parent'});
      expect(calls[1]).toEqual(expect.objectContaining({signingFor: 'self', participantFirstName: 'Sheena', firstName: 'Sheena', lastName: 'Williams', date: '2026-10-14'}));
      expect(calls[1].guardianFirstName).toBeUndefined();
      expect(calls[2]).toMatchObject({signingFor: 'minor', participantFirstName: 'Teen', guardianFirstName: 'Kane'});
    });

    test('apply to all from a self-signing owner still gives children a guardian (the owner)', async () => {
      const {result} = startGate([1, 2], typed);
      await settle();
      await submit(
        drawPayload({
          applyToAll: true,
          filledData: {signingFor: 'self', participantFirstName: 'Kane', participantLastName: 'Williams', participantDate: '2026-10-14'},
        }),
      );
      expect(result.value).toBe(true);
      const calls = mockSignWaiverAction.mock.calls.map(c => c[0].data.filledData);
      expect(calls[0].signingFor).toBe('self');
      expect(calls[1]).toMatchObject({signingFor: 'minor', participantFirstName: 'Mini', guardianFirstName: 'Kane', guardianLastName: 'Williams', guardianRelationship: 'Parent'});
    });
  });
});
