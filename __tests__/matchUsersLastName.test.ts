/** The matches list pipeline must carry lastName so avatars can render initials. */
jest.mock('@react-navigation/native', () => ({DefaultTheme: {colors: {}}}));

import {addUserInfoToData, addUserProfileImageToData} from '../src/utils/functions';

const events: any = {
  config: {
    userInfo: [
      {id: 2, firstName: 'Chintu', lastName: 'Chauhan', profileImage: ''},
      {id: 3, firstName: 'Jay', lastName: null, profileImage: ''},
    ],
  },
  data: [{id: 1, userId: 2, userEvents: [{userId: 2}, {userId: 3}, {userId: 99}], instructors: []}],
};

describe('match users carry lastName', () => {
  it('addUserProfileImageToData puts firstName and lastName on users', () => {
    const [item]: any = addUserProfileImageToData(events);
    expect(item.users[0]).toMatchObject({userId: 2, firstName: 'Chintu', lastName: 'Chauhan'});
    expect(item.users[1]).toMatchObject({userId: 3, firstName: 'Jay', lastName: null});
    expect(item.users[2]).toMatchObject({userId: 99, firstName: '', lastName: ''});
  });

  it('addUserInfoToData keeps lastName on userEvents and preserves users', () => {
    const result = addUserProfileImageToData(events);
    const [item]: any = addUserInfoToData({
      events: {...events, data: result},
      clubInfo: {} as any,
      sportsLevel: [],
    });
    expect(item.userEvents[0]).toMatchObject({userId: 2, firstName: 'Chintu', lastName: 'Chauhan'});
    expect(item.userEvents[2]).toMatchObject({userId: 99, lastName: ''});
    expect(item.users[0].lastName).toBe('Chauhan');
  });
});
