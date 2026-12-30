import {useEffect, useReducer} from 'react';
import moment from 'moment';

const MAX_TIMEOUT_MS = 2147483647;

export const isCheckinWindowOpen = (
  startTime: moment.MomentInput,
  leadTimeMinutes: number,
  now: moment.Moment = moment(),
) => {
  if (startTime == null) return true;
  const opensAt = moment(startTime).subtract(leadTimeMinutes, 'minutes');
  if (!opensAt.isValid()) return true;
  return !now.isBefore(opensAt);
};

export const useCheckinWindowOpen = (
  startTime: moment.MomentInput,
  leadTimeMinutes: number,
) => {
  const [tick, bump] = useReducer((n: number) => n + 1, 0);
  const open = isCheckinWindowOpen(startTime, leadTimeMinutes);

  useEffect(() => {
    if (open || startTime == null) return;
    const remaining = moment(startTime)
      .subtract(leadTimeMinutes, 'minutes')
      .diff(moment());
    const id = setTimeout(bump, Math.min(Math.max(remaining, 0), MAX_TIMEOUT_MS));
    return () => clearTimeout(id);
  }, [open, startTime, leadTimeMinutes, tick]);

  return open;
};
