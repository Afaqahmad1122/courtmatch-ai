import React, {useCallback, useEffect, useMemo, useState} from 'react';
import moment from 'moment';
import font from '../constants/font.style';
import {myColors} from '../constants/theme';
import {useTranslation} from 'react-i18next';
import {normalize} from '../utils/responsive';
import {lightTheme} from '../constants/theme';
import {SetDetailParams} from './BookingCalendar';
import {useLanguageStyles} from '../constants/golobalStyle';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {CloseSvg, CourtSvg, LockSvg, ProfilePlaceholderSvg, ProgramCalendarSvg} from '../assets/icons';
import {
  checkImageUri,
  extractInstructorRows,
  formatFullName,
  Logger,
} from '../utils/functions';
import {
  getFacilityInstructorsAction,
  getReservationInfoAction,
  updateReservationCourtAction,
} from '../services/V1/actions';
import NotificationSwitch from './NotificationSwitch';
import FastImage from '@d11/react-native-fast-image';
import Toast from 'react-native-toast-message';
import {RentalsData} from '../constants/data';

// The bulk calendar list trims the payload — GET /reservation/{id} is the
// richer single-reservation endpoint and may carry scheduling/segment joins
// the list response doesn't. [userInfo[], reservationData] tuple, same as
// ReserveCourt's extractReservationFromResponse.
const extractReservationDetail = (res: any) => {
  if (Array.isArray(res)) return res[1];
  if (res?.data && Array.isArray(res.data)) return res.data[1];
  return res?.data ?? res;
};

const reservationFacilityId = (reservation: any): number | undefined =>
  reservation?.resource?.facilityId ?? reservation?.facilityId;

interface Props {
  timeFormat: 12 | 24;
  onClose: () => void;
  onCancel: () => void;
  onConfirm: () => void;
  item: SetDetailParams;
  // This component renders inside react-native-actions-sheet's SheetProvider,
  // which sits OUTSIDE the Redux <Provider> in App.tsx, so useAppSelector
  // cannot be called from here (see ResDetailRentalBottomSheet) - the caller
  // passes the clubInfo fields it needs instead.
  facilityId?: number;
  hideCourtSelection?: boolean;
  courtVisibilityTiming?: string;
  // Backend only honours reservation.private on open clubs (autoJoin === 1);
  // elsewhere visibility is driven by the facility's showMemberNames mask.
  allowPrivateToggle?: boolean;
}

const ResDetailBottomSheet: React.FC<Props> = ({
  item,
  onClose,
  onCancel,
  onConfirm,
  timeFormat,
  facilityId: facilityIdProp,
  hideCourtSelection,
  courtVisibilityTiming,
  allowPrivateToggle,
}) => {
  const colors = lightTheme.colors;
  const {t} = useTranslation();
  const langStyle = useLanguageStyles();

  const baseReservation = item.item as any;

 
  const [isPrivate, setIsPrivate] = useState<boolean | null>(null);
  const [isSavingPrivate, setIsSavingPrivate] = useState(false);

  const [descriptionExpanded, setDescriptionExpanded] = useState(false);
  const [descriptionTruncated, setDescriptionTruncated] = useState<boolean | null>(null);

  const [fetchedDetail, setFetchedDetail] = useState<any>(null);
  useEffect(() => {
    if (!baseReservation?.id) return;
    let cancelled = false;
    getReservationInfoAction(baseReservation.id)
      .then(res => {
        if (cancelled) return;
        const detail = extractReservationDetail(res);
        if (detail?.id) setFetchedDetail(detail);
      })
      // The sheet already renders from the calendar payload, so a failed
      // enrich just leaves the thinner data in place.
      .catch(error =>
        Logger({data: error, code: 'getReservationInfoAction', toast: false}),
      );
    return () => {
      cancelled = true;
    };
  }, [baseReservation?.id]);

 
  const facilityId = reservationFacilityId(baseReservation) ?? facilityIdProp;
  const [clubInstructors, setClubInstructors] = useState<Map<number, any>>(new Map());
  useEffect(() => {
    if (!facilityId) return;
    let cancelled = false;
    getFacilityInstructorsAction({clubId: facilityId, pageSize: 200})
      .then(res => {
        if (cancelled) return;
        const map = new Map<number, any>();
        extractInstructorRows(res).forEach((row: any) => {
          map.set(row.userId, row);
        });
        setClubInstructors(map);
      })
      .catch(error =>
        Logger({data: error, code: 'getFacilityInstructorsAction', toast: false}),
      );
    return () => {
      cancelled = true;
    };
  }, [facilityId]);

  // baseReservation (from the bulk calendar list) already has correct
  // users/payments/resource — never let the detail fetch clobber those, only
  // supplement the scheduling/segment/instructor fields it might add.
  const reservation = useMemo(
    () => ({
      ...baseReservation,
      scheduling: baseReservation?.scheduling ?? fetchedDetail?.scheduling,
      segment: baseReservation?.segment ?? fetchedDetail?.segment,
      instructorMemberId:
        baseReservation?.instructorMemberId ?? fetchedDetail?.instructorMemberId,
      description: baseReservation?.description || fetchedDetail?.description,
      // The calendar list trims resource to {typeId} on supplements - prefer
      // whichever copy actually carries name/cost.
      supplements: (baseReservation?.supplements ?? []).some(
        (x: any) => x?.resource?.name,
      )
        ? baseReservation.supplements
        : fetchedDetail?.supplements ?? baseReservation?.supplements ?? [],
    }),
    [baseReservation, fetchedDetail],
  );

  const passedCoach = (item as any)?.coach;
  const owner = reservation?.user;
  const allUsers = reservation?.users ?? [];
  // No single confirmed field marks the instructor — resolve via scheduling/segment
  // join (web's primary path), an explicit instructorMemberId, or an isCoach flag
  // on one of the reservation's users (fallback), in that order.
  const instructorId =
    reservation?.instructorMemberId ??
    reservation?.scheduling?.memberId ??
    reservation?.segment?.scheduling?.memberId;
  const instructorFromSchedule =
    reservation?.scheduling?.member ?? reservation?.segment?.scheduling?.member;
  const instructorFromUsers = allUsers.find(
    (p: any) =>
      Number(p.userId) !== Number(owner?.id) &&
      ((instructorId != null && Number(p.userId) === Number(instructorId)) ||
        clubInstructors.has(Number(p.userId)) ||
        Number(p.isCoach) === 1),
  );
  const instructor =
    reservation?.instructor ?? instructorFromSchedule ?? instructorFromUsers ?? passedCoach;
  // The facility instructor roster carries a reliably-populated profileImage —
  // prefer it over whatever the reservation's own user join returned.
  const clubInstructorInfo = instructor
    ? clubInstructors.get(
        Number(instructor.userId ?? instructor.id ?? instructorId),
      )
    : undefined;
  const isLesson =
    (item as any)?.isLesson ||
    instructorId != null ||
    !!instructorFromUsers ||
    !!passedCoach;
  const instructorName = formatFullName({
    firstName: clubInstructorInfo?.firstName ?? instructor?.firstName,
    lastName: clubInstructorInfo?.lastName ?? instructor?.lastName,
    name: instructor?.name,
  });
  const instructorProfileImage =
    clubInstructorInfo?.profileImage || instructor?.profileImage;

  const instructorUserId =
    instructorId ?? instructor?.userId ?? instructor?.id ?? passedCoach?.userId;
  const players = allUsers.filter(
    (p: any) =>
      Number(p.userId) !== Number(owner?.id) &&
      Number(p.userId) !== Number(instructorUserId),
  );
  const guests = (fetchedDetail?.guests ?? []).filter((g: any) =>
    formatFullName(g),
  );
  const description = String(reservation?.description ?? '').trim();
  const rentals = useMemo(
    () =>
      (reservation?.supplements ?? []).filter((x: any) => Number(x?.count) > 0),
    [reservation],
  );

  const totalHours = Math.max(
    moment(item.item?.endTime).diff(moment(item.item?.startTime), 'minutes') / 60,
    0,
  );

  const {
    amount,
    payment,
    courtAmount,
    rentalAmount,
    instructorAmount,
    taxAmount,
    taxIncluded,
  } = useMemo(() => {
    // Refund/payout rows point back at the charge they reverse - only the
    // original charges make up the displayed breakdown (same rule as web's
    // ReservationDetailDrawer).
    const chargeRows = (reservation?.payments ?? []).filter(
      (p: any) => p?.originalPaymentId == null,
    );
    const sumRows = (field: string) =>
      chargeRows.reduce((sum: number, p: any) => sum + Number(p?.[field] ?? 0), 0);
    const total = chargeRows.length ? sumRows('amount') : undefined;
    // The API persists courtAmount/rentalAmount/instructorAmount per payment and
    // those are already membership-discounted - only estimate when they're
    // absent (legacy rows, split-payment shares).
    const hasStoredBreakdown =
      chargeRows.length > 0 && chargeRows.every((p: any) => p?.courtAmount != null);

    if (hasStoredBreakdown) {
      return {
        amount: total,
        payment: chargeRows[0],
        courtAmount: sumRows('courtAmount'),
        rentalAmount: sumRows('rentalAmount'),
        instructorAmount: sumRows('instructorAmount'),
        taxAmount: Number(sumRows('taxAmount').toFixed(2)),
        taxIncluded: chargeRows.some((p: any) => !!p?.taxIncluded),
      };
    }

    const estimatedRental = rentals.reduce(
      (sum: number, x: any) =>
        sum + Number(x?.resource?.cost ?? 0) * Number(x?.count ?? 0) * totalHours,
      0,
    );
    const remainder = total == null ? 0 : Math.max(total - estimatedRental, 0);
    const estimatedCourt = isLesson
      ? Math.min(Number(reservation?.resource?.cost ?? 0) * totalHours, remainder)
      : remainder;

    return {
      amount: total,
      payment: chargeRows[0] ?? reservation?.payments?.[0],
      courtAmount: total == null ? undefined : estimatedCourt,
      rentalAmount: estimatedRental,
      instructorAmount:
        total == null || !isLesson ? 0 : Math.max(remainder - estimatedCourt, 0),
      taxAmount: 0,
      taxIncluded: false,
    };
  }, [reservation, rentals, totalHours, isLesson]);

  const isFreeReservation = amount === 0;
  const paidLabel =
    payment?.paid === 1
      ? payment?.type === 1
        ? t('paid_by_cash')
        : payment?.type === 2
        ? t('paid_online')
        : t('paid')
      : null;

  const privateValue = isPrivate ?? Number(reservation?.private) === 1;
  const onTogglePrivate = useCallback(async () => {
    if (isSavingPrivate || !facilityId || !baseReservation?.id) return;
    const next = !privateValue;
    setIsPrivate(next);
    setIsSavingPrivate(true);
    try {
      const res = await updateReservationCourtAction(facilityId, {
        id: baseReservation.id,
        private: next ? 1 : 0,
      } as any);
      // API resolves undefined on any non-2xx - roll the optimistic flip back.
      if (!res) throw new Error('update_reservation_failed');
    } catch (error) {
      setIsPrivate(!next);
      Logger({data: error, code: 'updateReservationCourtAction', toast: false});
      Toast.show({type: 'error', text2: t('something_went_wrong')});
    } finally {
      setIsSavingPrivate(false);
    }
  }, [isSavingPrivate, facilityId, baseReservation?.id, privateValue, t]);
  const courtHiddenUntilCheckin =
    !!hideCourtSelection &&
    courtVisibilityTiming === 'at_checkin' &&
    !reservation?.checkinDate &&
    reservation?.status !== 2;
  const courtName = courtHiddenUntilCheckin
    ? t('assigned_at_checkin')
    : reservation?.resource?.name || t('court_not_assigned');

  const renderPersonRow = (
    key: string | number,
    name: string,
    profileImage?: string | null,
    isBooker?: boolean,
  ) => (
    <View key={key} style={styles.personRow}>
      <View style={styles.personAvatar}>
        {checkImageUri(profileImage ?? undefined) ? (
          <FastImage source={{uri: profileImage!}} style={styles.personImg} />
        ) : (
          <ProfilePlaceholderSvg />
        )}
      </View>
      <Text style={styles.personName} numberOfLines={1}>
        {name}
      </Text>
      {isBooker ? (
        <View style={styles.bookerPill}>
          <Text style={styles.bookerPillText}>{t('booker')}</Text>
        </View>
      ) : null}
    </View>
  );

  function formatTimestamp(startTime: number, endTime: number) {
    const sTime = moment(startTime).format(
      timeFormat === 12 ? 'MMM DD, hh:mm A' : 'MMM DD, HH:mm',
    );
    const eTime = moment(endTime).format(
      timeFormat === 12 ? 'hh:mm A' : 'HH:mm',
    );
    return `${sTime} - ${eTime}`;
  }

  return (
    <View>
      <View style={styles.header}>
        <Text style={styles.title}>{isLesson ? t('lesson') : t('reservation_detail')}</Text>

        <View style={{flex: 1}} />

        <Pressable onPress={onClose} style={{flex: 1, alignItems: 'flex-end'}}>
          <CloseSvg />
        </Pressable>
      </View>

      <View
        style={[
          styles.dateContainer,
          {backgroundColor: item?.colors?.bgColor ?? myColors.loghtBlue},
        ]}>
        <ProgramCalendarSvg color={myColors.middleBlue} />
        <Text style={[styles.dateTxt, {color: item.colors.textColor}]}>
          {formatTimestamp(item.item?.startTime, item.item?.endTime)}
        </Text>
      </View>

      <View style={[styles.row, {flexDirection: langStyle.flexDirection}]}>
        <CourtSvg color={myColors.middleBlue} width={24} height={24} />
        <Text style={styles.baseRowTxt}>{courtName}</Text>
      </View>

      {isLesson && instructorName ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('instructor')}</Text>
          {renderPersonRow('instructor', instructorName, instructorProfileImage)}
        </View>
      ) : null}

      {owner || players.length > 0 ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('players')}</Text>
          {owner
            ? renderPersonRow(
                owner.id ?? 'owner',
                formatFullName(owner),
                owner.profileImage,
                true,
              )
            : null}
          {players.map((p: any) =>
            renderPersonRow(
              p.id ?? p.userId,
              formatFullName(p),
              p.profileImage,
            ),
          )}
        </View>
      ) : null}

      {guests.length > 0 ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('guests')}</Text>
          {guests.map((g: any) =>
            renderPersonRow(`guest-${g.id}`, formatFullName(g)),
          )}
        </View>
      ) : null}

      {description ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('description')}</Text>
          {descriptionTruncated === null ? (
            <Text
              style={[styles.descriptionTxt, styles.descriptionMeasure]}
              onTextLayout={e =>
                setDescriptionTruncated(e.nativeEvent.lines.length > 2)
              }>
              {description}
            </Text>
          ) : null}
          <Text
            style={styles.descriptionTxt}
            numberOfLines={descriptionExpanded ? undefined : 2}>
            {description}
          </Text>
          {descriptionTruncated ? (
            <Pressable
              onPress={() => setDescriptionExpanded(prev => !prev)}
              hitSlop={8}>
              <Text style={styles.descriptionMoreTxt}>
                {descriptionExpanded ? t('less') : t('more')}
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {rentals.length > 0 ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('rentals')}</Text>
          {rentals.map((rental: any, index: number) => {
            const typeId = Number(rental?.resource?.typeId);
            const preset = RentalsData.find(r => r.id === typeId);
            const name = rental?.resource?.name?.trim() || (preset ? t(preset.title) : '');
            return (
              <View
                key={rental?.resourceId ?? index}
                style={[styles.rentalRow, {flexDirection: langStyle.flexDirection}]}>
                <View style={styles.rentalIcon}>{preset?.icon ?? null}</View>
                <Text style={styles.rentalName} numberOfLines={1}>
                  {name}
                </Text>
                <Text style={styles.rentalCount}>x{rental?.count}</Text>
              </View>
            );
          })}
        </View>
      ) : null}

      {amount != null ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t('summary')}</Text>
          <View style={styles.summaryRow}>
            <Text style={styles.baseRowTxt}>{t('court')}:</Text>
            <Text style={styles.baseRowTxt}>${courtAmount?.toFixed(2)}</Text>
          </View>
          {rentals.length > 0 || rentalAmount > 0 ? (
            <View style={styles.summaryRow}>
              <Text style={styles.baseRowTxt}>{t('rental')}:</Text>
              <Text style={styles.baseRowTxt}>${rentalAmount.toFixed(2)}</Text>
            </View>
          ) : null}
          {isLesson || instructorAmount > 0 ? (
            <View style={styles.summaryRow}>
              <Text style={styles.baseRowTxt}>{t('instructor')}:</Text>
              <Text style={styles.baseRowTxt}>${instructorAmount.toFixed(2)}</Text>
            </View>
          ) : null}
          {taxAmount > 0 ? (
            <View style={styles.summaryRow}>
              <Text style={styles.baseRowTxt}>
                {taxIncluded ? t('includes_tax') : t('tax')}:
              </Text>
              <Text style={styles.baseRowTxt}>${taxAmount.toFixed(2)}</Text>
            </View>
          ) : null}
          <View style={styles.summaryRow}>
            <Text style={[styles.baseRowTxt, styles.summaryTotalTxt]}>{t('total')}:</Text>
            <Text style={[styles.baseRowTxt, styles.summaryTotalTxt]}>
              ${amount.toFixed(2)}
            </Text>
          </View>
          {isFreeReservation || paidLabel ? (
            <View style={styles.freePill}>
              <Text style={styles.freePillText}>
                {isFreeReservation ? t('free') : paidLabel}
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}

      {item.canEdit && allowPrivateToggle ? (
        <View
          style={[
            styles.privateRow,
            {flexDirection: langStyle.flexDirection},
          ]}>
          <LockSvg color={myColors.neutral60} width={20} height={20} />
          <Text style={styles.privateLabel}>{t('show_as_private')}</Text>
          <NotificationSwitch
            value={privateValue}
            disabled={isSavingPrivate}
            onValueChange={onTogglePrivate}
          />
        </View>
      ) : null}

      {(() => {
        const now = moment();
        const start = moment(item.item.startTime);
        const end = moment(item.item.endTime);
        // Cancel stays available until half the reservation has elapsed; edit only before start.
        const midpoint = start.clone().add(end.diff(start) / 2, 'milliseconds');
        const isActive = item.item.status == 1 && item.canEdit;
        const canCancel = isActive && now.isBefore(midpoint);
        const canEditReservation = isActive && now.isBefore(start);
        if (!canCancel && !canEditReservation) return null;
        return (
          <View
            style={{
              alignItems: 'center',
              marginVertical: normalize(16),
              justifyContent: 'space-between',
              flexDirection: langStyle.flexDirection,
              gap: normalize(16),
            }}>
            {canCancel ? (
              <Pressable onPress={onCancel} style={styles.cancelContainer}>
                <Text style={styles.cancelTxt}>{isLesson ? t('cancel_lesson') : t('cancel_reservation')}</Text>
              </Pressable>
            ) : null}
            {canEditReservation ? (
              <Pressable onPress={onConfirm} style={styles.editContainer}>
                <Text style={styles.editTxt}>{isLesson ? t('edit_lesson') : t('edit_reservation')}</Text>
              </Pressable>
            ) : null}
          </View>
        );
      })()}
      <View style={{height: 40}} />
    </View>
  );
};

export default ResDetailBottomSheet;

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  body: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: normalize(20),
  },
  title: {
    textAlign: 'center',
    fontFamily: font[700],
    fontSize: normalize(16),
    lineHeight: normalize(24),
    color: myColors.neutral70,
  },
  dateContainer: {
    gap: normalize(8),
    alignItems: 'center',
    flexDirection: 'row',
    height: normalize(48),
    padding: normalize(12),
    marginTop: normalize(8),
    borderRadius: normalize(4),
    marginBottom: normalize(16),
  },
  dateTxt: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.darkBlue,
    lineHeight: normalize(16),
  },
  baseRowTxt: {
    fontFamily: font[600],
    fontSize: normalize(14),
    lineHeight: normalize(16),
    color: myColors.neutral60,
  },
  row: {
    gap: normalize(6),
    alignItems: 'center',
    height: normalize(32),
    marginBottom: normalize(8),
    justifyContent: 'flex-start',
  },
  section: {
    marginTop: normalize(12),
    paddingTop: normalize(12),
    borderTopWidth: 1,
    borderTopColor: myColors.neutral90,
  },
  sectionTitle: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.neutral70,
    marginBottom: normalize(10),
  },
  personRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
    marginBottom: normalize(8),
  },
  personAvatar: {
    width: normalize(28),
    height: normalize(28),
    borderRadius: normalize(14),
    overflow: 'hidden',
    backgroundColor: myColors.neutral90,
    alignItems: 'center',
    justifyContent: 'center',
  },
  personImg: {
    width: normalize(28),
    height: normalize(28),
    borderRadius: normalize(14),
  },
  personName: {
    flex: 1,
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
  bookerPill: {
    backgroundColor: myColors.primary20 ?? '#F2F1FF',
    borderRadius: normalize(4),
    paddingHorizontal: normalize(8),
    paddingVertical: normalize(4),
  },
  bookerPillText: {
    fontFamily: font[600],
    fontSize: normalize(11),
    color: myColors.primary,
  },
  descriptionTxt: {
    fontFamily: font[400],
    fontSize: normalize(14),
    lineHeight: normalize(20),
    color: myColors.neutral60,
  },
  descriptionMeasure: {
    position: 'absolute',
    left: 0,
    right: 0,
    opacity: 0,
    zIndex: -1,
  },
  descriptionMoreTxt: {
    fontFamily: font[600],
    fontSize: normalize(14),
    lineHeight: normalize(20),
    color: myColors.primary,
    marginTop: normalize(4),
  },
  rentalRow: {
    alignItems: 'center',
    gap: normalize(8),
    marginBottom: normalize(8),
  },
  rentalIcon: {
    width: normalize(32),
    height: normalize(32),
    borderRadius: normalize(4),
    backgroundColor: myColors.neutral95,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rentalName: {
    flex: 1,
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.neutral70,
  },
  rentalCount: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.neutral70,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: normalize(4),
  },
  summaryTotalTxt: {
    fontFamily: font[700],
    color: myColors.neutral70,
  },
  freePill: {
    alignSelf: 'flex-start',
    backgroundColor: myColors.success95,
    borderRadius: normalize(4),
    paddingHorizontal: normalize(10),
    paddingVertical: normalize(6),
    marginTop: normalize(8),
  },
  freePillText: {
    fontFamily: font[600],
    fontSize: normalize(12),
    color: myColors.darkGreen,
  },
  privateRow: {
    alignItems: 'center',
    gap: normalize(8),
    marginTop: normalize(12),
    paddingTop: normalize(16),
    borderTopWidth: 1,
    borderTopColor: myColors.neutral90,
  },
  privateLabel: {
    flex: 1,
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.neutral70,
  },
  cancelContainer: {
    flex: 1,
    alignItems: 'center',
    height: normalize(40),
    justifyContent: 'center',
    borderWidth: normalize(1),
    borderRadius: normalize(4),
    borderColor: myColors.error,
  },
  editContainer: {
    alignItems: 'center',
    height: normalize(40),
    width: normalize(156),
    justifyContent: 'center',
    borderWidth: normalize(1),
    borderRadius: normalize(4),
    borderColor: myColors.primary,
  },
  cancelTxt: {
    fontFamily: font[700],
    color: myColors.error,
    fontSize: normalize(14),
    lineHeight: normalize(24),
  },
  editTxt: {
    fontFamily: font[700],
    color: myColors.primary,
    fontSize: normalize(14),
    lineHeight: normalize(24),
  },
});
