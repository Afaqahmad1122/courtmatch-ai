/** Check-in cards show the full name and truncate long name/email to a single line. */
import React from 'react';
import {Alert} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';

jest.mock('react-native-css-interop', () => ({createInteropElement: require('react').createElement}));
jest.mock('react-native-css-interop/jsx-runtime', () => require('react/jsx-runtime'));
jest.mock('react-native-css-interop/jsx-dev-runtime', () => require('react/jsx-dev-runtime'));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('@react-navigation/native', () => ({DefaultTheme: {colors: {}}, useNavigation: () => ({navigate: jest.fn()})}));
jest.mock('@d11/react-native-fast-image', () => 'FastImage');
jest.mock('../src/redux/hooks', () => ({useAppSelector: (fn: any) => fn({clubReducer: {clubInfo: {id: 1}}})}));
jest.mock('../src/redux/store', () => ({__esModule: true, default: {getState: jest.fn(), dispatch: jest.fn()}}));
jest.mock('../src/services/V1/axios', () => ({__esModule: true, default: {}, BASE_URL: 'x', PUBLIC_WEB_URL: 'x', WEB_APP_URL: 'x'}));

import CheckinMemberCard from '../src/screens/checkins/CheckinMemberCard';
import CheckinCard from '../src/screens/checkins/CheckinCard';

const texts = (root: ReactTestRenderer.ReactTestRenderer) =>
  root.root.findAll(n => (n.type as any) === 'Text').map(n => ({
    text: [n.props.children].flat().join(''),
    lines: n.props.numberOfLines,
  }));

const renderCard = (Card: any, user: any, item: any = {}) => {
  let r!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    r = ReactTestRenderer.create(
      <Card item={item} user={user} setActiveId={jest.fn()} setShowCheckin={jest.fn()} setIsRefreshing={jest.fn()} />,
    );
  });
  return texts(r);
};

describe.each([
  ['CheckinMemberCard', CheckinMemberCard],
  ['CheckinCard', CheckinCard],
])('%s', (_n, Card) => {
  it('shows first and last name together', () => {
    const out = renderCard(Card, {firstName: 'Baby', lastName: 'Cooper', email: 'a@b.com'});
    expect(out.some(t => t.text === 'Baby Cooper')).toBe(true);
    expect(out.some(t => t.text === 'Baby')).toBe(false);
  });

  it('shows only the first name when last name is empty, null or the string "null"', () => {
    for (const lastName of ['', null, undefined, 'null']) {
      const out = renderCard(Card, {firstName: 'Baby', lastName, email: 'a@b.com'});
      expect(out.some(t => t.text === 'Baby')).toBe(true);
    }
  });

  it('falls back to item.name when there is no user', () => {
    const out = renderCard(Card, undefined, {name: 'Walk In', email: 'w@i.com'});
    expect(out.some(t => t.text === 'Walk In')).toBe(true);
  });

  it('limits a very long name and email to one line so they end with an ellipsis', () => {
    const longName = 'Bartholomew-Maximilian '.repeat(4).trim();
    const longEmail = `${'x'.repeat(80)}@example.com`;
    const out = renderCard(Card, {firstName: longName, lastName: 'Montgomery-Throckmorton', email: longEmail});
    const name = out.find(t => t.text.startsWith('Bartholomew'));
    const email = out.find(t => t.text === longEmail);
    expect(name?.lines).toBe(1);
    expect(email?.lines).toBe(1);
  });
});

describe('CheckinCard guest initials', () => {
  const guestInitials = (guests: any[]) => {
    const out = renderCard(CheckinCard, {firstName: 'Samuel', lastName: 'Jones', email: 'a@b.com'}, {guests});
    return out.map(t => t.text).filter(t => /^[A-Z]{1,2}$/.test(t));
  };

  it('uses the guest name when present', () => {
    expect(guestInitials([{name: 'Jo Doe'}])).toContain('JD');
  });

  it('falls back to first and last name for records saved without a name', () => {
    expect(guestInitials([{firstName: 'Jo', lastName: 'Doe'}, {firstName: 'Al'}])).toEqual(
      expect.arrayContaining(['JD', 'A']),
    );
  });

  it('shows no initials only when the guest has no name at all', () => {
    expect(guestInitials([{phone: '555'}])).toEqual([]);
  });
});

describe('CheckinMemberCard expired membership', () => {
  const NOW = Math.floor(Date.now() / 1000);
  const user = {firstName: 'Samuel', lastName: 'Jones', email: 's@x.com'};
  const mount = (expiration: any, setActiveId = jest.fn(), setShowCheckin = jest.fn()) => {
    let r!: ReactTestRenderer.ReactTestRenderer;
    act(() => {
      r = ReactTestRenderer.create(
        <CheckinMemberCard item={{userId: 1, expiration}} user={user} setActiveId={setActiveId} setShowCheckin={setShowCheckin} />,
      );
    });
    return {r, setActiveId, setShowCheckin, texts: texts(r).map(t => t.text)};
  };
  const press = (r: ReactTestRenderer.ReactTestRenderer) => {
    const btn = r.root.findAll(n => n.props?.title === 'Check-In' && n.props.onPress)[0];
    act(() => btn.props.onPress());
  };
  let alertSpy: jest.SpyInstance;
  beforeEach(() => {
    alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  });
  afterEach(() => alertSpy.mockRestore());

  it('active membership checks in directly without a prompt', () => {
    const {r, setActiveId, setShowCheckin, texts: t} = mount(NOW + 86400 * 30);
    expect(t).not.toContain('Expired');
    press(r);
    expect(alertSpy).not.toHaveBeenCalled();
    expect(setShowCheckin).toHaveBeenCalledWith(true);
    expect(setActiveId).toHaveBeenCalledTimes(1);
  });

  it('no expiration date or an empty one is never treated as expired', () => {
    for (const exp of [undefined, null, '', 0, '0']) {
      const {r, setShowCheckin, texts: t} = mount(exp);
      expect(t).not.toContain('Expired');
      press(r);
      expect(setShowCheckin).toHaveBeenCalledWith(true);
    }
    expect(alertSpy).not.toHaveBeenCalled();
  });

  it('expired membership shows an Expired badge and asks before checking in', () => {
    const {r, setActiveId, setShowCheckin, texts: t} = mount(String(NOW - 86400));
    expect(t).toContain('Expired');
    press(r);
    expect(setShowCheckin).not.toHaveBeenCalled();
    expect(setActiveId).not.toHaveBeenCalled();
    expect(alertSpy).toHaveBeenCalledTimes(1);
    const [title, message, buttons] = alertSpy.mock.calls[0];
    expect(title).toBe('Membership expired');
    expect(message).toContain('Samuel Jones');
    expect(buttons.map((b: any) => b.text)).toEqual(['Cancel', 'Check In Anyway']);
  });

  it('only the explicit override checks the expired member in; cancel does nothing', () => {
    const {r, setActiveId, setShowCheckin} = mount(NOW - 60);
    press(r);
    const buttons = alertSpy.mock.calls[0][2];
    act(() => buttons[0].onPress?.());
    expect(setShowCheckin).not.toHaveBeenCalled();
    act(() => buttons[1].onPress());
    expect(setShowCheckin).toHaveBeenCalledWith(true);
    expect(setActiveId).toHaveBeenCalledWith([{userId: 1, expiration: NOW - 60}, user]);
  });
});
