import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';

let mockState: any;
jest.mock('../src/redux/hooks', () => ({ useAppSelector: (fn: any) => fn(mockState) }));

import { useIsFacilityAdmin } from '../src/utils/useIsFacilityAdmin';

const run = (userClubs: any, clubId: any = 7) => {
  mockState = { userReducer: { userClubs }, clubReducer: { clubInfo: clubId == null ? undefined : { id: clubId } } };
  let out: boolean | undefined;
  const C = () => { out = useIsFacilityAdmin(); return null; };
  act(() => { ReactTestRenderer.create(<C />); });
  return out;
};

describe('useIsFacilityAdmin', () => {
  it('is true for admin roles 4 and 8 on the selected club', () => {
    expect(run([{ facilityId: 7, admin: true, roleId: 4 }])).toBe(true);
    expect(run([{ facilityId: 7, admin: true, roleId: 8 }])).toBe(true);
  });
  it('is false for a plain member', () => {
    expect(run([{ facilityId: 7, admin: false, roleId: 1 }])).toBe(false);
  });
  it('is false when admin flag is set but role is not 4 or 8', () => {
    expect(run([{ facilityId: 7, admin: true, roleId: 5 }])).toBe(false);
  });
  it('is false when the admin entry belongs to a different club', () => {
    expect(run([{ facilityId: 9, admin: true, roleId: 4 }])).toBe(false);
  });
  it('is false with no club, no clubs list or empty list', () => {
    expect(run([{ facilityId: 7, admin: true, roleId: 4 }], null)).toBe(false);
    expect(run(undefined)).toBe(false);
    expect(run([])).toBe(false);
  });
});
