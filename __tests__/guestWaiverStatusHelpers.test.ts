/** Token extraction and signed-guest matching for guest waiver status updates. */
import {extractWaiverToken, findSignedGuest, getPendingWaiverTokens} from '../src/screens/checkins/guestWaiverStatus';

const guest = (over: any = {}) => ({
  id: 'g1',
  firstName: 'Jo',
  lastName: 'Doe',
  email: '',
  phone: '',
  gender: '',
  dob: '',
  isChild: false,
  confirmed: true,
  waiverSigned: false,
  ...over,
});

describe('extractWaiverToken', () => {
  it('reads the token query parameter', () => {
    expect(extractWaiverToken('https://courtmatch.ai/checkin/guest-waiver/?token=abc.def-123')).toBe('abc.def-123');
    expect(extractWaiverToken('https://x/y?a=1&token=zzz&b=2')).toBe('zzz');
    expect(extractWaiverToken('https://x/y?token=zzz#frag')).toBe('zzz');
  });

  it('decodes encoded tokens and survives malformed encoding', () => {
    expect(extractWaiverToken('https://x/?token=a%2Fb')).toBe('a/b');
    expect(extractWaiverToken('https://x/?token=%E0%A4%A')).toBe('%E0%A4%A');
  });

  it('returns an empty string for missing or invalid input', () => {
    for (const v of [undefined, null, '', 'https://x/y', 'https://x/?other=1', 42 as any]) {
      expect(extractWaiverToken(v as any)).toBe('');
    }
  });
});

describe('findSignedGuest', () => {
  it('matches by token first', () => {
    const a = guest({id: 'a', waiverToken: 'tA'});
    const b = guest({id: 'b', waiverToken: 'tB'});
    expect(findSignedGuest([a, b], {token: 'tB', guestName: 'Jo Doe'})?.id).toBe('b');
  });

  it('matches a single guest by case-insensitive trimmed name', () => {
    expect(findSignedGuest([guest()], {guestName: '  JO doe '})?.id).toBe('g1');
    expect(findSignedGuest([guest()], {name: 'jo doe'})?.id).toBe('g1');
  });

  it('refuses to guess between guests with the same name', () => {
    expect(findSignedGuest([guest({id: 'a'}), guest({id: 'b'})], {guestName: 'Jo Doe'})).toBeUndefined();
  });

  it('skips guests that are already signed', () => {
    expect(findSignedGuest([guest({waiverSigned: true})], {guestName: 'Jo Doe'})).toBeUndefined();
    const signed = guest({id: 'a', waiverSigned: true});
    const open = guest({id: 'b'});
    expect(findSignedGuest([signed, open], {guestName: 'Jo Doe'})?.id).toBe('b');
  });

  it('rejects events for another club or waiver', () => {
    expect(findSignedGuest([guest()], {guestName: 'Jo Doe', facilityId: 2}, 1)).toBeUndefined();
    expect(findSignedGuest([guest()], {guestName: 'Jo Doe', facilityId: '1'}, 1)?.id).toBe('g1');
    expect(findSignedGuest([guest()], {guestName: 'Jo Doe', waiverId: 9}, 1, 7)).toBeUndefined();
  });

  it('returns nothing for empty or nameless payloads', () => {
    expect(findSignedGuest([guest()], undefined as any)).toBeUndefined();
    expect(findSignedGuest([guest()], {})).toBeUndefined();
    expect(findSignedGuest([guest()], {guestName: '   '})).toBeUndefined();
    expect(findSignedGuest([], {guestName: 'Jo Doe'})).toBeUndefined();
  });

  it('ignores an unknown token and falls back to a unique name', () => {
    expect(findSignedGuest([guest({waiverToken: 'tA'})], {token: 'other', guestName: 'Jo Doe'})?.id).toBe('g1');
    expect(findSignedGuest([guest({waiverToken: 'tA'})], {token: 'other'})).toBeUndefined();
  });
});

describe('getPendingWaiverTokens', () => {
  it('lists only unsigned guests that have a token', () => {
    const list = [
      guest({id: 'a', waiverToken: 'tA'}),
      guest({id: 'b', waiverToken: 'tB', waiverSigned: true}),
      guest({id: 'c'}),
    ];
    expect(getPendingWaiverTokens(list)).toEqual([{id: 'a', token: 'tA'}]);
  });
});
