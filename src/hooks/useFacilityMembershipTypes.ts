import { useEffect, useState } from 'react';
import { getFacilityAction } from '../services/V1/actions';

export interface FacilityMembershipTypeOption {
  id: number;
  name: string;
}

const EMPTY: FacilityMembershipTypeOption[] = [];

/** Membership types configured for a facility, used to scope event visibility. */
export const useFacilityMembershipTypes = (facilityId?: number) => {
  const [membershipTypes, setMembershipTypes] =
    useState<FacilityMembershipTypeOption[]>(EMPTY);
  const [isLoading, setIsLoading] = useState(!!facilityId);

  useEffect(() => {
    if (!facilityId) {
      setMembershipTypes(EMPTY);
      setIsLoading(false);
      return;
    }
    let cancelled = false;
    setIsLoading(true);
    getFacilityAction(facilityId)
      .then((res: any) => {
        if (cancelled) return;
        const rows = Array.isArray(res?.memberships) ? res.memberships : EMPTY;
        setMembershipTypes(
          rows.map((m: any) => ({ id: Number(m.id), name: String(m.name) })),
        );
      })
      .catch(() => {
        if (!cancelled) setMembershipTypes(EMPTY);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [facilityId]);

  return { membershipTypes, isLoading };
};
