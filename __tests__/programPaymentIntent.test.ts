/** Program enrollment payment sheet params: only a usable paymentIntent yields params, optional fields normalise to null. */
import {getProgramPaymentSheetParams} from '../src/utils/programPaymentIntent';

describe('getProgramPaymentSheetParams', () => {
  it('returns all params from a full app:true response', () => {
    expect(
      getProgramPaymentSheetParams({
        data: {paymentIntent: 'pi_secret', ephemeralKey: 'ek_1', customer: 'cus_1'},
      }),
    ).toEqual({paymentIntent: 'pi_secret', ephemeralKey: 'ek_1', customer: 'cus_1'});
  });

  it('allows a missing customer and ephemeral key', () => {
    expect(getProgramPaymentSheetParams({data: {paymentIntent: 'pi_secret'}})).toEqual({
      paymentIntent: 'pi_secret',
      ephemeralKey: null,
      customer: null,
    });
    expect(
      getProgramPaymentSheetParams({
        data: {paymentIntent: 'pi_secret', ephemeralKey: null, customer: ''},
      }),
    ).toEqual({paymentIntent: 'pi_secret', ephemeralKey: null, customer: null});
  });

  it('ignores non-string customer and ephemeral key values', () => {
    expect(
      getProgramPaymentSheetParams({
        data: {paymentIntent: 'pi_secret', ephemeralKey: 5, customer: {id: 'x'}},
      }),
    ).toEqual({paymentIntent: 'pi_secret', ephemeralKey: null, customer: null});
  });

  it('returns null for unusable responses so callers show an error', () => {
    expect(getProgramPaymentSheetParams(undefined)).toBeNull();
    expect(getProgramPaymentSheetParams(null)).toBeNull();
    expect(getProgramPaymentSheetParams(false)).toBeNull();
    expect(getProgramPaymentSheetParams({})).toBeNull();
    expect(getProgramPaymentSheetParams({data: null})).toBeNull();
    expect(getProgramPaymentSheetParams({data: true})).toBeNull();
    expect(getProgramPaymentSheetParams({data: {cardPaid: true}})).toBeNull();
    expect(getProgramPaymentSheetParams({data: {message: 'Card failed'}})).toBeNull();
    expect(getProgramPaymentSheetParams({data: {paymentIntent: ''}})).toBeNull();
    expect(getProgramPaymentSheetParams({data: {paymentIntent: 123}})).toBeNull();
    expect(getProgramPaymentSheetParams({data: {paymentIntent: null}})).toBeNull();
  });
});
