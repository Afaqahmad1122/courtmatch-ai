export const AVATAR_PALETTE = [
  '#1E3A8A',
  '#4338CA',
  '#6D28D9',
  '#BE185D',
  '#B91C1C',
  '#C2410C',
  '#A16207',
  '#047857',
  '#0F766E',
  '#334155',
];

const cleanPart = (v?: string | null) => {
  const s = v == null ? '' : String(v).trim();
  return s && s.toLowerCase() !== 'null' && s.toLowerCase() !== 'undefined' ? s : '';
};

export const getInitials = (firstName?: string | null, lastName?: string | null) => {
  const parts = [cleanPart(firstName), cleanPart(lastName)]
    .join(' ')
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return '';
  const first = Array.from(parts[0])[0];
  if (parts.length === 1) return first.toUpperCase();
  return (first + Array.from(parts[parts.length - 1])[0]).toUpperCase();
};

export const getAvatarColor = (userId?: string | number | null) => {
  const numeric = Number(userId);
  const id = Number.isFinite(numeric)
    ? Math.abs(numeric)
    : String(userId ?? '')
        .split('')
        .reduce((acc, c) => acc + c.charCodeAt(0), 0);
  return AVATAR_PALETTE[Math.floor(id) % AVATAR_PALETTE.length];
};
