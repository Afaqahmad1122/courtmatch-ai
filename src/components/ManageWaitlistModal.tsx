import React, {useCallback, useEffect, useState} from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import FastImage from '@d11/react-native-fast-image';
import moment from 'moment';
import {useTranslation} from 'react-i18next';
import Toast from 'react-native-toast-message';
import {toastConfig} from '../utils/toastConfig';
import {normalize} from '../utils/responsive';
import {myColors} from '../constants/theme';
import font from '../constants/font.style';
import {CloseSvg, CrossSvg} from '../assets/icons';
import ProfilePlaceholder from './ProfilePlaceholder';
import Button from './Button';
import TitleText from './TitleText';
import ConfirmModal from './ConfirmModal';
import {
  acceptFromWaitlistAction,
  getEventWaitlistAction,
  removeFromWaitlistAction,
  getResourceWaitlistAction,
  acceptResourceWaitlistAction,
  removeFromResourceWaitlistAction,
  joinResourceWaitlistAction,
  getFacilityMembersSearchAction,
} from '../services/V1/actions';
import AddPlayers from './AddPlayers';
import {useAppSelector} from '../redux/hooks';

interface WaitlistRow {
  id: number;
  userId: number;
  firstName?: string;
  lastName?: string;
  profileImage?: string;
  status?: string;
  rank?: number;
  claimExpiresAt?: number | string | null;
}

interface Props {
  visible: boolean;
  eventId?: number;
  // When set, the modal manages a rental resource's waitlist instead of an event's.
  resourceId?: number;
  onClose: () => void;
  onChanged?: () => void;
}


const getErrorMessage = (e: any, fallback: string) =>
  e?.message ||
  e?.response?.data?.message ||
  e?.errors?.error ||
  e?.error ||
  fallback;

// A request superseded by a newer identical one (axios.ts's de-dupe/cancel
// logic) is not a real failure — don't show it as an error toast.
const isCanceledError = (e: any) =>
  e?.code === 'ERR_CANCELED' || e?.name === 'CanceledError' || e?.message === 'canceled';


const toDeadlineMs = (deadline?: string | number | null): number | null => {
  if (deadline == null) return null;
  if (typeof deadline === 'string') {
    const parsed = Date.parse(deadline);
    return Number.isFinite(parsed) ? parsed : null;
  }
  const num = Number(deadline);
  if (!Number.isFinite(num)) return null;
  return num > 9999999999 ? num : num * 1000;
};

const normalizeRows = (res: any): WaitlistRow[] => {
  const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
  
  const userInfoMap: Record<number, any> = {};
  (res?.config?.userInfo ?? []).forEach((u: any) => {
    userInfoMap[u.id] = u;
  });
  return list.map((row: any) => {
    const uid = row.userId ?? row.user?.id ?? row.id;
    const info = row.user ?? userInfoMap[uid] ?? {};
    // Admin "accept" (event or resource) never sets `confirmed` - it only opens a claim
    // window (`claimDeadline`) and the member must claim it themselves. Events also carry
    // a computed `waitlistStatus` ('waiting' | 'accepted' | 'waiver_pending'). Derive the
    // "offer sent" state from claimDeadline/waitlistStatus, not confirmed, or an accepted
    // row keeps rendering as plain "Waiting" with both buttons.
    const hasOpenOffer =
      row.claimDeadline != null ||
      row.waitlistStatus === 'accepted' ||
      row.waitlistStatus === 'waiver_pending';
    return {
      id: row.id ?? uid,
      userId: uid,
      firstName: row.firstName ?? info.firstName,
      lastName: row.lastName ?? info.lastName,
      profileImage: row.profileImage ?? info.profileImage,
      status: row.status ?? (hasOpenOffer || row.confirmed === 1 ? 'selected' : 'waiting'),
      rank: row.waitlistRank,
      claimExpiresAt: row.claimExpiresAt ?? row.claimDeadline ?? null,
    };
  });
};

export default function ManageWaitlistModal({
  visible,
  eventId,
  resourceId,
  onClose,
  onChanged,
}: Props) {
  const {t} = useTranslation();
  const insets = useSafeAreaInsets();
  const {clubInfo} = useAppSelector(state => state.clubReducer);
  const isResource = resourceId != null;
  const [rows, setRows] = useState<WaitlistRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  
  const load = useCallback(async (opts?: {silent?: boolean}) => {
    if (!eventId && !resourceId) return;
    const silent = !!opts?.silent;
    if (!silent) setLoading(true);
    try {
      const res = isResource
        ? await getResourceWaitlistAction(resourceId!)
        : await getEventWaitlistAction(eventId!);
      setRows(res ? normalizeRows(res) : []);
    } catch (e: any) {
      console.log('[ManageWaitlist] load error:', e?.message, e);
      if (isCanceledError(e)) return;
      if (!silent) setRows([]);
      Toast.show({type: 'error', text2: getErrorMessage(e, t('error_occurred') || 'An error occurred')});
    } finally {
      if (!silent) setLoading(false);
    }
  }, [eventId, resourceId, isResource, t]);

  useEffect(() => {
    if (visible) load();
  }, [visible, load]);

  const handleAccept = async (row: WaitlistRow) => {
    if ((!eventId && !resourceId) || busyId) return;
    setBusyId(row.userId);
    try {
      const res = isResource
        ? await acceptResourceWaitlistAction({resourceId: resourceId!, userId: row.userId})
        : await acceptFromWaitlistAction({eventId: eventId!, userId: row.userId});
      if (res) {
        Toast.show({
          type: 'success',
          text2: t('waitlist_offer_sent') || 'Spot offered — waiting for them to claim it',
        });
        load({silent: true});
        onChanged?.();
      } else {
        Toast.show({type: 'error', text2: t('error_occurred') || 'An error occurred'});
      }
    } catch (e: any) {
      console.log('[ManageWaitlist] accept error:', e?.message, e);
      if (!isCanceledError(e)) {
        Toast.show({type: 'error', text2: getErrorMessage(e, t('error_occurred') || 'An error occurred')});
      }
    } finally {
      setBusyId(null);
    }
  };

  const [removeTarget, setRemoveTarget] = useState<WaitlistRow | null>(null);

  const handleRemove = (row: WaitlistRow) => {
    if (!eventId && !resourceId) return;
    setRemoveTarget(row);
  };

  const confirmRemove = async () => {
    const row = removeTarget;
    setRemoveTarget(null);
    if (!row) return;
    setBusyId(row.userId);
    try {
      const res = isResource
        ? await removeFromResourceWaitlistAction(resourceId!, row.userId)
        : await removeFromWaitlistAction({eventId: eventId!, userId: row.userId});
      if (res) {
        setRows(prev => prev.filter(r => r.userId !== row.userId));
        onChanged?.();
        Toast.show({
          type: 'success',
          text2: t('removed_from_waitlist') || 'Removed from the waitlist',
        });
      } else {
        Toast.show({
          type: 'error',
          text2: t('error_occurred') || 'An error occurred',
        });
      }
    } catch (e: any) {
      if (!isCanceledError(e)) {
        Toast.show({
          type: 'error',
          text2: getErrorMessage(e, t('error_occurred') || 'An error occurred'),
        });
      }
    } finally {
      setBusyId(null);
    }
  };

  const loadMembers = async (query: string, signal: AbortSignal) => {
    if (!clubInfo?.id) return [];
    const facilityMember = await getFacilityMembersSearchAction({
      clubId: clubInfo.id,
      query,
      signal,
    });
    if (facilityMember?.config) {
      const userInfoMap: Record<number, any> = {};
      (facilityMember.config.userInfo ?? []).forEach((u: any) => {
        userInfoMap[u.id] = u;
      });
      return (facilityMember.data ?? [])
        .filter((x: any) => !rows.some(r => r.userId === (x.userId ?? x.id)))
        .map((x: any) => {
          const uid = x.userId ?? x.id;
          const display = userInfoMap[uid] ?? {};
          return {...display, ...x, id: uid};
        });
    }
    return [];
  };

  const handleAddMember = async (item: any) => {
    if (!resourceId || busyId) return;
    const userId = item.id ?? item.userId;
    setBusyId(userId);
    try {
      const res = await joinResourceWaitlistAction({resourceId, userId, autoBook: false});
      if (res) {
        Toast.show({type: 'success', text2: t('added_to_waitlist') || 'Added to the waitlist'});
        load({silent: true});
        onChanged?.();
      } else {
        Toast.show({type: 'error', text2: t('error_occurred') || 'An error occurred'});
      }
    } catch (e: any) {
      if (!isCanceledError(e)) {
        Toast.show({type: 'error', text2: getErrorMessage(e, t('error_occurred') || 'An error occurred')});
      }
    } finally {
      setBusyId(null);
    }
  };

  const renderItem = ({item, index}: {item: WaitlistRow; index: number}) => {
    const name = [item.firstName, item.lastName].filter(Boolean).join(' ') || '—';
    const isSelected =
      item.status === 'selected' || item.status === 'Selected' || item.status === 'confirmed';
    const isBusy = busyId === item.userId;
    return (
      <View style={styles.row}>
        {isResource && (
          <View style={styles.positionBadge}>
            <Text style={styles.positionBadgeTxt}>{item.rank ?? index + 1}</Text>
          </View>
        )}
        {item.profileImage ? (
          <FastImage style={styles.avatar} source={{uri: item.profileImage}} />
        ) : (
          <ProfilePlaceholder width={normalize(36)} height={normalize(36)} />
        )}
        <View style={styles.rowInfo}>
          <Text style={styles.rowName} numberOfLines={1}>
            {name}
          </Text>
          {isResource && !isSelected ? (
            <View style={styles.waitingBadge}>
              <Text style={styles.waitingBadgeTxt}>{t('waiting') || 'Waiting'}</Text>
            </View>
          ) : null}
          {isSelected ? (
            <Text style={styles.rowStatus}>
              {toDeadlineMs(item.claimExpiresAt) != null
                ? `${t('offer_sent') || 'Offer sent'} · ${moment(
                    toDeadlineMs(item.claimExpiresAt),
                  ).fromNow()}`
                : t('offer_sent') || 'Offer sent'}
            </Text>
          ) : null}
        </View>
        {isBusy ? (
          <ActivityIndicator color={myColors.primary} />
        ) : (
          <View style={styles.rowActions}>
            <Pressable
              style={styles.removeBtn}
              onPress={() => handleRemove(item)}
              hitSlop={{top: 8, bottom: 8, left: 8, right: 8}}>
              <CrossSvg width={normalize(18)} height={normalize(18)} color="#A81F18" />
            </Pressable>
            {!isSelected && (
              <Pressable
                style={styles.acceptBtn}
                onPress={() => handleAccept(item)}
                hitSlop={{top: 8, bottom: 8, left: 8, right: 8}}>
                <Text style={styles.acceptBtnTxt}>✓</Text>
              </Pressable>
            )}
          </View>
        )}
      </View>
    );
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={[styles.container, {paddingTop: insets.top + normalize(16)}]}>
        <View style={styles.header}>
          <TitleText style={styles.title}>{t('manage_waitlist') || 'Manage Waitlist'}</TitleText>
          <Pressable onPress={onClose}>
            <CloseSvg />
          </Pressable>
        </View>

        {isResource && (
          <View style={styles.addMemberSection}>
            <AddPlayers
              selectedItems={[]}
              onPressRemove={() => {}}
              onSelect={handleAddMember}
              search={loadMembers}
              checkMembership={async () => true}
            />
          </View>
        )}

        {loading ? (
          <ActivityIndicator color={myColors.primary} style={{marginTop: 24}} />
        ) : (
          <FlatList
            data={rows}
            keyExtractor={r => String(r.userId)}
            renderItem={({item, index}) => renderItem({item, index})}
            contentContainerStyle={styles.listContent}
            ListEmptyComponent={
              <Text style={styles.empty}>
                {t('no_waitlist_players') || 'No players on the waitlist'}
              </Text>
            }
          />
        )}

        <View style={styles.footer}>
          <Button title={t('close') || 'Close'} onPress={onClose} />
        </View>
      </View>

      {/* Only mount while visible - an always-mounted Toast here would outrank
          the app-root Toast even while this modal is closed, since react-native-toast-message
          routes show() to whichever <Toast/> mounted last. */}
      {visible && <Toast config={toastConfig} props={{host: 'waitlist-modal'}} />}

      <ConfirmModal
        visible={!!removeTarget}
        title={t('remove') || 'Remove'}
        message={(t('remove_from_waitlist_confirm') || 'Remove {name} from the waitlist?').replace(
          '{name}',
          [removeTarget?.firstName, removeTarget?.lastName].filter(Boolean).join(' ') ||
            'this player',
        )}
        cancelLabel={t('cancel') || 'Cancel'}
        confirmLabel={t('remove') || 'Remove'}
        onCancel={() => setRemoveTarget(null)}
        onConfirm={confirmRemove}
      />
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: myColors.white,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: normalize(16),
    paddingBottom: normalize(16),
    borderBottomWidth: 1,
    borderBottomColor: '#EAEAEB',
  },
  title: {
    fontSize: normalize(18),
    fontFamily: font[700],
    color: myColors.neutral40,
  },
  listContent: {
    padding: normalize(16),
    flexGrow: 1,
  },
  addMemberSection: {
    paddingHorizontal: normalize(16),
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: normalize(10),
    borderBottomWidth: 1,
    borderBottomColor: '#F2F2F3',
  },
  avatar: {
    width: normalize(36),
    height: normalize(36),
    borderRadius: normalize(18),
  },
  positionBadge: {
    width: normalize(24),
    height: normalize(24),
    borderRadius: normalize(12),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: myColors.success95,
    marginRight: normalize(10),
  },
  positionBadgeTxt: {
    fontSize: normalize(12),
    fontFamily: font[700],
    color: myColors.success40,
  },
  waitingBadge: {
    alignSelf: 'flex-start',
    marginTop: normalize(4),
    paddingHorizontal: normalize(8),
    paddingVertical: normalize(2),
    borderRadius: normalize(4),
    backgroundColor: '#FEF9C3',
  },
  waitingBadgeTxt: {
    fontSize: normalize(11),
    fontFamily: font[600],
    color: '#854D0E',
  },
  rowInfo: {
    flex: 1,
    marginLeft: normalize(10),
  },
  rowName: {
    fontSize: normalize(14),
    fontFamily: font[600],
    color: myColors.neutral40,
  },
  rowStatus: {
    fontSize: normalize(12),
    fontFamily: font[400],
    color: myColors.neutral60,
    marginTop: normalize(2),
  },
  rowActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(12),
  },
  acceptBtn: {
    width: normalize(48),
    height: normalize(48),
    borderRadius: normalize(6),
    backgroundColor: '#D9F7EF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  acceptBtnTxt: {
    color: '#155846',
    fontSize: normalize(18),
    fontWeight: '700',
  },
  removeBtn: {
    width: normalize(48),
    height: normalize(48),
    borderRadius: normalize(6),
    backgroundColor: '#FDE3E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: {
    textAlign: 'center',
    color: myColors.neutral60,
    fontFamily: font[400],
    marginTop: normalize(24),
  },
  footer: {
    padding: normalize(16),
  },
});
