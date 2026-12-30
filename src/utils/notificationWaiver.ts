type NotificationData = Record<string, unknown> | undefined;

export const getWaiverRequiredDeepLink = (data: NotificationData) => {
  if (data?.type !== 'waiver' || data.category !== 'waiver_required') return undefined;
  if (String(data.eventType ?? '').toLowerCase() !== 'program') return undefined;
  const eventId = Number(data.eventId);
  if (!Number.isInteger(eventId) || eventId <= 0) return undefined;
  return `courtmatch://program/${eventId}?openWaiver=1`;
};
