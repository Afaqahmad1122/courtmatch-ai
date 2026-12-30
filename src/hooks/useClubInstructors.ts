import { useEffect, useState } from 'react';
import { getFacilityInstructorsAction } from '../services/V1/actions';
import { extractInstructorRows } from '../utils/functions';

const EMPTY: Map<number, any> = new Map();
const resolved = new Map<number, Map<number, any>>();
const inflight = new Map<number, Promise<Map<number, any>>>();

/**
 * Facility instructor roster (roleId=9) keyed by user id. Shared across every
 * caller of a facility so a long list doesn't refetch it per row.
 */
export const useClubInstructors = (facilityId?: number) => {
  const [instructors, setInstructors] = useState<Map<number, any>>(
    () => (facilityId ? resolved.get(facilityId) : undefined) ?? EMPTY,
  );

  useEffect(() => {
    if (!facilityId) return;

    const cached = resolved.get(facilityId);
    if (cached) {
      setInstructors(cached);
      return;
    }

    let cancelled = false;
    let request = inflight.get(facilityId);
    if (!request) {
      request = getFacilityInstructorsAction({ clubId: facilityId, pageSize: 200 })
        .then(res => {
          const map = new Map<number, any>(
            extractInstructorRows(res).map((row: any) => [row.userId, row]),
          );
          if (map.size) resolved.set(facilityId, map);
          return map;
        })
        .catch(() => EMPTY)
        .finally(() => inflight.delete(facilityId));
      inflight.set(facilityId, request);
    }
    request.then(map => {
      if (!cancelled) setInstructors(map);
    });

    return () => {
      cancelled = true;
    };
  }, [facilityId]);

  return instructors;
};
