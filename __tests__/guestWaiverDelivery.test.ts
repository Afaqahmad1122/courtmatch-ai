/** Toast content for sending a guest waiver by SMS or email across success, resend, server error and empty-response cases. */
import {getGuestWaiverDeliveryToast} from '../src/screens/checkins/guestWaiverDelivery';

describe('getGuestWaiverDeliveryToast', () => {
  it('success toast names the guest', () => {
    expect(getGuestWaiverDeliveryToast('email', 'David', {res: {success: true}})).toEqual({
      type: 'success',
      text2: 'Waiver link sent to David.',
    });
  });

  it('resent status shows the resent wording', () => {
    expect(getGuestWaiverDeliveryToast('sms', 'David', {res: {success: true, status: 'resent'}}).text2).toBe(
      'Waiver link resent to David.',
    );
  });

  it('any other success status still reads as sent', () => {
    expect(getGuestWaiverDeliveryToast('email', 'David', {res: {success: true, status: 'already_sent'}}).text2).toBe(
      'Waiver link sent to David.',
    );
  });

  it('falls back to "the guest" when the first name is missing or blank', () => {
    expect(getGuestWaiverDeliveryToast('email', undefined, {res: {success: true}}).text2).toBe('Waiver link sent to the guest.');
    expect(getGuestWaiverDeliveryToast('email', '   ', {res: {success: true}}).text2).toBe('Waiver link sent to the guest.');
  });

  it('shows a channel-specific error for an undefined response (non-200 swallowed by API)', () => {
    expect(getGuestWaiverDeliveryToast('email', 'David', {res: undefined})).toEqual({
      type: 'error',
      text2: 'Failed to send waiver email. Please try again.',
    });
    expect(getGuestWaiverDeliveryToast('sms', 'David', {res: null}).text2).toBe('Failed to send waiver SMS. Please try again.');
  });

  it('shows an error when success is false', () => {
    expect(getGuestWaiverDeliveryToast('email', 'David', {res: {success: false}}).type).toBe('error');
  });

  it('surfaces the server message from a rejected request', () => {
    const err = {response: {data: {message: 'Email required for email delivery'}}};
    expect(getGuestWaiverDeliveryToast('email', 'David', {err})).toEqual({
      type: 'error',
      text2: 'Email required for email delivery',
    });
  });

  it('joins an array of validation messages', () => {
    const err = {response: {data: {message: ['email must be an email', 'name is required']}}};
    expect(getGuestWaiverDeliveryToast('email', 'David', {err}).text2).toBe('email must be an email, name is required');
  });

  it('uses the generic message for a bare axios status error', () => {
    const err = {message: 'Request failed with status code 500'};
    expect(getGuestWaiverDeliveryToast('email', 'David', {err}).text2).toBe('Failed to send waiver email. Please try again.');
  });

  it('keeps a network error message', () => {
    expect(getGuestWaiverDeliveryToast('email', 'David', {err: {message: 'Network Error'}}).text2).toBe('Network Error');
  });

  it('uses the generic message for empty, non-string or unknown errors', () => {
    expect(getGuestWaiverDeliveryToast('email', 'David', {err: {}}).text2).toBe('Failed to send waiver email. Please try again.');
    expect(getGuestWaiverDeliveryToast('email', 'David', {err: null}).text2).toBe('Failed to send waiver email. Please try again.');
    expect(getGuestWaiverDeliveryToast('email', 'David', {err: {response: {data: {message: 42}}}}).text2).toBe(
      'Failed to send waiver email. Please try again.',
    );
    expect(getGuestWaiverDeliveryToast('email', 'David', {err: {response: {data: {message: '  '}}}}).text2).toBe(
      'Failed to send waiver email. Please try again.',
    );
  });

  it('an error always wins over a response', () => {
    expect(getGuestWaiverDeliveryToast('email', 'David', {res: {success: true}, err: new Error('boom')}).type).toBe('error');
  });
});
