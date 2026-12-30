import {getWaiverRequiredDeepLink} from '../src/utils/notificationWaiver';

const base = {type: 'waiver', category: 'waiver_required', id: '5', eventId: '42', eventType: 'program'};

describe('getWaiverRequiredDeepLink', () => {
  it('opens the program with the waiver flag for a waiver-required push', () => {
    expect(getWaiverRequiredDeepLink(base)).toBe('courtmatch://program/42?openWaiver=1');
  });

  it('accepts numeric ids and any casing of the event type', () => {
    expect(getWaiverRequiredDeepLink({...base, eventId: 42, eventType: 'PROGRAM'})).toBe(
      'courtmatch://program/42?openWaiver=1',
    );
  });

  it('ignores other notification types and categories', () => {
    expect(getWaiverRequiredDeepLink({...base, type: 'message'})).toBeUndefined();
    expect(getWaiverRequiredDeepLink({...base, category: 'waiver_signed'})).toBeUndefined();
    expect(getWaiverRequiredDeepLink(undefined)).toBeUndefined();
    expect(getWaiverRequiredDeepLink({})).toBeUndefined();
  });

  it('ignores events that are not programs', () => {
    expect(getWaiverRequiredDeepLink({...base, eventType: 'league'})).toBeUndefined();
    expect(getWaiverRequiredDeepLink({...base, eventType: undefined})).toBeUndefined();
  });

  it('rejects missing or malformed event ids so no unsafe link is built', () => {
    ['', undefined, 'abc', '0', '-3', '4.5', '42?x=1', '42/../../x', null].forEach(eventId => {
      expect(getWaiverRequiredDeepLink({...base, eventId})).toBeUndefined();
    });
  });
});
