import React, {useEffect, useState} from 'react';
import moment from 'moment';
import {useTranslation} from 'react-i18next';
import FastImage from '@d11/react-native-fast-image';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import font from '../constants/font.style';
import {myColors} from '../constants/theme';
import {normalize} from '../utils/responsive';
import {checkImageUri} from '../utils/functions';
import {getLeagueAction, getResourcesCourtsAction} from '../services/V1/actions';
import {createChat} from '../services/V1/Chat';
import {useLanguageStyles} from '../constants/golobalStyle';
import ChatsIcon from '../assets/icons/svg/ChatsIcon';
import {
  CloseSvg,
  CourtSvg,
  MoreSvg,
  ProfilePlaceholderSvg,
  ProgramCalendarSvg,
} from '../assets/icons';

interface Props {
  program: any;
  facilityId?: number;
  timeFormat: 12 | 24;
  onClose: () => void;
  onOpenChat: (chatId: string) => void;
  canManage?: boolean;
  onEdit?: () => void;
  onCancel?: () => void;
}

const ProgramDetailBottomSheet: React.FC<Props> = ({
  program,
  facilityId,
  timeFormat,
  onClose,
  onOpenChat,
  canManage,
  onEdit,
  onCancel,
}) => {
  const {t} = useTranslation();
  const langStyle = useLanguageStyles();
  const [detail, setDetail] = useState<any>(program);
  const [userInfoMap, setUserInfoMap] = useState<any[]>([]);
  const [chattingUserId, setChattingUserId] = useState<number | null>(null);
  const [courtResources, setCourtResources] = useState<any[]>([]);
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  useEffect(() => {
    let active = true;
    if (program?.id) {
      getLeagueAction(program.id).then(res => {
        if (active && res?.data?.[0]) {
          setDetail(res.data[0]);
          setUserInfoMap(res.config?.userInfo ?? []);
        }
      });
    }
    return () => {
      active = false;
    };
  }, [program?.id]);

  useEffect(() => {
    if (facilityId) {
      getResourcesCourtsAction({clubId: facilityId}).then(res => {
        if (res?.data) {
          setCourtResources(res.data);
        }
      });
    }
  }, [facilityId]);

  const getUser = (userId: number) =>
    userInfoMap.find((u: any) => u.id === userId);

  const getCourtName = (item: any): string | null => {
    if (item?.resources?.length > 0) {
      return item.resources
        .map((r: any) => courtResources.find((c: any) => c.id === r.resourceId)?.name)
        .filter(Boolean)
        .join(', ');
    }
    if (item?.resourceName) {
      return item.resourceName;
    }
    if (item?.resourceId) {
      return courtResources.find((c: any) => c.id === item.resourceId)?.name ?? null;
    }
    return null;
  };

  const accentColor = program?.colors?.textColor ?? '#C194E9';

  const capacity = detail?.capacity ?? 0;
  const remaining = capacity - (detail?.enrolledCount ?? 0);

  const startMoment = moment(detail?.startDateString ?? detail?.startDate);
  const endMoment = moment(detail?.endDateString ?? detail?.endDate);
  const timeFmt = timeFormat === 12 ? 'hh:mm A' : 'HH:mm';
  const dateTimeLabel = `${startMoment.format('MMM DD, YYYY')}  ${startMoment.format(
    timeFmt,
  )} - ${endMoment.format(timeFmt)}`;

  async function handleChat(userId?: number) {
    if (!userId || chattingUserId) {
      return;
    }
    try {
      setChattingUserId(userId);
      const res = await createChat({participants: [{userId}], facilityId});
      if (res?.status?.toString().startsWith('2') && res?.data?._id) {
        onOpenChat(res.data._id);
      }
    } finally {
      setChattingUserId(null);
    }
  }

  const renderPersonRow = (
    userId: number,
    fallbackFirstName?: string,
    fallbackLastName?: string,
    fallbackImage?: string,
  ) => {
    const u = getUser(userId);
    const name = [u?.firstName ?? fallbackFirstName, u?.lastName ?? fallbackLastName]
      .filter(Boolean)
      .join(' ');
    const genderCode = u?.gender?.code;
    const avatarUri = u?.profileImage ?? fallbackImage;

    return (
      <View
        key={userId}
        style={[styles.personRow, {flexDirection: langStyle.flexDirection}]}>
        <View style={styles.avatarWrap}>
          {checkImageUri(avatarUri) ? (
            <FastImage source={{uri: avatarUri}} style={styles.avatarImg} />
          ) : (
            <ProfilePlaceholderSvg />
          )}
        </View>
        <Text style={styles.personName} numberOfLines={1}>
          {name}
        </Text>
        {!!genderCode && (
          <View style={styles.genderBadge}>
            <Text style={styles.genderBadgeText}>{genderCode}</Text>
          </View>
        )}
        <View style={{flex: 1}} />
        <Pressable hitSlop={8} onPress={() => handleChat(userId)}>
          <ChatsIcon width={normalize(20)} height={normalize(20)} />
        </Pressable>
      </View>
    );
  };

  return (
    <View>
      <View style={styles.header}>
        <Text style={styles.title} numberOfLines={2}>
          {detail?.name ?? detail?.title}
        </Text>
        <View style={styles.headerActions}>
          {canManage ? (
            <View style={styles.menuContainer}>
              <Pressable hitSlop={8} onPress={() => setIsMenuOpen(v => !v)}>
                <MoreSvg />
              </Pressable>
              {isMenuOpen ? (
                <View style={styles.menuPopup}>
                  <Pressable
                    style={styles.menuItem}
                    onPress={() => {
                      setIsMenuOpen(false);
                      onEdit?.();
                    }}>
                    <Text style={styles.menuItemText}>{t('edit') || 'Edit'}</Text>
                  </Pressable>
                  <View style={styles.menuDivider} />
                  <Pressable
                    style={styles.menuItem}
                    onPress={() => {
                      setIsMenuOpen(false);
                      onCancel?.();
                    }}>
                    <Text style={styles.menuItemDanger}>{t('cancel') || 'Cancel'}</Text>
                  </Pressable>
                </View>
              ) : null}
            </View>
          ) : null}
          <Pressable hitSlop={8} onPress={onClose}>
            <CloseSvg />
          </Pressable>
        </View>
      </View>

      <View style={[styles.dateContainer, {backgroundColor: `${accentColor}4D`}]}>
        <ProgramCalendarSvg color={accentColor} />
        <Text style={[styles.dateTxt, {color: accentColor}]}>{dateTimeLabel}</Text>
      </View>

      {!!getCourtName(detail) && (
        <View style={[styles.row, {flexDirection: langStyle.flexDirection}]}>
          <CourtSvg color={accentColor} width={24} height={24} />
          <Text style={styles.baseRowTxt}>{getCourtName(detail)}</Text>
        </View>
      )}

      <View style={styles.divider} />

      {(detail?.instructors?.length ?? 0) > 0 && (
        <>
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t('instructors')}</Text>
            {detail.instructors.map((i: any) =>
              renderPersonRow(i.instructorId, i.firstName, i.lastName, i.profileImage),
            )}
          </View>
          <View style={styles.divider} />
        </>
      )}

      <View style={styles.section}>
        <View style={[styles.sectionHeaderRow, {flexDirection: langStyle.flexDirection}]}>
          <Text style={styles.sectionTitle}>{t('players')}</Text>
          <Text style={styles.capacityTxt}>
            {capacity} - {remaining} Remaining
          </Text>
        </View>
        {(detail?.userEvents ?? []).map((e: any) =>
          renderPersonRow(e.userId, e.firstName, e.lastName, e.profileImage),
        )}
      </View>

      <View style={{height: normalize(24)}} />
    </View>
  );
};

export default ProgramDetailBottomSheet;

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  title: {
    flex: 1,
    fontFamily: font[700],
    fontSize: normalize(20),
    lineHeight: normalize(26),
    color: myColors.neutral,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(12),
    marginLeft: normalize(8),
  },
  menuContainer: {
    position: 'relative',
    zIndex: 1000,
  },
  menuPopup: {
    position: 'absolute',
    top: normalize(24),
    right: 0,
    backgroundColor: myColors.white,
    borderRadius: normalize(8),
    paddingVertical: normalize(6),
    minWidth: normalize(140),
    borderWidth: 1,
    borderColor: myColors.neutral90,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 20,
    zIndex: 1001,
  },
  menuItem: {
    paddingVertical: normalize(10),
    paddingHorizontal: normalize(12),
  },
  menuItemText: {
    fontFamily: font[500],
    fontSize: normalize(14),
    color: myColors.neutral40,
  },
  menuItemDanger: {
    fontFamily: font[500],
    fontSize: normalize(14),
    color: '#DC2626',
  },
  menuDivider: {
    height: 1,
    backgroundColor: myColors.neutral90,
  },
  dateContainer: {
    gap: normalize(8),
    alignItems: 'center',
    flexDirection: 'row',
    height: normalize(48),
    padding: normalize(12),
    marginTop: normalize(16),
    borderRadius: normalize(4),
    marginBottom: normalize(16),
  },
  dateTxt: {
    fontFamily: font[600],
    fontSize: normalize(14),
    lineHeight: normalize(16),
  },
  row: {
    flexDirection: 'row',
    gap: normalize(6),
    alignItems: 'center',
    height: normalize(32),
    marginBottom: normalize(8),
    justifyContent: 'flex-start',
  },
  baseRowTxt: {
    fontFamily: font[600],
    fontSize: normalize(14),
    lineHeight: normalize(24),
    color: myColors.neutral60,
    textAlignVertical: 'center',
  },
  section: {
    marginTop: normalize(16),
  },
  divider: {
    height: 1,
    marginTop: normalize(16),
    backgroundColor: myColors.neutral90,
  },
  sectionHeaderRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: normalize(8),
  },
  sectionTitle: {
    fontFamily: font[700],
    fontSize: normalize(16),
    lineHeight: normalize(24),
    color: myColors.neutral,
    marginBottom: normalize(8),
  },
  capacityTxt: {
    fontFamily: font[600],
    fontSize: normalize(12),
    lineHeight: normalize(16),
    color: myColors.neutral30,
  },
  personRow: {
    alignItems: 'center',
    gap: normalize(8),
    marginBottom: normalize(12),
  },
  avatarWrap: {
    width: normalize(40),
    height: normalize(40),
    borderRadius: normalize(20),
    overflow: 'hidden',
    backgroundColor: myColors.neutral90,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImg: {
    width: normalize(40),
    height: normalize(40),
    borderRadius: normalize(20),
  },
  personName: {
    fontFamily: font[600],
    fontSize: normalize(14),
    lineHeight: normalize(16),
    color: myColors.neutral40,
  },
  genderBadge: {
    paddingHorizontal: normalize(6),
    paddingVertical: normalize(2),
    borderRadius: normalize(4),
    backgroundColor: myColors.neutral90,
  },
  genderBadgeText: {
    fontFamily: font[600],
    fontSize: normalize(11),
    color: myColors.neutral60,
  },
});
