export type WaiverChannel = 'sms' | 'email';

export type DeliveryToast = { type: 'success' | 'error'; text2: string };

const CHANNEL_LABEL: Record<WaiverChannel, string> = { sms: 'SMS', email: 'email' };

const serverMessage = (err: any): string => {
  const raw = err?.response?.data?.message ?? err?.message;
  const text = Array.isArray(raw) ? raw.join(', ') : raw;
  return typeof text === 'string' && text.trim() && !/^Request failed with status code/i.test(text)
    ? text.trim()
    : '';
};

export const getGuestWaiverDeliveryToast = (
  channel: WaiverChannel,
  guestFirstName: string | undefined,
  outcome: { res?: { success?: boolean; status?: string } | null; err?: any },
): DeliveryToast => {
  const name = guestFirstName?.trim() || 'the guest';
  if (outcome.err === undefined && outcome.res?.success) {
    return {
      type: 'success',
      text2:
        outcome.res.status === 'resent'
          ? `Waiver link resent to ${name}.`
          : `Waiver link sent to ${name}.`,
    };
  }
  return {
    type: 'error',
    text2:
      serverMessage(outcome.err) ||
      `Failed to send waiver ${CHANNEL_LABEL[channel]}. Please try again.`,
  };
};
