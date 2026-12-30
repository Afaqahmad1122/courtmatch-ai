/** Guest payload cleanup and one-row-per-member merge of the check-in records created by scan + guests submit. */
import moment from 'moment';

jest.mock('@react-navigation/native', () => ({DefaultTheme: {colors: {}}}));

import {mergeCheckinsByMember} from '../src/screens/checkins/checkinRecords';
import {buildCheckinGuests, GuestType} from '../src/screens/checkins/guestUtils';

const at = (day: string, time: string) => moment(`${day} ${time}`, 'YYYY-MM-DD HH:mm').unix();

describe('buildCheckinGuests', () => {
  const guest: GuestType = {
    id: 'local-1',
    firstName: ' Jo ',
    lastName: ' Doe ',
    email: ' a@x.com ',
    phone: ' 555 ',
    gender: 'M',
    dob: '',
    isChild: false,
    confirmed: true,
    waiverSigned: true,
    waiverToken: 'secret-jwt',
    waiverSignatureBase64: 'sig',
  };

  it('keeps only submitted guest details and adds the display name', () => {
    expect(buildCheckinGuests([guest])).toEqual([
      {
        name: 'Jo Doe',
        firstName: 'Jo',
        lastName: 'Doe',
        email: 'a@x.com',
        phone: '555',
        gender: 'M',
        dob: undefined,
        isChild: false,
        waiverSignatureBase64: 'sig',
      },
    ]);
  });

  it('never leaks local ids, flags or the waiver token', () => {
    const out = JSON.stringify(buildCheckinGuests([guest]));
    ['local-1', 'secret-jwt', 'confirmed', 'waiverSigned', 'waiverToken'].forEach(x => expect(out).not.toContain(x));
  });

  it('keeps one entry per guest in order and drops empty email and phone', () => {
    const out = buildCheckinGuests([guest, {...guest, id: 'b', firstName: 'Al', lastName: 'Ray', email: ' ', phone: ''}]);
    expect(out.map(g => g.name)).toEqual(['Jo Doe', 'Al Ray']);
    expect(out[1].email).toBeUndefined();
    expect(out[1].phone).toBeUndefined();
  });
});

describe('mergeCheckinsByMember', () => {
  const day = '2026-10-15';

  it('merges the scan record and the guests record of the same member into one row with the guests', () => {
    const scan = {_id: 'a', userId: 1, createdAt: at(day, '09:00'), guests: []};
    const withGuests = {_id: 'b', userId: 1, createdAt: at(day, '09:01'), guests: [{name: 'Jo Doe'}]};
    const out = mergeCheckinsByMember([withGuests, scan]);
    expect(out).toHaveLength(1);
    expect(out[0]._id).toBe('a');
    expect(out[0].createdAt).toBe(scan.createdAt);
    expect(out[0].guests).toEqual([{name: 'Jo Doe'}]);
  });

  it('does not attach guests of one member to another member', () => {
    const out = mergeCheckinsByMember([
      {_id: 'a', userId: 1, createdAt: at(day, '09:00'), guests: []},
      {_id: 'b', userId: 2, createdAt: at(day, '09:02'), guests: [{name: 'Jo Doe'}]},
      {_id: 'c', userId: 1, createdAt: at(day, '09:03'), guests: [{name: 'Al Ray'}]},
    ]);
    expect(out).toHaveLength(2);
    expect(out.find(x => x.userId === 1)?.guests).toEqual([{name: 'Al Ray'}]);
    expect(out.find(x => x.userId === 2)?.guests).toEqual([{name: 'Jo Doe'}]);
  });

  it('keeps different days separate', () => {
    const out = mergeCheckinsByMember([
      {_id: 'a', userId: 1, createdAt: at('2026-10-14', '09:00'), guests: []},
      {_id: 'b', userId: 1, createdAt: at(day, '09:00'), guests: []},
    ]);
    expect(out).toHaveLength(2);
  });

  it('keeps event check-ins and records without a user untouched', () => {
    const out = mergeCheckinsByMember([
      {_id: 'a', userId: 1, eventId: 5, createdAt: at(day, '09:00'), guests: []},
      {_id: 'b', userId: 1, eventId: 5, createdAt: at(day, '09:01'), guests: []},
      {_id: 'c', createdAt: at(day, '09:02'), guests: [{name: 'Walk In'}]},
      {_id: 'd', createdAt: at(day, '09:03'), guests: []},
    ]);
    expect(out).toHaveLength(4);
  });

  it('keeps the newest first and does not lose a record without guests', () => {
    const out = mergeCheckinsByMember([
      {_id: 'b', userId: 2, createdAt: at(day, '11:00')},
      {_id: 'a', userId: 1, createdAt: at(day, '10:00'), guests: undefined},
    ]);
    expect(out.map(x => x._id)).toEqual(['b', 'a']);
  });

  it('handles an empty list', () => {
    expect(mergeCheckinsByMember([])).toEqual([]);
  });
});
