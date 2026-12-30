jest.mock('@react-navigation/native', () => ({DefaultTheme: {colors: {}}}));

import {
  getReservationGuestErrors,
  isReservationGuestComplete,
  isValidReservationGuestEmail,
  isValidReservationGuestPhone,
} from '../src/screens/checkins/guestUtils';

const valid = {firstName: 'Jack', lastName: 'Ma', email: 'jckma@yahoo.com', phone: '8175551234'};

describe('getReservationGuestErrors', () => {
  it('has no errors for a complete guest', () => {
    expect(Object.values(getReservationGuestErrors(valid)).every(e => !e)).toBe(true);
    expect(isReservationGuestComplete(valid)).toBe(true);
  });

  it('flags every empty required field', () => {
    expect(getReservationGuestErrors({firstName: '', lastName: '', email: '', phone: ''})).toEqual({
      firstName: 'first_name_required',
      lastName: 'last_name_required',
      email: 'email_required',
      phone: undefined,
    });
  });

  it('treats the phone as optional but still validates it when given', () => {
    expect(isReservationGuestComplete({...valid, phone: ''})).toBe(true);
    expect(isReservationGuestComplete({...valid, phone: '   '})).toBe(true);
    expect(isReservationGuestComplete({...valid, phone: undefined})).toBe(true);
    expect(getReservationGuestErrors({...valid, phone: '123'}).phone).toBe('invalid_inputs');
    expect(isReservationGuestComplete({...valid, phone: ' 8175551234 '})).toBe(true);
  });

  it('treats whitespace-only names as empty', () => {
    const errors = getReservationGuestErrors({...valid, firstName: '   ', lastName: '\t'});
    expect(errors.firstName).toBe('first_name_required');
    expect(errors.lastName).toBe('last_name_required');
  });

  it('treats missing fields as empty', () => {
    expect(isReservationGuestComplete({})).toBe(false);
    expect(getReservationGuestErrors({}).email).toBe('email_required');
  });

  it('flags an invalid email and an invalid phone separately from empty ones', () => {
    expect(getReservationGuestErrors({...valid, email: 'jckma@yahoo'}).email).toBe('email_not_valid');
    expect(getReservationGuestErrors({...valid, phone: '123'}).phone).toBe('invalid_inputs');
    expect(isReservationGuestComplete({...valid, email: 'bad'})).toBe(false);
    expect(isReservationGuestComplete({...valid, phone: 'abc'})).toBe(false);
  });
});

describe('guest email and phone validators', () => {
  it.each(['a@b.co', 'first.last@club.org'])('accepts email %p', e => {
    expect(isValidReservationGuestEmail(e)).toBe(true);
  });

  it.each(['', 'a', 'a@b', 'a b@c.com', '@c.com', undefined])('rejects email %p', e => {
    expect(isValidReservationGuestEmail(e as any)).toBe(false);
  });

  it.each(['8175551234', '+1 (817) 555-1234', '817-555-1234'])('accepts phone %p', p => {
    expect(isValidReservationGuestPhone(p)).toBe(true);
  });

  it.each(['', '12345', 'abcdefgh', '       ', '-------', undefined])('rejects phone %p', p => {
    expect(isValidReservationGuestPhone(p as any)).toBe(false);
  });
});
