export const filterRentalsForCourt = <T extends {linked?: {id: number}[]}>(
  rentals: T[],
  courtId?: number | string | null,
): T[] =>
  rentals.filter(
    r => !courtId || !r.linked?.length || r.linked.some(l => l.id == courtId),
  );

export const findEditInstructor = ({
  item,
  isLesson,
  clubInstructors,
}: {
  item: any;
  isLesson: boolean;
  clubInstructors: {has: (id: number) => boolean};
}) => {
  if (!item || !isLesson) return null;
  const instructorId =
    item.instructorMemberId ??
    item.instructor?.id ??
    item.scheduling?.memberId ??
    item.segment?.scheduling?.memberId;
  return (
    (item.users ?? []).find(
      (u: any) =>
        Number(u?.userId) !== Number(item.userId) &&
        ((instructorId != null && Number(u?.userId) === Number(instructorId)) ||
          clubInstructors.has(Number(u?.userId)) ||
          Number(u?.isCoach) === 1),
    ) ?? null
  );
};

export type EditPaymentPlan = {
  mode: 'direct' | 'split' | 'interactive';
  fields: Record<string, any>;
};

export const planEditPayment = ({
  payment,
  delta,
  selectedCard,
  useCredit,
  creditBalance,
}: {
  payment: number;
  delta: number;
  selectedCard?: {stripeCustomerId: string; stripePaymentMethodId: string} | null;
  useCredit: boolean;
  creditBalance: number;
}): EditPaymentPlan => {
  if (payment !== 2) return {mode: 'direct', fields: {paymentType: payment}};
  const fields: Record<string, any> = selectedCard
    ? {
        stripeCustomerId: selectedCard.stripeCustomerId,
        stripePaymentMethodId: selectedCard.stripePaymentMethodId,
      }
    : {};
  if (delta <= 0.01) return {mode: 'direct', fields};
  if (useCredit && creditBalance >= delta) {
    return {mode: 'direct', fields: {...fields, useCredit: true}};
  }
  if (selectedCard) return {mode: 'direct', fields};
  if (useCredit && creditBalance > 0) return {mode: 'split', fields};
  return {mode: 'interactive', fields};
};

export const isEditingLessonItem = (item: any, isLesson: boolean): boolean =>
  !!item &&
  (isLesson || (item.schedulingId ?? item.segmentId) != null);

export const shouldShowGatedSlots = ({
  hideCourtPicker,
  item,
  isLesson,
}: {
  hideCourtPicker: boolean;
  item: any;
  isLesson: boolean;
}): boolean => hideCourtPicker && !isEditingLessonItem(item, isLesson);

export const withoutInstructorPlayer = <T extends {id?: number | string}>(
  players: T[],
  instructor: {userId?: number | string} | null,
): T[] =>
  instructor && players.some(p => Number(p.id) === Number(instructor.userId))
    ? players.filter(p => Number(p.id) !== Number(instructor.userId))
    : players;

export const reservationChargeTotal = (
  payments?: {amount?: number | string | null; originalPaymentId?: number | null}[] | null,
): number | undefined => {
  const charges = (payments ?? []).filter(p => p?.originalPaymentId == null);
  if (!charges.length) return payments?.[0]?.amount == null ? undefined : Number(payments[0].amount);
  if (charges.every(p => p?.amount == null)) return undefined;
  return Number(charges.reduce((sum, p) => sum + Number(p?.amount ?? 0), 0).toFixed(2));
};
