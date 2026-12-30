export const getGenderMismatch = (
  eventGenderCode?: string | number | null,
  userGender?: {code?: string} | string | null,
): 'M' | 'F' | null => {
  if (eventGenderCode !== 'M' && eventGenderCode !== 'F') return null;
  const userCode =
    typeof userGender === 'string' ? userGender : userGender?.code ?? '';
  if (!userCode) return null;
  return userCode === eventGenderCode ? null : eventGenderCode;
};
