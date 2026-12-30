const PASS_REQUIRED_MODE = 1;

export const canAddGuests = (allowGuest: unknown, passCount: unknown): boolean => {
  if (Number(allowGuest) !== PASS_REQUIRED_MODE) return true;
  if (passCount === null || passCount === undefined || passCount === '') return true;
  const count = Number(passCount);
  return !Number.isFinite(count) || count > 0;
};
