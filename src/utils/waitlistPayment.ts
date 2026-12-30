export type WaitlistClaimPayment = {
  paymentIntent?: string | null;
  sessionId?: string | null;
  checkoutUrl?: string | null;
  amount?: number | null;
};

// The claim response (from claimEventWaitlistSpot on the backend) nests the
// payment fields under a single `payment` object - read from there directly
// rather than scanning the whole response, so a same-named field elsewhere in
// the payload (e.g. a top-level `amount`) can never be picked up by mistake.
export const getClaimPayment = (
  responseData: unknown,
): WaitlistClaimPayment | null => {
  if (!responseData || typeof responseData !== 'object') return null;
  const body = responseData as Record<string, unknown>;
  const payment = (body.payment ?? body) as Record<string, unknown>;
  if (!payment || typeof payment !== 'object') return null;

  const paymentIntent =
    typeof payment.paymentIntent === 'string' ? payment.paymentIntent : null;
  const sessionId =
    typeof payment.sessionId === 'string' ? payment.sessionId : null;
  const checkoutUrl =
    typeof payment.checkoutUrl === 'string' ? payment.checkoutUrl : null;
  const amount = payment.amount ?? body.amount;

  if (!paymentIntent && !sessionId && !checkoutUrl) return null;

  return {
    paymentIntent,
    sessionId,
    checkoutUrl,
    amount: Number.isFinite(Number(amount)) ? Number(amount) : null,
  };
};
