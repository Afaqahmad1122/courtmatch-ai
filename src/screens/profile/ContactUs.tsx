import React, {useEffect, useState} from 'react';
import Button from '../../components/Button';
import font from '../../constants/font.style';
import Input from '../../components/TextInput';
import {useTranslation} from 'react-i18next';
import Toast from 'react-native-toast-message';
import {myColors} from '../../constants/theme';
import MyHeader from '../../components/MyHeader';
import {normalize} from '../../utils/responsive';
import {validateEmail} from '../../utils/functions';
import ScrollLayout from '../../components/ScrollLayout';
import ContactUsSuccessModal from '../../components/ContactUsSuccessModal';
import SimpleInput from '../../components/SimpleTextInput';
import {useAppSelector} from '../../redux/hooks';
import {useNavigation} from '@react-navigation/native';
import {ScreenProp} from '../../navigation/types';
import DropdownComponent, {DropdownItem} from '../../components/DropdownComponent';
import {
  contactUsAction,
  getContactUsSettings,
  sendContactUsMessage,
} from '../../services/V1/actions';
import {createChat} from '../../services/V1/Chat';
import {SafeAreaView} from 'react-native-safe-area-context';
import {ActivityIndicator, Linking, ScrollView, StyleSheet, Text, View} from 'react-native';
import SkeletonPlaceholder from 'react-native-skeleton-placeholder';
import {useGlobalStyles, useLanguageStyles} from '../../constants/golobalStyle';
import {
  ChatBubbleSvg,
  ClubLocationSvg,
  EmailSvg,
  FaceBookSvg,
  InstagramSvg,
  LinkedinSvg,
  LocationSvg,
  PhoneSvg,
  SupportHeadsetSvg,
  XSvg,
} from '../../assets/icons';
import {TouchableOpacity} from 'react-native';
import API from '../../services/V1/axios';
import {WebView} from 'react-native-webview';
import FastImage from '@d11/react-native-fast-image';
import {checkImageUri} from '../../utils/functions';

const COURTMATCH_CONTACT = {
  address: 'CourtMatch 2780 S Reservoir St, Pomona, CA 91764',
  phone: '+1 909-464-2144',
  email: 'Info@Arenasports.com',
  linkedin: 'https://www.linkedin.com/company/courtmatch/',
  instagram: 'https://www.instagram.com/courtmatch.ai?igsh=MWhvMmtyNzU0ZnptYw==',
  youtube: 'https://youtube.com/@courtmatch?si=a82iACumyKecPeoJ',
};

type TabKey = 'club' | 'support';

const CLUB_SUBJECTS: DropdownItem<string>[] = [
  'Booking / reservation issue', 'Membership question', 'Billing / payment',
  'Court or facility issue', 'Lessons or instructor', 'League / tournament question',
  'General feedback', 'Other',
].map(label => ({label, value: label}));

const SUPPORT_SUBJECTS: DropdownItem<string>[] = [
  'App bug or error', 'Account / login issue', 'Billing or subscription',
  'Feature request', 'Data or privacy concern', 'General feedback', 'Other',
].map(label => ({label, value: label}));

function buildMapSrc(mapLat?: number, mapLng?: number, address?: string): string | null {
  if (mapLat != null && mapLng != null) {
    return `https://maps.google.com/maps?q=${mapLat},${mapLng}&output=embed&z=15`;
  }
  if (address) {
    return `https://maps.google.com/maps?q=${encodeURIComponent(address)}&output=embed&z=15`;
  }
  return null;
}

// The unauthenticated Google Maps embed endpoint refuses to render unless it
// detects it is actually inside an <iframe>, so it must be wrapped in real
// HTML rather than loaded directly as the WebView's top-level document.
const buildMapHtml = (src: string) => `<!DOCTYPE html><html><head>
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<style>html,body{margin:0;padding:0;height:100%;overflow:hidden;background:#F9F9F9;}
iframe{width:100%;height:100%;border:0;}</style></head>
<body><iframe src="${src}" loading="lazy"></iframe></body></html>`;

type ContactForm = {
  name: string;
  email: string;
  message: string;
  subject: DropdownItem<string>;
  nameErr: string;
  emailErr: string;
  messageErr: string;
};

const makeForm = (subjects: DropdownItem<string>[]): ContactForm => ({
  name: '',
  email: '',
  message: '',
  subject: subjects[0],
  nameErr: '',
  emailErr: '',
  messageErr: '',
});

const YoutubeIcon: React.FC = () => <Text style={{fontSize: normalize(18)}}>▶️</Text>;

const SOCIAL_ICONS: Record<string, React.FC> = {
  facebook: FaceBookSvg,
  instagram: InstagramSvg,
  linkedin: LinkedinSvg,
  x: XSvg,
  youtube: YoutubeIcon,
};

async function fetchSupportUserInfo(userId: number, facilityId: number): Promise<any> {
  try {
    const res = await API.get(
      '/facility/members',
      {s3: userId, sb3: 'usr_fclt.userId', so3: 'eq', ob: 'usr_fclt.createdAt', o: 'd'},
      {facility_id: facilityId},
    );
    const userInfo: any[] = res?.data?.config?.userInfo ?? [];
    return userInfo.find((u: any) => u.id === userId) ?? userInfo[0] ?? null;
  } catch {
    return null;
  }
}

function getInitials(firstName?: string, lastName?: string) {
  return `${(firstName?.[0] ?? '').toUpperCase()}${(lastName?.[0] ?? '').toUpperCase()}`;
}

const ContactUs = () => {
  const {t} = useTranslation();
  const langStyle = useLanguageStyles();
  const globalStyles = useGlobalStyles();
  const navigation = useNavigation<ScreenProp>();

  const {clubInfo} = useAppSelector(s => s.clubReducer);

  const [activeTab, setActiveTab] = useState<TabKey>('club');
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [settings, setSettings] = useState<any>(null);
  const [supportUsers, setSupportUsers] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [chatLoadingId, setChatLoadingId] = useState<number | null>(null);
  const [trackId, setTrackId] = useState('');
  const [showSuccess, setShowSuccess] = useState(false);
  const [clubForm, setClubForm] = useState<ContactForm>(() => makeForm(CLUB_SUBJECTS));
  const [supportForm, setSupportForm] = useState<ContactForm>(() => makeForm(SUPPORT_SUBJECTS));

  const inputData = activeTab === 'club' ? clubForm : supportForm;
  const setInputData = activeTab === 'club' ? setClubForm : setSupportForm;

  useEffect(() => {
    if (!clubInfo?.id) {
      setSettingsLoading(false);
      return;
    }
    getContactUsSettings(clubInfo.id).then(async data => {
      setSettings(data);
      setSettingsLoading(false);
      const ids: number[] = Array.isArray(data?.supportUserIds) ? data.supportUserIds : [];
      if (ids.length > 0) {
        const users = await Promise.all(ids.map(id => fetchSupportUserInfo(id, clubInfo.id)));
        setSupportUsers(
          users
            .map((u, i) => (u ? {...u, _supportId: ids[i]} : null))
            .filter(Boolean),
        );
      }
    });
  }, [clubInfo?.id]);

  const displayEmails: string[] = (settings?.emails ?? []).filter(
    (e: any) => typeof e === 'string' && e,
  );
  const displayPhones: string[] = (settings?.phoneNumbers ?? []).filter(
    (p: any) => typeof p === 'string' && p,
  );
  const displayAddress: string =
    typeof settings?.address === 'string' ? settings.address : '';

  const rawSocials: Record<string, string> =
    settings?.socialLinks && typeof settings.socialLinks === 'object'
      ? settings.socialLinks
      : {};
  const activeSocials = Object.entries(rawSocials).filter(
    ([, v]) => typeof v === 'string' && v,
  ) as [string, string][];
  const socialsToShow: {key: string; url: string}[] =
    activeSocials.length > 0
      ? activeSocials.map(([key, url]) => ({key, url}))
      : settings
      ? []
      : [
          {key: 'instagram', url: COURTMATCH_CONTACT.instagram},
          {key: 'linkedin', url: COURTMATCH_CONTACT.linkedin},
        ];

  const handleInputChange = (field: 'name' | 'email' | 'message', value: string) => {
    setInputData(prev => ({...prev, [field]: value, [`${field}Err`]: ''}));
  };

  const sendHandler = async () => {
    const {name, email, message, subject} = inputData;
    const nameErr = !name.trim() ? 'Name is required' : '';
    const emailErr = !email.trim() ? 'Email is required' : !validateEmail(email) ? 'Please enter a valid email' : '';
    const messageErr = !message.trim() ? 'Message is required' : '';
    if (nameErr || emailErr || messageErr) {
      setInputData(prev => ({...prev, nameErr, emailErr, messageErr}));
      return;
    }
    setIsLoading(true);
    try {
      const recipient = activeTab === 'club' ? 'club' : 'courtmatch';
      if (clubInfo?.id) {
        const res = await sendContactUsMessage(clubInfo.id, {
          name, email, subject: subject.label, message, recipient,
        });
        setTrackId(String(res?._id ?? res?.id ?? ''));
      } else {
        await contactUsAction(name, email, `[${subject.label}] ${message}`);
      }
      setShowSuccess(true);
      setInputData(makeForm(activeTab === 'club' ? CLUB_SUBJECTS : SUPPORT_SUBJECTS));
    } catch {
      Toast.show({type: 'error', text1: 'Something went wrong'});
    } finally {
      setIsLoading(false);
    }
  };

  const startChatWithSupport = async (userId: number) => {
    if (!clubInfo?.id) return;
    setChatLoadingId(userId);
    try {
      const res = await createChat({
        participants: [{userId}],
        facilityId: clubInfo.id,
        messages: undefined,
        eventId: undefined,
      });
      const chatId = res?.data?._id;
      if (chatId) {
        (navigation as any).navigate('MessageIndex', {id: chatId});
      }
    } catch {
      Toast.show({type: 'error', text1: 'Could not start chat'});
    } finally {
      setChatLoadingId(null);
    }
  };

  const isClubTab = activeTab === 'club';
  const clubLabel = clubInfo?.name || t('contact_us');
  const infoAddress = isClubTab ? displayAddress : COURTMATCH_CONTACT.address;
  const infoPhones = isClubTab ? displayPhones : [COURTMATCH_CONTACT.phone];
  const infoEmails = isClubTab ? displayEmails : [COURTMATCH_CONTACT.email];
  const showSkeleton = isClubTab && settingsLoading;
  const mapSrc = isClubTab
    ? buildMapSrc(settings?.mapLat, settings?.mapLng, displayAddress)
    : buildMapSrc(undefined, undefined, COURTMATCH_CONTACT.address);
  const courtmatchSocials: {key: string; url: string}[] = [
    {key: 'instagram', url: COURTMATCH_CONTACT.instagram},
    {key: 'linkedin', url: COURTMATCH_CONTACT.linkedin},
    {key: 'youtube', url: COURTMATCH_CONTACT.youtube},
  ];

  return (
    <SafeAreaView style={globalStyles.safeArea}>
      <MyHeader title={t('contact_us')} icon="back" />

      <ScrollLayout>
        <View style={{flex: 1, padding: normalize(16)}}>
          {/* Tabs */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={[styles.tabRow, {flexDirection: langStyle.flexDirection}]}>
            <TouchableOpacity
              activeOpacity={0.85}
              style={[styles.tabBtn, isClubTab && styles.tabBtnActive]}
              onPress={() => setActiveTab('club')}>
              <ClubLocationSvg width={normalize(16)} height={normalize(16)} />
              <Text style={[styles.tabText, isClubTab && styles.tabTextActive]}>
                {clubLabel}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={0.85}
              style={[styles.tabBtn, !isClubTab && styles.tabBtnActive]}
              onPress={() => setActiveTab('support')}>
              <SupportHeadsetSvg width={normalize(16)} height={normalize(16)} />
              <Text style={[styles.tabText, !isClubTab && styles.tabTextActive]}>
                CourtMatch Support
              </Text>
            </TouchableOpacity>
          </ScrollView>

          {/* Context banner */}
          <View style={styles.banner}>
            <Text style={styles.bannerIcon}>ℹ️</Text>
            <Text style={styles.bannerText}>
              {isClubTab
                ? 'For booking issues, membership, or anything specific to this club.'
                : 'For app issues or product feedback about CourtMatch itself.'}
            </Text>
          </View>

          {/* Tracking ID banner */}
          {!!trackId && (
            <View style={styles.trackingBanner}>
              <Text style={styles.trackingLabel}>Your Tracking ID:</Text>
              <Text style={styles.trackingId}>{trackId}</Text>
              <Text style={styles.trackingLabel}>Please save it for future reference.</Text>
            </View>
          )}

          {/* Form */}
          <View style={{marginTop: normalize(16), gap: normalize(8)}}>
            <Input value={inputData.name} errTxt={inputData.nameErr} placeholder={t('name')}
              onChangeText={val => handleInputChange('name', val)} />
            <Input value={inputData.email} errTxt={inputData.emailErr} placeholder={t('email_address')}
              keyboardType="email-address" autoCapitalize="none"
              onChangeText={val => handleInputChange('email', val)}
              onBlur={() => {
                if (!inputData.email.trim()) {
                  setInputData(prev => ({...prev, emailErr: 'Email is required'}));
                } else if (!validateEmail(inputData.email)) {
                  setInputData(prev => ({...prev, emailErr: 'Please enter a valid email'}));
                }
              }} />
            <DropdownComponent
              label="Subject"
              disabled={false}
              data={isClubTab ? CLUB_SUBJECTS : SUPPORT_SUBJECTS}
              value={inputData.subject}
              onValueChange={item => setInputData(prev => ({...prev, subject: item}))}
            />
            <SimpleInput multiline maxLength={255} numberOfLines={5}
              value={inputData.message} textAlignVertical="top" error={inputData.messageErr}
              placeholder={t('your_message')} InputStyle={{height: '100%'}}
              containerStyle={{minHeight: normalize(100)}} inputContainerStyle={{minHeight: normalize(100)}}
              onChangeText={val => handleInputChange('message', val)} />
          </View>

          <Button title={isClubTab ? 'Send to Club' : 'Send to CourtMatch'} isLoading={isLoading}
            onPress={sendHandler} style={{marginTop: normalize(16)}} />

          {/* Map */}
          {!!mapSrc && (
            <View style={styles.mapCard}>
              <WebView
                source={{html: buildMapHtml(mapSrc)}}
                originWhitelist={['*']}
                style={styles.mapWebview}
                javaScriptEnabled
                scrollEnabled={false}
                startInLoadingState
                renderLoading={() => (
                  <View style={styles.mapLoading}>
                    <ActivityIndicator size="small" color={myColors.primary} />
                  </View>
                )}
              />
            </View>
          )}

          {/* Contact info card */}
          {showSkeleton ? (
            <SkeletonPlaceholder backgroundColor="#E1E9EE" highlightColor="#F2F8FC" borderRadius={8}>
              <View style={styles.skeletonCard}>
                <SkeletonPlaceholder.Item height={normalize(14)} width="80%" borderRadius={6} />
                <SkeletonPlaceholder.Item height={normalize(14)} width="50%" borderRadius={6} />
                <SkeletonPlaceholder.Item height={normalize(14)} width="65%" borderRadius={6} />
              </View>
            </SkeletonPlaceholder>
          ) : (!infoAddress && infoPhones.length === 0 && infoEmails.length === 0) ? null : (
            <View style={styles.infoCard}>
              {!!infoAddress && (
                <View style={[styles.infoRow, {flexDirection: langStyle.flexDirection}]}>
                  <View style={styles.infoIconWrap}>
                    <LocationSvg width={normalize(16)} height={normalize(16)} />
                  </View>
                  <View style={{flex: 1}}>
                    <Text style={styles.infoName}>
                      {isClubTab ? clubLabel : 'CourtMatch Support'}
                    </Text>
                    <Text style={styles.info}>{infoAddress}</Text>
                  </View>
                </View>
              )}
              {infoPhones.map((phone, i) => (
                <View key={i} style={[styles.infoRow, {flexDirection: langStyle.flexDirection}]}>
                  <View style={styles.infoIconWrap}>
                    <PhoneSvg width={normalize(16)} height={normalize(16)} />
                  </View>
                  <Text style={styles.info}>{phone}</Text>
                </View>
              ))}
              {infoEmails.map((em, i) => (
                <View key={i} style={[styles.infoRow, {flexDirection: langStyle.flexDirection}]}>
                  <View style={styles.infoIconWrap}>
                    <EmailSvg width={normalize(16)} height={normalize(16)} />
                  </View>
                  <Text style={styles.info}>{em}</Text>
                </View>
              ))}
            </View>
          )}

          {/* Club staff */}
          {isClubTab && supportUsers.length > 0 && (
            <View style={{marginTop: normalize(20)}}>
              <Text style={styles.supportTitle}>Club Staff</Text>
              <View style={{gap: normalize(8), marginTop: normalize(8)}}>
                {supportUsers.map((u: any) => {
                  const userId = u._supportId ?? u.userId ?? u.id;
                  const firstName = u.firstName ?? '';
                  const lastName = u.lastName ?? '';
                  const fullName = `${firstName} ${lastName}`.trim() || 'Support';
                  const initials = getInitials(firstName, lastName) || 'S';
                  const loading = chatLoadingId === userId;
                  return (
                    <TouchableOpacity
                      key={userId}
                      style={styles.supportRow}
                      onPress={() => startChatWithSupport(userId)}
                      disabled={loading}>
                      <View style={styles.avatar}>
                        {checkImageUri(u.profileImage) ? (
                          <FastImage
                            source={{uri: u.profileImage}}
                            style={styles.avatarImg}
                          />
                        ) : (
                          <Text style={styles.avatarText}>{initials}</Text>
                        )}
                      </View>
                      <View style={{flex: 1}}>
                        <Text style={styles.supportName}>{fullName}</Text>
                        <Text style={styles.supportSub}>Tap to start a chat</Text>
                      </View>
                      <View style={styles.chatBtn}>
                        {loading ? (
                          <ActivityIndicator size="small" color={myColors.primary} />
                        ) : (
                          <ChatBubbleSvg width={normalize(20)} height={normalize(20)} />
                        )}
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}

          {/* Social links */}
          {(isClubTab ? socialsToShow : courtmatchSocials).length > 0 && (
            <View style={[styles.socials, {flexDirection: langStyle.flexDirection}]}>
              {(isClubTab ? socialsToShow : courtmatchSocials).map(({key, url}) => {
                const Icon = SOCIAL_ICONS[key];
                if (!Icon) return null;
                return (
                  <TouchableOpacity key={key} style={styles.socialsContainer}
                    onPress={() => Linking.openURL(url)}>
                    <Icon />
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>
      </ScrollLayout>

      <ContactUsSuccessModal
        isVisible={showSuccess}
        onClose={() => setShowSuccess(false)}
      />
    </SafeAreaView>
  );
};

export default ContactUs;

const styles = StyleSheet.create({
  center: {alignItems: 'center', justifyContent: 'center'},
  title: {fontFamily: font[800], fontSize: normalize(28), color: myColors.neutral60},
  sub: {color: myColors.neutral, fontFamily: font[400], fontSize: normalize(14),
    lineHeight: normalize(24), textAlign: 'center'},
  tabRow: {gap: normalize(10), flexGrow: 1},
  tabBtn: {flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: normalize(7), paddingVertical: normalize(13), paddingHorizontal: normalize(14),
    borderRadius: normalize(4), borderWidth: 1.5, borderColor: '#ECECEC',
    backgroundColor: '#FAFAFA'},
  tabBtnActive: {backgroundColor: myColors.primary99, borderColor: myColors.primary,
    shadowColor: myColors.primary, shadowOpacity: 0.14, shadowRadius: normalize(6),
    shadowOffset: {width: 0, height: normalize(2)}, elevation: 2},
  tabText: {fontFamily: font[500], fontSize: normalize(13), color: myColors.neutral},
  tabTextActive: {fontFamily: font[700], color: myColors.primary},
  banner: {flexDirection: 'row', alignItems: 'flex-start', gap: normalize(8),
    marginTop: normalize(12), backgroundColor: '#E8EEFF', borderRadius: normalize(8),
    padding: normalize(12)},
  bannerIcon: {fontSize: normalize(14)},
  bannerText: {flex: 1, fontFamily: font[400], fontSize: normalize(13),
    color: myColors.neutral30, lineHeight: normalize(18)},
  mapCard: {marginTop: normalize(16), height: normalize(160), borderRadius: normalize(12),
    overflow: 'hidden', borderWidth: 1, borderColor: '#EBEBEB', backgroundColor: '#F9F9F9'},
  mapWebview: {flex: 1},
  mapLoading: {...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center'},
  trackingBanner: {marginTop: normalize(16), backgroundColor: '#D5F5ED',
    borderRadius: normalize(8), padding: normalize(12), alignItems: 'center', gap: normalize(4)},
  trackingLabel: {fontFamily: font[400], fontSize: normalize(13), color: '#125342'},
  trackingId: {fontFamily: font[700], fontSize: normalize(13), color: '#125342'},
  infoCard: {marginTop: normalize(24), borderRadius: normalize(12),
    backgroundColor: myColors.neutral99,
    padding: normalize(16), gap: normalize(8), alignItems: 'flex-start'},
  infoRow: {gap: normalize(10), alignItems: 'flex-start'},
  infoIconWrap: {width: normalize(24), height: normalize(24), borderRadius: normalize(12),
    backgroundColor: myColors.neutral95, alignItems: 'center', justifyContent: 'center'},
  infoName: {fontFamily: font[700], fontSize: normalize(14),
    color: myColors.neutral30, lineHeight: normalize(20)},
  info: {flex: 1, fontFamily: font[400], fontSize: normalize(14),
    color: myColors.neutral, lineHeight: normalize(20)},
  supportTitle: {fontFamily: font[700], fontSize: normalize(14), color: myColors.neutral40,
    textAlign: 'center'},
  supportRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    gap: normalize(8), padding: normalize(8),
    backgroundColor: myColors.white, borderRadius: normalize(8),
    shadowColor: '#595959', shadowOpacity: 0.08, shadowRadius: normalize(12),
    shadowOffset: {width: 0, height: normalize(2)}, elevation: 2},
  avatar: {width: normalize(40), height: normalize(40), borderRadius: normalize(20),
    backgroundColor: myColors.primary99, alignItems: 'center', justifyContent: 'center',
    overflow: 'hidden'},
  avatarImg: {width: '100%', height: '100%', borderRadius: normalize(20)},
  avatarText: {fontFamily: font[700], fontSize: normalize(14), color: myColors.primary},
  supportName: {fontFamily: font[700], fontSize: normalize(14), color: myColors.neutral40},
  supportSub: {fontFamily: font[400], fontSize: normalize(12), color: myColors.neutral40},
  chatBtn: {padding: normalize(12), borderRadius: normalize(4),
    backgroundColor: myColors.primary99, alignItems: 'center', justifyContent: 'center'},
  socials: {gap: normalize(8), alignItems: 'center', marginTop: normalize(24),
    justifyContent: 'center'},
  socialsContainer: {width: normalize(44), height: normalize(44), alignItems: 'center',
    justifyContent: 'center', borderRadius: normalize(4), backgroundColor: myColors.primary99},
  skeletonCard: {marginTop: normalize(24), borderRadius: normalize(12),
    padding: normalize(16), gap: normalize(10), backgroundColor: '#F9F9F9'},
});
