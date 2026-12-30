import {isInstructorRole, mapInstructorSearchResults} from '../src/utils/instructorRole';

const search = (users: any[], members: any[]) => ({config: {userInfo: users}, data: members});

describe('isInstructorRole', () => {
  it.each([9, 13, '9', '13'])('accepts %p', role => expect(isInstructorRole(role)).toBe(true));
  it.each([4, 8, 1, 0, null, undefined, '', 'x', NaN])('rejects %p', role =>
    expect(isInstructorRole(role)).toBe(false),
  );
});

describe('mapInstructorSearchResults', () => {
  it('includes instructor (9) and admin-instructor (13) like web', () => {
    const res = search(
      [{id: 1, name: 'Jacob'}, {id: 2, name: 'Ins'}, {id: 3, name: 'Admin'}, {id: 4, name: 'Member'}],
      [{userId: 1, roleId: 13}, {userId: 2, roleId: 9}, {userId: 3, roleId: 4}, {userId: 4, roleId: 1}],
    );
    expect(mapInstructorSearchResults(res).map(u => u.name)).toEqual(['Jacob', 'Ins']);
  });

  it('keeps user fields and attaches roleId', () => {
    const [u] = mapInstructorSearchResults(
      search([{id: 1, name: 'Jacob', profileImage: 'x'}], [{userId: 1, roleId: 13}]),
    );
    expect(u).toEqual({id: 1, name: 'Jacob', profileImage: 'x', roleId: 13});
  });

  it('drops users with no matching member row', () => {
    expect(mapInstructorSearchResults(search([{id: 1}], [{userId: 2, roleId: 9}]))).toEqual([]);
  });

  it.each([undefined, null, {}, {config: {}}, {data: []}, {config: {userInfo: []}, data: []}])(
    'returns [] for empty or malformed response %p',
    res => expect(mapInstructorSearchResults(res)).toEqual([]),
  );

  it('does not mutate the response', () => {
    const res = search([{id: 1}], [{userId: 1, roleId: 13}]);
    const snapshot = JSON.stringify(res);
    mapInstructorSearchResults(res);
    expect(JSON.stringify(res)).toBe(snapshot);
  });
});
