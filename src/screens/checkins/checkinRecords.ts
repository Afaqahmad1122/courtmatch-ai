import moment from 'moment';

type CheckinRecord = {
  userId?: number;
  eventId?: number | null;
  createdAt?: number | string;
  guests?: unknown[];
};

export const mergeCheckinsByMember = <T extends CheckinRecord>(records: T[]): T[] => {
  const merged = new Map<string, T>();
  const standalone: T[] = [];
  records.forEach(record => {
    if (record.userId == null || record.eventId) {
      standalone.push(record);
      return;
    }
    const key = `${record.userId}|${moment.unix(Number(record.createdAt)).format('YYYY-MM-DD')}`;
    const existing = merged.get(key);
    if (!existing) {
      merged.set(key, record);
      return;
    }
    const [base, other] =
      Number(record.createdAt) < Number(existing.createdAt) ? [record, existing] : [existing, record];
    merged.set(key, { ...base, guests: [...(base.guests ?? []), ...(other.guests ?? [])] });
  });
  return [...merged.values(), ...standalone].sort((a, b) => Number(b.createdAt) - Number(a.createdAt));
};
