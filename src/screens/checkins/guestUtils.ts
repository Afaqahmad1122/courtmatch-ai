import { myColors } from '../../constants/theme';

export type GuestType = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  gender: string;
  dob: string;
  isChild: boolean;
  confirmed: boolean;
  waiverSigned: boolean;
  waiverSignatureBase64?: string;
  waiverToken?: string;
};

export const GUEST_AVATAR_COLORS = [
  { bg: '#CCDCFF', text: '#00319B' },
  { bg: '#EAFFCC', text: '#728509' },
  { bg: myColors.rose100, text: myColors.rose700 },
  { bg: myColors.violet100, text: myColors.violet700 },
];

export const getGuestInitials = (firstName?: string, lastName?: string) =>
  `${firstName?.[0] ?? ''}${lastName?.[0] ?? ''}`.toUpperCase();

export const getGuestAvatarPalette = (firstName?: string) =>
  GUEST_AVATAR_COLORS[(firstName?.charCodeAt(0) || 0) % GUEST_AVATAR_COLORS.length];

export const buildCheckinGuests = (guests: GuestType[]) =>
  guests.map(g => {
    const firstName = g.firstName.trim();
    const lastName = g.lastName.trim();
    return {
      name: `${firstName} ${lastName}`.trim(),
      firstName,
      lastName,
      email: g.email.trim() || undefined,
      phone: g.phone.trim() || undefined,
      gender: g.gender,
      dob: g.dob || undefined,
      isChild: g.isChild,
      waiverSignatureBase64: g.waiverSignatureBase64,
    };
  });

const toPositiveCount = (value: unknown) => {
  const n = Math.floor(Number(value));
  return Number.isFinite(n) && n > 0 ? n : 0;
};

export const getGuestLimit = ({
  allowGuest,
  maxGuest,
  guestMaxLimit,
  passCount,
}: {
  allowGuest?: unknown;
  maxGuest?: unknown;
  guestMaxLimit?: unknown;
  passCount?: unknown;
}) =>
  Number(allowGuest) === 1
    ? Math.max(toPositiveCount(maxGuest ?? guestMaxLimit), toPositiveCount(passCount))
    : 0;

const GUEST_PHONE_CHARS = /^\+?[\d\s().-]+$/;

export const isValidGuestPhone = (phone?: string) => {
  const value = phone?.trim();
  if (!value) return true;
  const digits = value.replace(/\D/g, '').length;
  return GUEST_PHONE_CHARS.test(value) && digits >= 7 && digits <= 15;
};

const RESERVATION_GUEST_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RESERVATION_GUEST_PHONE = /^\+?[\d\s\-().]{7,}$/;

export const isValidReservationGuestEmail = (email?: string) =>
  RESERVATION_GUEST_EMAIL.test(email ?? '');

export const isValidReservationGuestPhone = (phone?: string) =>
  RESERVATION_GUEST_PHONE.test(phone ?? '') && (phone ?? '').replace(/\D/g, '').length >= 7;

export type ReservationGuestErrors = {
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
};

export const getReservationGuestErrors = (g: {
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
}): ReservationGuestErrors => ({
  firstName: g.firstName?.trim() ? undefined : 'first_name_required',
  lastName: g.lastName?.trim() ? undefined : 'last_name_required',
  email: !g.email
    ? 'email_required'
    : isValidReservationGuestEmail(g.email)
    ? undefined
    : 'email_not_valid',
  phone: !g.phone?.trim() || isValidReservationGuestPhone(g.phone.trim()) ? undefined : 'invalid_inputs',
});

export const isReservationGuestComplete = (g: Parameters<typeof getReservationGuestErrors>[0]) =>
  Object.values(getReservationGuestErrors(g)).every(error => !error);

export const FACILITY_MEMBER_EMAIL_MESSAGE = 'This email is already a member of the facility.';
export const DUPLICATE_GUEST_EMAIL_MESSAGE = 'This email is already added as a guest.';

export const normalizeGuestEmail = (email?: string) => (email ?? '').trim().toLowerCase();

export const getGuestEmailConflict = (
  guest: Pick<GuestType, 'id' | 'email'>,
  guests: Pick<GuestType, 'id' | 'email'>[],
  ownEmail?: string,
) => {
  const email = normalizeGuestEmail(guest.email);
  if (!email) return undefined;
  if (email === normalizeGuestEmail(ownEmail)) return FACILITY_MEMBER_EMAIL_MESSAGE;
  return guests.some(g => g.id !== guest.id && normalizeGuestEmail(g.email) === email)
    ? DUPLICATE_GUEST_EMAIL_MESSAGE
    : undefined;
};

export const upsertAt = <T,>(list: T[], index: number | null, item: T): T[] =>
  index === null || index < 0 || index >= list.length
    ? [...list, item]
    : list.map((existing, i) => (i === index ? item : existing));
