import React, {memo, useCallback, useEffect, useMemo, useState} from 'react';
import {ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import Modal from 'react-native-modal';
import FastImage from '@d11/react-native-fast-image';
import {useTranslation} from 'react-i18next';
import {CloseSvg, TickSvg} from '../assets/icons';
import ProfilePlaceholder from './ProfilePlaceholder';
import font from '../constants/font.style';
import {myColors} from '../constants/theme';
import {normalize} from '../utils/responsive';
import {useAppSelector} from '../redux/hooks';
import {getMembershipMembersAction} from '../services/V1/actions';
import type {FamilyPeopleById} from '../hooks/useFamilyWaiverGate';

interface FamilyEnrollModalProps {
  visible: boolean;
  onClose: () => void;
  membershipId: number | null;
  onContinue: (userIds: number[], people: FamilyPeopleById) => void;
  enrolledUserIds?: number[];
}

type PersonRow = {
  userId: number;
  name: string;
  profileImage?: string;
  isSelf?: boolean;
  info?: any;
};

const fullName = (u: any) => `${u?.firstName ?? ''} ${u?.lastName ?? ''}`.trim();

const PersonItem = memo(function PersonItem({
  person,
  selected,
  enrolled,
  onToggle,
}: {
  person: PersonRow;
  selected: boolean;
  enrolled: boolean;
  onToggle: (userId: number) => void;
}) {
  const {t} = useTranslation();
  return (
    <Pressable
      style={[styles.row, enrolled && styles.rowDisabled]}
      disabled={enrolled}
      onPress={() => onToggle(person.userId)}>
      <View style={[styles.selectBox, selected && styles.selectBoxChecked]}>
        {selected ? <TickSvg color={myColors.white} /> : null}
      </View>
      {person.profileImage ? (
        <FastImage style={styles.avatar} source={{uri: person.profileImage}} />
      ) : (
        <View style={[styles.avatar, styles.avatarPlaceholder]}>
          <ProfilePlaceholder width={normalize(24)} height={normalize(24)} />
        </View>
      )}
      <Text style={styles.name} numberOfLines={1}>
        {person.name || t('me')}
        {person.isSelf ? <Text style={styles.suffix}> ({t('me')})</Text> : null}
        {enrolled ? <Text style={styles.suffix}> - {t('enrolled')}</Text> : null}
      </Text>
    </Pressable>
  );
});

export default function FamilyEnrollModal({
  visible,
  onClose,
  membershipId,
  onContinue,
  enrolledUserIds = [],
}: FamilyEnrollModalProps) {
  const {t} = useTranslation();
  const {userInfo} = useAppSelector(state => state.userReducer);
  const [members, setMembers] = useState<PersonRow[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  const selfId = Number(userInfo?.userId);
  const enrolledSet = useMemo(
    () => new Set(enrolledUserIds.map(id => Number(id))),
    [enrolledUserIds],
  );

  useEffect(() => {
    if (!visible) {
      return;
    }
    setSelectedIds(enrolledSet.has(selfId) ? [] : [selfId]);
    if (!membershipId) {
      setMembers([]);
      return;
    }
    let cancelled = false;
    setIsLoading(true);
    getMembershipMembersAction({membershipId})
      .then((res: any) => {
        if (cancelled) {
          return;
        }
        const rows = res?.data ?? [];
        const infoById = new Map((res?.config?.userInfo ?? []).map((u: any) => [u.id, u]));
        setMembers(
          rows
            .filter((r: any) => Number(r.userId) !== selfId)
            .map((r: any) => {
              const info: any = infoById.get(r.userId);
              return {
                userId: Number(r.userId),
                name: fullName(info) || r.name || '',
                profileImage: info?.profileImage,
                info: info ? {...info, memberType: r.memberType} : info,
              };
            }),
        );
      })
      .catch(() => {
        if (!cancelled) {
          setMembers([]);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, membershipId, selfId]);

  const toggle = useCallback((userId: number) => {
    setSelectedIds(prev =>
      prev.includes(userId) ? prev.filter(id => id !== userId) : [...prev, userId],
    );
  }, []);

  const selfRow = useMemo<PersonRow>(
    () => ({
      userId: selfId,
      name: fullName(userInfo),
      profileImage: userInfo?.profileImage,
      isSelf: true,
    }),
    [selfId, userInfo],
  );

  const handleContinue = () => {
    const people: FamilyPeopleById = {};
    members.forEach(m => {
      if (selectedIds.includes(m.userId) && m.info) {
        people[m.userId] = m.info;
      }
    });
    onContinue(selectedIds, people);
  };

  return (
    <Modal
      useNativeDriver
      animationInTiming={300}
      animationOutTiming={300}
      animationIn="slideInUp"
      animationOut="slideOutDown"
      isVisible={visible}
      onBackdropPress={onClose}
      style={styles.modalWrapper}>
      <View style={styles.container}>
        <View style={styles.handle} />
        <View style={styles.header}>
          <Text style={styles.title}>{t('enroll')}</Text>
          <Pressable onPress={onClose} hitSlop={8} style={styles.closeBtn}>
            <CloseSvg width={normalize(20)} height={normalize(20)} />
          </Pressable>
        </View>

        {isLoading ? (
          <View style={styles.loader}>
            <ActivityIndicator color={myColors.primary} />
          </View>
        ) : (
          <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
            <PersonItem
              person={selfRow}
              selected={selectedIds.includes(selfId)}
              enrolled={enrolledSet.has(selfId)}
              onToggle={toggle}
            />
            {members.map(m => (
              <PersonItem
                key={m.userId}
                person={m}
                selected={selectedIds.includes(m.userId)}
                enrolled={enrolledSet.has(m.userId)}
                onToggle={toggle}
              />
            ))}
          </ScrollView>
        )}

        <View style={styles.actions}>
          <Pressable onPress={onClose} style={styles.cancelBtn} hitSlop={8}>
            <Text style={styles.cancelTxt}>{t('cancel')}</Text>
          </Pressable>
          <Pressable
            onPress={handleContinue}
            disabled={selectedIds.length === 0 || isLoading}
            style={[
              styles.continueBtn,
              (selectedIds.length === 0 || isLoading) && styles.continueBtnDisabled,
            ]}>
            <Text style={styles.continueTxt}>{t('continue_to_checkout')}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalWrapper: {margin: 0, justifyContent: 'flex-end'},
  container: {
    width: '100%',
    maxHeight: '80%',
    backgroundColor: myColors.white,
    borderTopLeftRadius: normalize(24),
    borderTopRightRadius: normalize(24),
    paddingTop: normalize(12),
    paddingBottom: normalize(28),
    paddingHorizontal: normalize(16),
  },
  handle: {
    width: normalize(64),
    height: normalize(4),
    borderRadius: normalize(2),
    backgroundColor: myColors.neutral80,
    alignSelf: 'center',
    marginBottom: normalize(16),
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: normalize(12),
  },
  title: {
    fontFamily: font[700],
    fontSize: normalize(18),
    color: myColors.neutral40,
    flexShrink: 1,
  },
  closeBtn: {
    width: normalize(28),
    height: normalize(28),
    borderRadius: normalize(14),
    alignItems: 'center',
    justifyContent: 'center',
  },
  loader: {paddingVertical: normalize(32), alignItems: 'center'},
  list: {flexGrow: 0},
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(12),
    paddingVertical: normalize(10),
  },
  rowDisabled: {opacity: 0.5},
  selectBox: {
    width: normalize(24),
    height: normalize(24),
    borderRadius: normalize(6),
    borderWidth: normalize(1.5),
    borderColor: myColors.neutral90,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectBoxChecked: {
    backgroundColor: myColors.primary,
    borderColor: myColors.primary,
  },
  avatar: {
    width: normalize(40),
    height: normalize(40),
    borderRadius: normalize(20),
  },
  avatarPlaceholder: {
    backgroundColor: myColors.neutral95,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  name: {
    flex: 1,
    fontFamily: font[500],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
  suffix: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: myColors.neutral60,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(12),
    marginTop: normalize(16),
  },
  cancelBtn: {
    flex: 1,
    height: normalize(48),
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelTxt: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.primary,
  },
  continueBtn: {
    flex: 2,
    height: normalize(48),
    backgroundColor: myColors.primary,
    borderRadius: normalize(8),
    alignItems: 'center',
    justifyContent: 'center',
  },
  continueBtnDisabled: {opacity: 0.5},
  continueTxt: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.white,
  },
});
