import { useMemo } from 'react';
import moment from 'moment';
import { Pressable, StyleSheet, View } from 'react-native';
import TitleText from './TitleText';
import Input from './TextInput';
import ProfilePlaceholder from './ProfilePlaceholder';
import { ShieldSvg } from '../assets/icons';
import { myColors } from '../constants/theme';
import { normalize } from '../utils/responsive';
import {
  ChatMode,
  FamilyPermissionSettings,
  chatModeLabel,
} from '../screens/profile/familyPermissions';

export interface FamilyContact {
  userId: number;
  name: string;
}

export interface FamilyChatRequest {
  id: string;
  targetUserId: number | null;
  targetName: string | null;
  createdAt?: string;
}

export interface ChatPerson {
  userId: number;
  name: string;
  subtitle?: string;
}

interface Props {
  firstName: string;
  settings: FamilyPermissionSettings;
  contacts: FamilyContact[];
  knownPeople?: ChatPerson[];
  searchResults?: ChatPerson[];
  search: string;
  onSearchChange: (value: string) => void;
  requests?: FamilyChatRequest[];
  onResolveRequest?: (id: string, approve: boolean) => void;
  onChange: (patch: Partial<FamilyPermissionSettings>) => void;
}

const ago = (value?: string) => {
  if (!value) return '';
  const mins = Math.max(0, moment().diff(moment(value), 'minutes'));
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  return hours < 24 ? `${hours}h ago` : `${Math.floor(hours / 24)}d ago`;
};

const Row = ({
  person,
  note,
  children,
}: {
  person: ChatPerson;
  note?: string;
  children: React.ReactNode;
}) => (
  <View style={styles.row}>
    <View style={styles.rowLeft}>
      <View style={styles.avatar}>
        <ProfilePlaceholder width={normalize(22)} height={normalize(22)} />
      </View>
      <View style={{ flex: 1 }}>
        <TitleText color={myColors.neutral30} weight={700} size={14} numberOfLines={1}>
          {person.name}
          {note ? ` (${note})` : ''}
        </TitleText>
        <TitleText color={myColors.neutral60} size={12}>
          {person.subtitle || 'Club Member'}
        </TitleText>
      </View>
    </View>
    <View style={styles.rowActions}>{children}</View>
  </View>
);

const FamilyChatAccessPanel = ({
  firstName,
  settings,
  contacts,
  knownPeople = [],
  searchResults = [],
  search,
  onSearchChange,
  requests = [],
  onResolveRequest,
  onChange,
}: Props) => {
  const mode: ChatMode = settings.chat;

  const people = useMemo(() => {
    const map = new Map<number, ChatPerson>();
    contacts.forEach(c => map.set(c.userId, { userId: c.userId, name: c.name, subtitle: 'Family Member' }));
    knownPeople.forEach(p => map.set(p.userId, { ...map.get(p.userId), ...p }));
    searchResults.forEach(p => map.set(p.userId, { ...map.get(p.userId), ...p }));
    requests.forEach(r => {
      if (r.targetUserId && !map.has(r.targetUserId)) {
        map.set(r.targetUserId, { userId: r.targetUserId, name: r.targetName || 'Member' });
      }
    });
    return map;
  }, [contacts, knownPeople, searchResults, requests]);

  const personOf = (id: number): ChatPerson => people.get(id) ?? { userId: id, name: `Member ${id}` };
  const allowed = settings.chatMembers;
  const requestedIds = new Set(requests.map(r => r.targetUserId));
  const query = search.trim().toLowerCase();
  const candidates = searchResults.filter(p => !allowed.includes(p.userId) && !requestedIds.has(p.userId));

  const setAllowed = (id: number, on: boolean) =>
    onChange({ chatMembers: on ? [...allowed, id] : allowed.filter(x => x !== id) });

  const resolve = (r: FamilyChatRequest, approve: boolean) => {
    onResolveRequest?.(r.id, approve);
    if (approve && r.targetUserId && mode === 'selected' && !allowed.includes(r.targetUserId)) {
      setAllowed(r.targetUserId, true);
    }
  };

  const unrestricted = mode === 'unrestricted';

  return (
    <View>
      <View style={[styles.banner, unrestricted ? styles.bannerOk : styles.bannerInfo]}>
        <ShieldSvg width={normalize(18)} height={normalize(18)} />
        <TitleText color={myColors.neutral30} size={13} numberOfLines={0} style={{ flex: 1 }}>
          {unrestricted ? (
            <>
              <TitleText color={myColors.neutral30} size={13} weight={700}>
                {firstName}
              </TitleText>
              {' can message anyone on CourtMatch.'}
            </>
          ) : (
            <>
              {'Chat is set to '}
              <TitleText color={myColors.neutral30} size={13} weight={700}>
                {chatModeLabel[mode]}
              </TitleText>
              {' in the Permissions tab.'}
            </>
          )}
        </TitleText>
      </View>

      {mode === 'selected' || requests.length > 0 ? (
        <View style={{ marginTop: normalize(16) }}>
          <TitleText color={myColors.neutral30} weight={700} size={16}>
            Club members &amp; Instructors
          </TitleText>
          {mode === 'selected' ? (
            <Input
              value={search}
              onChangeText={onSearchChange}
              placeholder="Search and add instructors and members"
              containerStyle={{ marginTop: normalize(12) }}
            />
          ) : null}
          <View style={{ gap: normalize(12), marginTop: normalize(12) }}>
            {mode === 'selected'
              ? candidates.map(p => (
                  <Row key={`c-${p.userId}`} person={p}>
                    <Pressable style={styles.allowBtn} onPress={() => setAllowed(p.userId, true)}>
                      <TitleText color={myColors.primary} weight={700} size={13}>
                        Allow
                      </TitleText>
                    </Pressable>
                  </Row>
                ))
              : null}
            {requests.map(r => (
              <Row
                key={r.id}
                person={personOf(r.targetUserId ?? 0)}
                note={`Requested ${ago(r.createdAt)}`}>
                <Pressable style={styles.declineBtn} onPress={() => resolve(r, false)}>
                  <TitleText color={myColors.error} weight={700} size={16}>
                    {'✕'}
                  </TitleText>
                </Pressable>
                <Pressable style={styles.approveBtn} onPress={() => resolve(r, true)}>
                  <TitleText color="#21A67A" weight={700} size={16}>
                    {'✓'}
                  </TitleText>
                </Pressable>
              </Row>
            ))}
            {mode === 'selected'
              ? allowed
                  .filter(id => !query || personOf(id).name.toLowerCase().includes(query))
                  .map(id => (
                    <Row key={`a-${id}`} person={personOf(id)}>
                      <Pressable style={styles.blockBtn} onPress={() => setAllowed(id, false)}>
                        <TitleText color={myColors.error} weight={700} size={13}>
                          Block
                        </TitleText>
                      </Pressable>
                    </Row>
                  ))
              : null}
            {mode === 'selected' && !candidates.length && !allowed.length && !requests.length ? (
              <TitleText color={myColors.neutral60} size={13} numberOfLines={0}>
                {`Search to add members and instructors ${firstName} can message.`}
              </TitleText>
            ) : null}
          </View>
        </View>
      ) : null}
    </View>
  );
};

export default FamilyChatAccessPanel;

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
    borderRadius: normalize(8),
    padding: normalize(12),
  },
  bannerOk: { backgroundColor: '#F3FBF8', borderWidth: 1, borderColor: '#CDEFE3' },
  bannerInfo: { backgroundColor: myColors.toastInfoBg },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: normalize(12),
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(8),
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(10),
  },
  rowLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: normalize(12) },
  rowActions: { flexDirection: 'row', alignItems: 'center', gap: normalize(8) },
  avatar: {
    width: normalize(40),
    height: normalize(40),
    borderRadius: normalize(20),
    backgroundColor: myColors.neutral95,
    alignItems: 'center',
    justifyContent: 'center',
  },
  allowBtn: {
    height: normalize(32),
    paddingHorizontal: normalize(16),
    borderRadius: normalize(4),
    borderWidth: 1,
    borderColor: myColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  blockBtn: {
    height: normalize(32),
    paddingHorizontal: normalize(16),
    borderRadius: normalize(4),
    borderWidth: 1,
    borderColor: myColors.error,
    alignItems: 'center',
    justifyContent: 'center',
  },
  declineBtn: {
    height: normalize(32),
    width: normalize(44),
    borderRadius: normalize(4),
    backgroundColor: '#FCEEEE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  approveBtn: {
    height: normalize(32),
    width: normalize(44),
    borderRadius: normalize(4),
    backgroundColor: '#DDF3EC',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
