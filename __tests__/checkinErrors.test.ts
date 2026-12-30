/** Error helpers accept both axios errors and the response body the app's interceptor rejects with. */
import {getCheckinErrorMessage, getCheckinErrorStatus, isAlreadyCheckedInError} from '../src/screens/checkins/checkinErrors';

describe('getCheckinErrorMessage', () => {
  it('reads the message from a response body error', () => {
    expect(getCheckinErrorMessage({status: 500, message: 'Insufficient guest pass'})).toBe('Insufficient guest pass');
  });
  it('reads the message from an axios error', () => {
    expect(getCheckinErrorMessage({response: {data: {message: 'Nope'}}})).toBe('Nope');
  });
  it('joins arrays and trims', () => {
    expect(getCheckinErrorMessage({message: ['a', 'b']})).toBe('a, b');
    expect(getCheckinErrorMessage({message: '  x  '})).toBe('x');
  });
  it('ignores plain Error messages, blanks and non-strings', () => {
    expect(getCheckinErrorMessage(new Error('Network Error'))).toBe('');
    expect(getCheckinErrorMessage({message: '  '})).toBe('');
    expect(getCheckinErrorMessage({message: 5})).toBe('');
    expect(getCheckinErrorMessage(null)).toBe('');
    expect(getCheckinErrorMessage(undefined, 'fb')).toBe('fb');
  });
});

describe('getCheckinErrorStatus / isAlreadyCheckedInError', () => {
  it('reads status from either shape', () => {
    expect(getCheckinErrorStatus({status: 403})).toBe(403);
    expect(getCheckinErrorStatus({errorCode: 500})).toBe(500);
    expect(getCheckinErrorStatus({response: {status: 409, data: {}}})).toBe(409);
    expect(getCheckinErrorStatus(new Error('x'))).toBeUndefined();
    expect(getCheckinErrorStatus(null)).toBeUndefined();
  });
  it('detects already checked in by flag or 409 in either shape', () => {
    expect(isAlreadyCheckedInError({alreadyCheckedIn: true})).toBe(true);
    expect(isAlreadyCheckedInError({status: 409})).toBe(true);
    expect(isAlreadyCheckedInError({response: {status: 409}})).toBe(true);
    expect(isAlreadyCheckedInError({response: {data: {alreadyCheckedIn: true}}})).toBe(true);
    expect(isAlreadyCheckedInError({status: 500, message: 'x'})).toBe(false);
    expect(isAlreadyCheckedInError(new Error('x'))).toBe(false);
    expect(isAlreadyCheckedInError(undefined)).toBe(false);
  });
});
