import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import moment from 'moment';
import {useAppSelector} from '../redux/hooks';
import type {FamilyPeopleById} from './useFamilyWaiverGate';

const MODAL_DISMISS_DELAY_MS = 400;

/** Family owner flow: owners pick who to enrol, everyone else enrols themselves. */
export function useFamilyEnroll(enrollUsers: (userIds: number[], people?: FamilyPeopleById) => void | Promise<void>) {
  const {userInfo, userMemberships} = useAppSelector(state => state.userReducer);
  const {clubInfo} = useAppSelector(state => state.clubReducer);
  const [showModal, setShowModal] = useState(false);
  const enrollRef = useRef(enrollUsers);
  enrollRef.current = enrollUsers;

  const ownerMembershipId = useMemo<number | null>(() => {
    const row = userMemberships?.find(
      (x: any) =>
        x.membership?.facilityMembership?.facilityId == clubInfo?.id &&
        x.membership?.facilityMembership?.membershipType === 'family' &&
        x.endTime > moment().unix() &&
        !(x.master > 1),
    );
    return row?.id ?? null;
  }, [userMemberships, clubInfo?.id]);

  const start = useCallback(() => {
    if (ownerMembershipId) {
      setShowModal(true);
      return;
    }
    void enrollRef.current([userInfo?.userId]);
  }, [ownerMembershipId, userInfo?.userId]);

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    },
    [],
  );

  const onContinue = useCallback((userIds: number[], people?: FamilyPeopleById) => {
    setShowModal(false);
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      void enrollRef.current(userIds, people);
    }, MODAL_DISMISS_DELAY_MS);
  }, []);

  const closeModal = useCallback(() => setShowModal(false), []);

  return {ownerMembershipId, showModal, closeModal, start, onContinue};
}
