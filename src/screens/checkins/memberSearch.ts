export const MIN_SERVER_SEARCH_LENGTH = 3;

type SearchableMember = {
  firstName?: string | null;
  lastName?: string | null;
  email?: string | null;
  memberId?: string | number | null;
};

const tokenize = (raw: string) =>
  (raw ?? '').toLocaleLowerCase().split(/\s+/).filter(Boolean);

export const getServerSearchTerm = (raw: string) => {
  const tokens = (raw ?? '')
    .replace(/[%*\\]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  if (!tokens.length) return '';
  const longest = tokens.reduce((a, b) => (b.length > a.length ? b : a));
  if (longest.length >= MIN_SERVER_SEARCH_LENGTH) return longest;
  const joined = tokens.join(' ');
  return joined.length >= MIN_SERVER_SEARCH_LENGTH ? joined : '';
};

export const matchesMemberSearch = (raw: string, member?: SearchableMember) => {
  const tokens = tokenize(raw);
  if (!tokens.length) return true;
  if (!member) return false;
  const first = (member.firstName ?? '').toLocaleLowerCase();
  const last = (member.lastName ?? '').toLocaleLowerCase();
  const fields = [
    first,
    last,
    `${first} ${last}`.trim(),
    (member.email ?? '').toLocaleLowerCase(),
    String(member.memberId ?? '').toLocaleLowerCase(),
  ];
  return tokens.every(token => fields.some(field => field.includes(token)));
};
