export type ProgramPaymentSheetParams = {
  customer: string | null;
  ephemeralKey: string | null;
  paymentIntent: string;
};

/** Extracts payment sheet params from a PUT /payment (app: true) response; null when no usable intent. */
export const getProgramPaymentSheetParams = (res: any): ProgramPaymentSheetParams | null => {
  const data = res?.data;
  const paymentIntent = data?.paymentIntent;
  if (typeof paymentIntent !== 'string' || !paymentIntent) {
    return null;
  }
  return {
    customer: typeof data.customer === 'string' && data.customer ? data.customer : null,
    ephemeralKey:
      typeof data.ephemeralKey === 'string' && data.ephemeralKey ? data.ephemeralKey : null,
    paymentIntent,
  };
};
