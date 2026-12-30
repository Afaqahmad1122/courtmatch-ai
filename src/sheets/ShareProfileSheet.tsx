import { Linking, Pressable, StyleSheet, View, Clipboard } from 'react-native';
import ActionSheet, { SheetManager, SheetProps } from 'react-native-actions-sheet';
import Toast from 'react-native-toast-message';
import { useTranslation } from 'react-i18next';
import TitleText from '../components/TitleText';
import CopyIcon from '../assets/icons/svg/CopyIcon';
import {
  CloseSvg,
  ChatBubbleSvg,
  WhatsappSvg,
  InstagramSvg,
  XSvg,
  FaceBookSvg,
  LinkIconSvg,
} from '../assets/icons';
import { myColors } from '../constants/theme';
import { normalize } from '../utils/responsive';

function ShareProfileSheet(props: SheetProps<'share-profile-sheet'>) {
  const { t } = useTranslation();
  const shareUrl = props.payload?.shareUrl ?? '';
  const memberName = props.payload?.memberName;
  const title = props.payload?.title ?? t('share_profile');
  const copiedMessage = props.payload?.copiedMessage ?? t('profile_link_copied');

  const copyLink = async (message: string) => {
    try {
      Clipboard.setString(shareUrl);
      Toast.show({ type: 'success', text2: message });
    } catch {
      Toast.show({ type: 'error', text1: t('something_went_wrong') });
    }
  };

  const openWithFallback = async (appUrl: string, webUrl: string) => {
    try {
      const canOpen = await Linking.canOpenURL(appUrl);
      await Linking.openURL(canOpen ? appUrl : webUrl);
    } catch {
      try {
        await Linking.openURL(webUrl);
      } catch {
        Toast.show({ type: 'error', text1: t('something_went_wrong') });
      }
    }
  };

  const socialIcons = [
    {
      key: 'chat',
      Icon: ChatBubbleSvg,
      onPress: () => Linking.openURL(`sms:&body=${encodeURIComponent(shareUrl)}`).catch(() => {}),
    },
    {
      key: 'whatsapp',
      Icon: WhatsappSvg,
      onPress: () =>
        openWithFallback(
          `whatsapp://send?text=${encodeURIComponent(shareUrl)}`,
          `https://wa.me/?text=${encodeURIComponent(shareUrl)}`,
        ),
    },
    {
      key: 'instagram',
      Icon: InstagramSvg,
      onPress: () => {
        copyLink(t('link_copied_paste_instagram'));
        openWithFallback('instagram://app', 'https://www.instagram.com/');
      },
    },
    {
      key: 'x',
      Icon: XSvg,
      onPress: () =>
        openWithFallback(
          `twitter://post?message=${encodeURIComponent(shareUrl)}`,
          `https://twitter.com/intent/tweet?url=${encodeURIComponent(shareUrl)}`,
        ),
    },
    {
      key: 'facebook',
      Icon: FaceBookSvg,
      onPress: () => Linking.openURL(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`).catch(() => {}),
    },
  ];

  return (
    <ActionSheet gestureEnabled isModal={false}>
      <View style={styles.container}>
        <View style={styles.headerRow}>
          <TitleText color={myColors.neutral30} weight={700} size={17}>
            {title}
          </TitleText>
          <Pressable hitSlop={8} onPress={() => SheetManager.hide('share-profile-sheet')}>
            <CloseSvg width={normalize(28)} height={normalize(28)} />
          </Pressable>
        </View>

        <View style={styles.iconRow}>
          {socialIcons.map(({ key, Icon, onPress }) => (
            <Pressable key={key} style={styles.iconBtn} onPress={onPress}>
              <Icon width={normalize(20)} height={normalize(20)} />
            </Pressable>
          ))}
        </View>

        <View style={styles.linkRow}>
          <LinkIconSvg width={normalize(20)} height={normalize(20)} color={myColors.neutral30} />
          <TitleText color={myColors.neutral30} size={13} numberOfLines={1} style={{ flex: 1 }}>
            {shareUrl}
          </TitleText>
          <Pressable onPress={() => copyLink(copiedMessage)}>
            <CopyIcon width={20} height={20} color={myColors.primary} />
          </Pressable>
        </View>
      </View>
    </ActionSheet>
  );
}

export default ShareProfileSheet;

const styles = StyleSheet.create({
  container: { padding: normalize(16), paddingBottom: normalize(24) },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  iconRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: normalize(12),
    marginTop: normalize(20),
  },
  iconBtn: {
    width: normalize(52),
    height: normalize(52),
    borderRadius: normalize(8),
    backgroundColor: myColors.primary99,
    alignItems: 'center',
    justifyContent: 'center',
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(8),
    marginTop: normalize(20),
    padding: normalize(12),
    borderRadius: normalize(8),
    borderWidth: 1,
    borderColor: myColors.neutral90,
  },
});
