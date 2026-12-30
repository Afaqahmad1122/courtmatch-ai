import moment from 'moment';
import React, { useEffect, useRef, useState } from 'react';
import {
  Modal,
  PanResponder,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { ScrollView } from 'react-native-gesture-handler';
import Svg, { Path } from 'react-native-svg';
import Toast from 'react-native-toast-message';
import { toastConfig } from '../../utils/toastConfig';
import { BackSvg } from '../../assets/icons';
import DocSvg from '../../assets/images/Doc.svg';
import Button from '../../components/Button';
import Checkbox from '../../components/CheckBox';
import DateField from '../../components/DateField';
import HtmlText from '../../components/HtmlText';
import Input from '../../components/TextInput';
import { GuardianFields, SigningForToggle, resolveGuardianRelationship } from '../../components/WaiverGuardianFields';
import font from '../../constants/font.style';
import { genders } from '../../constants/data';
import { myColors } from '../../constants/theme';
import { normalize } from '../../utils/responsive';
import { GuestType, getGuestAvatarPalette, getGuestInitials } from './guestUtils';
import { WaiverType } from '../../services/V1/response';

// Script fonts bundled solely for the typed-signature style picker below.
const SIGNATURE_FONTS = [
  { key: 'sacramento', label: 'Sacramento', fontFamily: 'Sacramento-Regular', fontSize: 26 },
  { key: 'greatVibes', label: 'Great Vibes', fontFamily: 'GreatVibes-Regular', fontSize: 24 },
  { key: 'pacifico', label: 'Pacifico', fontFamily: 'Pacifico-Regular', fontSize: 20 },
];

export type SignaturePayload = {
  signatureType: 'draw' | 'type';
  signatureBase64?: string;
  signatureText?: string;
  filledData: {
    signingFor: 'self' | 'minor';
    participantFirstName: string;
    participantLastName: string;
    participantDate: string;
    firstName?: string;
    lastName?: string;
    date?: string;
    guardianFirstName?: string;
    guardianLastName?: string;
    guardianRelationship?: string;
  };
  applyToAll?: boolean;
};

type Props = {
  visible: boolean;
  guest: GuestType | null;
  clubName?: string;
  waiver?: WaiverType | null;
  additionalWaivers?: WaiverType[];
  isLoadingWaiver?: boolean;
  isSubmitting?: boolean;
  applyToAllCount?: number;
  hideSigningFor?: boolean;
  signer?: { firstName?: string; lastName?: string } | null;
  onClose: () => void;
  onSubmit: (payload: SignaturePayload) => void;
};

type Stroke = { x: number; y: number }[];

const dropTrailingDot = (strokes: Stroke[]) =>
  strokes.length > 0 && strokes[strokes.length - 1].length < 2 ? strokes.slice(0, -1) : strokes;

const SignWaiverModal: React.FC<Props> = ({
  visible,
  guest,
  clubName,
  waiver,
  additionalWaivers = [],
  isLoadingWaiver,
  isSubmitting,
  applyToAllCount = 0,
  hideSigningFor = false,
  signer,
  onClose,
  onSubmit,
}) => {
  const [signingFor, setSigningFor] = useState<'self' | 'minor'>('self');
  const [participantFirstName, setParticipantFirstName] = useState('');
  const [participantLastName, setParticipantLastName] = useState('');
  const [participantDate, setParticipantDate] = useState('');
  const [guardianFirstName, setGuardianFirstName] = useState('');
  const [guardianLastName, setGuardianLastName] = useState('');
  const [guardianRelationship, setGuardianRelationship] = useState('');
  const [guardianRelationshipOther, setGuardianRelationshipOther] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [applyToAll, setApplyToAll] = useState(false);
  const [signatureMode, setSignatureMode] = useState<'draw' | 'type'>('draw');
  const [typedSignature, setTypedSignature] = useState('');
  const [signatureFontKey, setSignatureFontKey] = useState(
    SIGNATURE_FONTS[0].key);
  const [strokes, setStrokes] = useState<{ x: number; y: number }[][]>([]);
  const [scrollEnabled, setScrollEnabled] = useState(true);
  const [expandedWaivers, setExpandedWaivers] = useState<Record<string, boolean>>({});
  const padSize = useRef({ width: 0, height: 0 });
  const svgRef = useRef<any>(null);
  const isCapturing = useRef(false);

  const toggleWaiverExpanded = (key: string) =>
    setExpandedWaivers(prev => ({ ...prev, [key]: !prev[key] }));

  const clampToPad = (x: number, y: number) => [
    Math.min(Math.max(x, 0), padSize.current.width || x),
    Math.min(Math.max(y, 0), padSize.current.height || y),
  ];

  // Quadratic bezier through each point's midpoint so freehand strokes render
  // as a smooth curve instead of jagged straight segments between touch samples.
  const smoothPath = (points: { x: number; y: number }[]) => {
    if (points.length === 0) return '';
    if (points.length < 3) {
      const [p0, p1] = points;
      return p1
        ? `M${p0.x.toFixed(1)},${p0.y.toFixed(1)} L${p1.x.toFixed(1)},${p1.y.toFixed(1)}`
        : `M${p0.x.toFixed(1)},${p0.y.toFixed(1)}`;
    }
    let d = `M${points[0].x.toFixed(1)},${points[0].y.toFixed(1)}`;
    for (let i = 1; i < points.length - 1; i++) {
      const midX = (points[i].x + points[i + 1].x) / 2;
      const midY = (points[i].y + points[i + 1].y) / 2;
      d += ` Q${points[i].x.toFixed(1)},${points[i].y.toFixed(1)} ${midX.toFixed(1)},${midY.toFixed(1)}`;
    }
    const last = points[points.length - 1];
    d += ` L${last.x.toFixed(1)},${last.y.toFixed(1)}`;
    return d;
  };

  const fillPeople = (mode: 'self' | 'minor') => {
    if (!guest) return;
    const guardian = signer ?? (guest.isChild ? null : guest);
    const participantIsGuest = mode === 'self' || guest.isChild;
    setParticipantFirstName(participantIsGuest ? guest.firstName ?? '' : '');
    setParticipantLastName(participantIsGuest ? guest.lastName ?? '' : '');
    setGuardianFirstName(mode === 'minor' ? guardian?.firstName ?? '' : '');
    setGuardianLastName(mode === 'minor' ? guardian?.lastName ?? '' : '');
  };

  const changeSigningFor = (mode: 'self' | 'minor') => {
    setSigningFor(mode);
    fillPeople(mode);
  };

  useEffect(() => {
    if (visible && guest) {
      const mode = guest.isChild ? 'minor' : 'self';
      setSigningFor(mode);
      fillPeople(mode);
      setParticipantDate(moment().format('YYYY-MM-DD'));
      setGuardianRelationship('');
      setGuardianRelationshipOther('');
      setAgreed(false);
      setApplyToAll(false);
      setSignatureMode('draw');
      setTypedSignature('');
      setSignatureFontKey(SIGNATURE_FONTS[0].key);
      setStrokes([]);
      setExpandedWaivers({});
    }
  }, [visible, guest?.id]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onStartShouldSetPanResponderCapture: () => true,
      onMoveShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponderCapture: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: e => {
        setScrollEnabled(false);
        const [x, y] = clampToPad(e.nativeEvent.locationX, e.nativeEvent.locationY);
        // The stroke-in-progress lives directly in `strokes` state (as its
        // last element) rather than a ref, so there's no separate "commit on
        // release" step that could race with the gesture ending and drop it.
        setStrokes(prev => [...prev, [{ x, y }]]);
      },
      onPanResponderMove: e => {
        const [x, y] = clampToPad(e.nativeEvent.locationX, e.nativeEvent.locationY);
        setStrokes(prev => {
          if (prev.length === 0) return prev;
          const next = prev.slice();
          next[next.length - 1] = [...next[next.length - 1], { x, y }];
          return next;
        });
      },
      onPanResponderRelease: () => {
        setScrollEnabled(true);
        setStrokes(dropTrailingDot);
      },
      onPanResponderTerminate: () => {
        setScrollEnabled(true);
        setStrokes(dropTrailingDot);
      },
    }),
  ).current;

  if (!guest) return null;

  const palette = getGuestAvatarPalette(guest.firstName);
  const genderCode = genders.find(g => g.value === guest.gender)?.code;
  const selectedSignatureFont =
    SIGNATURE_FONTS.find(sf => sf.key === signatureFontKey) ?? SIGNATURE_FONTS[0];
  const hasDrawnSignature = strokes.some(points => points.length > 1);
  const hasSignature =
    signatureMode === 'type' ? typedSignature.trim().length > 0 : hasDrawnSignature;
  const isMinor = signingFor === 'minor';
  const resolvedGuardianRelationship = resolveGuardianRelationship(
    guardianRelationship,
    guardianRelationshipOther,
  );
  const isValid =
    agreed &&
    (applyToAllCount === 0 || applyToAll) &&
    !!participantFirstName.trim() &&
    !!participantLastName.trim() &&
    (!isMinor ||
      (!!guardianFirstName.trim() &&
        !!guardianLastName.trim() &&
        !!resolvedGuardianRelationship)) &&
    hasSignature;

  const handleSubmit = () => {
    if (!isValid || isSubmitting) return;
    const filledData = {
      signingFor,
      participantFirstName: participantFirstName.trim(),
      participantLastName: participantLastName.trim(),
      participantDate,
      firstName: participantFirstName.trim(),
      lastName: participantLastName.trim(),
      date: participantDate,
      ...(isMinor
        ? {
            guardianFirstName: guardianFirstName.trim(),
            guardianLastName: guardianLastName.trim(),
            guardianRelationship: resolvedGuardianRelationship,
          }
        : {}),
    };

    const applyToAllFlag = applyToAllCount > 0 && applyToAll ? { applyToAll: true } : {};

    if (signatureMode === 'type') {
      onSubmit({
        signatureType: 'type',
        signatureText: typedSignature.trim(),
        filledData,
        ...applyToAllFlag,
      });
      return;
    }

    if (isCapturing.current || typeof svgRef.current?.toDataURL !== 'function') return;
    isCapturing.current = true;
    svgRef.current.toDataURL((base64: string) => {
      isCapturing.current = false;
      onSubmit({ signatureType: 'draw', signatureBase64: base64, filledData, ...applyToAllFlag });
    });
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <StatusBar backgroundColor={myColors.white} barStyle={'dark-content'} />
      <SafeAreaProvider>
        <SafeAreaView style={{ flex: 1, backgroundColor: myColors.white }} edges={['bottom']}>
          <SafeAreaView style={styles.header} edges={['top']}>
            <View style={styles.headerRow}>
              <Pressable hitSlop={20} onPress={onClose}>
                <BackSvg />
              </Pressable>
              <Text style={styles.headerTitle} numberOfLines={1} ellipsizeMode="tail">
                Sign Here
              </Text>
            </View>
          </SafeAreaView>

          <ScrollView
            style={styles.body}
            contentContainerStyle={styles.bodyContent}
            scrollEnabled={scrollEnabled}
            keyboardShouldPersistTaps="handled">
            <View style={styles.guestRow}>
              <View style={[styles.guestAvatar, { backgroundColor: palette.bg }]}>
                <Text style={[styles.guestAvatarTxt, { color: palette.text }]}>
                  {getGuestInitials(guest.firstName, guest.lastName)}
                </Text>
              </View>
              <View style={styles.guestNameRow}>
                <Text style={styles.guestName}>
                  {guest.firstName} {guest.lastName}
                </Text>
                {genderCode ? (
                  <View style={styles.guestGenderBadge}>
                    <Text style={styles.guestGenderTxt}>{genderCode}</Text>
                  </View>
                ) : null}
              </View>
              {guest.email || guest.phone ? (
                <Text style={styles.guestDetail}>
                  {[guest.email, guest.phone].filter(Boolean).join(' • ')}
                </Text>
              ) : null}
            </View>

            {clubName ? <Text style={styles.clubName}>{clubName}</Text> : null}

            {isLoadingWaiver ? (
              <Text style={styles.waiverSectionBody}>Loading waiver...</Text>
            ) : (
              <>
                <Text style={styles.waiverHeading}>
                  {waiver?.name ?? 'Waiver and Release of Liability'}
                </Text>
                {waiver?.content ? (
                  <View style={styles.waiverSection}>
                    {expandedWaivers.main ? (
                      <HtmlText html={waiver.content} style={styles.waiverSectionBody} />
                    ) : null}
                    <Pressable
                      style={styles.viewWaiverBtn}
                      onPress={() => toggleWaiverExpanded('main')}>
                      <DocSvg width={normalize(18)} height={normalize(18)} />
                      <Text style={styles.viewWaiverTxt}>
                        {expandedWaivers.main ? 'Hide Waiver' : 'View Full Waiver'}
                      </Text>
                    </Pressable>
                  </View>
                ) : null}
                {additionalWaivers.map(w => (
                  <View key={w.id} style={styles.waiverSection}>
                    <Text style={styles.waiverSectionTitle}>{w.name}</Text>
                    {expandedWaivers[w.id] ? (
                      <HtmlText html={w.content} style={styles.waiverSectionBody} />
                    ) : null}
                    <Pressable
                      style={styles.viewWaiverBtn}
                      onPress={() => toggleWaiverExpanded(String(w.id))}>
                      <DocSvg width={normalize(18)} height={normalize(18)} />
                      <Text style={styles.viewWaiverTxt}>
                        {expandedWaivers[w.id] ? 'Hide Waiver' : 'View Full Waiver'}
                      </Text>
                    </Pressable>
                  </View>
                ))}
              </>
            )}

            {hideSigningFor ? null : (
              <SigningForToggle signingFor={signingFor} onSigningForChange={changeSigningFor} />
            )}

            <Text style={styles.formHeading}>Participant</Text>
            <View style={{ width: '100%', gap: normalize(12) }}>
              <Input
                placeholder="First Name"
                value={participantFirstName}
                onChangeText={setParticipantFirstName}
              />
              <Input
                placeholder="Last Name"
                value={participantLastName}
                onChangeText={setParticipantLastName}
              />
              <DateField
                value={participantDate}
                onChange={setParticipantDate}
                placeholder="Date"
              />
            </View>

            {isMinor ? (
              <GuardianFields
                guardianFirstName={guardianFirstName}
                onGuardianFirstNameChange={setGuardianFirstName}
                guardianLastName={guardianLastName}
                onGuardianLastNameChange={setGuardianLastName}
                guardianRelationship={guardianRelationship}
                onGuardianRelationshipChange={setGuardianRelationship}
                guardianRelationshipOther={guardianRelationshipOther}
                onGuardianRelationshipOtherChange={setGuardianRelationshipOther}
              />
            ) : null}

            <View style={{ marginTop: normalize(4) }}>
              <Checkbox
                checked={agreed}
                onPress={() => setAgreed(v => !v)}
                label="I have read and agree to all waiver terms and confirm my initials are my own."
              />
            </View>

            {applyToAllCount > 0 ? (
              <View style={{ marginTop: normalize(4) }}>
                <Checkbox
                  checked={applyToAll}
                  onPress={() => setApplyToAll(v => !v)}
                  label={`Sign as Family Owner for all ${applyToAllCount + 1} selected members`}
                />
              </View>
            ) : null}

            <View style={styles.signatureHeaderRow}>
              <Text style={styles.formHeading}>Signature</Text>
              <View style={styles.signatureModeToggle}>
                <Pressable
                  onPress={() => setSignatureMode('draw')}
                  style={[
                    styles.signatureModeBtn,
                    signatureMode === 'draw' && styles.signatureModeBtnActive,
                  ]}>
                  <Text
                    style={[
                      styles.signatureModeTxt,
                      signatureMode === 'draw' && styles.signatureModeTxtActive,
                    ]}>
                    Draw
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setSignatureMode('type')}
                  style={[
                    styles.signatureModeBtn,
                    signatureMode === 'type' && styles.signatureModeBtnActive,
                  ]}>
                  <Text
                    style={[
                      styles.signatureModeTxt,
                      signatureMode === 'type' && styles.signatureModeTxtActive,
                    ]}>
                    Type
                  </Text>
                </Pressable>
              </View>
            </View>

            {signatureMode === 'type' ? (
              <View style={{ width: '100%', gap: normalize(12) }}>
                <Input
                  placeholder={isMinor ? 'Parent/Guardian Signature' : 'Signature'}
                  value={typedSignature}
                  onChangeText={setTypedSignature}
                  contentStyle={{
                    fontFamily: selectedSignatureFont.fontFamily,
                    fontSize: normalize(selectedSignatureFont.fontSize),
                  }}
                />
                {typedSignature.trim().length > 0 ? (
                  <View style={styles.fontDropdown}>
                    {SIGNATURE_FONTS.map((sf, i) => (
                      <Pressable
                        key={sf.key}
                        onPress={() => setSignatureFontKey(sf.key)}
                        style={[
                          styles.fontDropdownOption,
                          i === 0 && styles.fontDropdownOptionFirst,
                          signatureFontKey === sf.key && styles.fontDropdownOptionSelected,
                        ]}>
                        <Text
                          style={[
                            styles.signaturePreviewTxt,
                            { fontFamily: sf.fontFamily, fontSize: normalize(sf.fontSize) },
                          ]}
                          numberOfLines={1}>
                          {typedSignature}
                        </Text>
                        <Text style={styles.fontDropdownOptionLabel}>{sf.label}</Text>
                      </Pressable>
                    ))}
                  </View>
                ) : null}
                {typedSignature.length > 0 ? (
                  <Pressable onPress={() => setTypedSignature('')} style={styles.drawClearBtn}>
                    <Text style={styles.drawClearTxt}>Clear</Text>
                  </Pressable>
                ) : null}
              </View>
            ) : (
              <View style={{ width: '100%' }}>
                <View
                  style={styles.drawPad}
                  onLayout={e => {
                    padSize.current = {
                      width: e.nativeEvent.layout.width,
                      height: e.nativeEvent.layout.height,
                    };
                  }}
                  {...panResponder.panHandlers}>
                  <Svg ref={svgRef} style={StyleSheet.absoluteFill}>
                    {strokes.map((points, i) => (
                      <Path
                        key={i}
                        d={smoothPath(points)}
                        stroke={myColors.neutral30}
                        strokeWidth={2.5}
                        fill="none"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    ))}
                  </Svg>
                  {!hasDrawnSignature ? (
                    <Text style={styles.drawPlaceholder}>Draw your signature here</Text>
                  ) : null}
                </View>
                {strokes.length > 0 ? (
                  <Pressable onPress={() => setStrokes([])} style={styles.drawClearBtn}>
                    <Text style={styles.drawClearTxt}>Clear</Text>
                  </Pressable>
                ) : null}
              </View>
            )}

            <Text style={styles.disclaimer}>
              By signing, you agree this is a legally binding electronic signature.
            </Text>
          </ScrollView>

          <View style={styles.footer}>
            <Button
              style={{ width: '100%' }}
              onPress={handleSubmit}
              disabled={!isValid || isSubmitting}
              isLoading={isSubmitting}
              title="Submit & Continue"
            />
          </View>
          {visible && <Toast config={toastConfig} props={{ host: 'sign-waiver-modal' }} />}
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
};

export default SignWaiverModal;

const styles = StyleSheet.create({
  header: {
    paddingTop: normalize(20),
    paddingBottom: normalize(24),
    paddingHorizontal: normalize(16),
    backgroundColor: myColors.white,
    borderBottomLeftRadius: normalize(16),
    borderBottomRightRadius: normalize(16),
    shadowColor: '#6D6D6D',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 24,
    elevation: 6,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(12),
  },
  headerTitle: {
    flexShrink: 1,
    fontFamily: font[600],
    fontWeight: '600',
    fontSize: normalize(16),
    color: '#505050',
  },
  body: {
    flex: 1,
    backgroundColor: myColors.white,
  },
  bodyContent: {
    paddingHorizontal: normalize(24),
    paddingTop: normalize(24),
    paddingBottom: normalize(40),
    gap: normalize(4),
  },
  guestRow: {
    alignItems: 'flex-start',
    gap: normalize(8),
    marginBottom: normalize(16),
  },
  guestAvatar: {
    width: normalize(88),
    height: normalize(88),
    borderRadius: normalize(44),
    alignItems: 'center',
    justifyContent: 'center',
  },
  guestAvatarTxt: {
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(30),
  },
  guestNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(6),
  },
  guestName: {
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(18),
    color: myColors.neutral30,
  },
  guestGenderBadge: {
    backgroundColor: myColors.neutral90,
    borderRadius: normalize(3),
    paddingHorizontal: normalize(6),
  },
  guestGenderTxt: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: myColors.neutral30,
  },
  guestDetail: {
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.neutral,
  },
  clubName: {
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(16),
    color: myColors.neutral30,
    marginBottom: normalize(16),
  },
  waiverHeading: {
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(16),
    color: myColors.neutral30,
    marginBottom: normalize(8),
  },
  waiverSection: {
    marginBottom: normalize(12),
  },
  waiverSectionTitle: {
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(14),
    color: myColors.neutral30,
    marginBottom: normalize(4),
  },
  waiverSectionBody: {
    fontFamily: font[400],
    fontSize: normalize(13),
    lineHeight: normalize(20),
    color: myColors.neutral40,
    marginBottom: normalize(8),
  },
  viewWaiverBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: normalize(6),
    paddingVertical: normalize(8),
  },
  viewWaiverTxt: {
    fontFamily: font[600],
    fontWeight: '600',
    fontSize: normalize(14),
    color: myColors.primary,
  },
  formHeading: {
    fontFamily: font[700],
    fontWeight: '700',
    fontSize: normalize(14),
    color: myColors.neutral30,
    marginTop: normalize(20),
    marginBottom: normalize(12),
  },
  signatureHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  signatureModeToggle: {
    flexDirection: 'row',
    backgroundColor: myColors.neutral95,
    borderRadius: normalize(4),
    padding: normalize(2),
  },
  signatureModeBtn: {
    paddingHorizontal: normalize(16),
    paddingVertical: normalize(6),
    borderRadius: normalize(3),
  },
  signatureModeBtnActive: {
    backgroundColor: myColors.primary,
  },
  signatureModeTxt: {
    fontFamily: font[600],
    fontSize: normalize(13),
    color: myColors.neutral40,
  },
  signatureModeTxtActive: {
    color: myColors.white,
  },
  fontDropdown: {
    width: '100%',
    borderRadius: normalize(4),
    borderWidth: 1,
    borderColor: myColors.neutral90,
    backgroundColor: myColors.white,
    overflow: 'hidden',
  },
  fontDropdownOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: normalize(56),
    paddingHorizontal: normalize(16),
    borderTopWidth: 1,
    borderTopColor: myColors.neutral90,
  },
  fontDropdownOptionFirst: {
    borderTopWidth: 0,
  },
  fontDropdownOptionSelected: {
    backgroundColor: myColors.primary99,
  },
  fontDropdownOptionLabel: {
    fontFamily: font[400],
    fontSize: normalize(12),
    color: myColors.neutral70,
  },
  signaturePreviewTxt: {
    color: myColors.neutral30,
  },
  drawPad: {
    height: normalize(160),
    borderRadius: normalize(4),
    borderWidth: 1,
    borderColor: myColors.neutral90,
    backgroundColor: myColors.neutral99,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  drawPlaceholder: {
    fontFamily: font[400],
    fontSize: normalize(13),
    color: myColors.neutral70,
  },
  drawClearBtn: {
    alignSelf: 'flex-end',
    marginTop: normalize(8),
  },
  drawClearTxt: {
    fontFamily: font[600],
    fontSize: normalize(13),
    color: myColors.primary,
  },
  disclaimer: {
    fontFamily: font[400],
    fontSize: normalize(14),
    lineHeight: normalize(24),
    color: '#46454F',
    marginTop: normalize(16),
  },
  footer: {
    backgroundColor: myColors.white,
    paddingHorizontal: normalize(16),
    paddingTop: normalize(16),
    paddingBottom: normalize(16),
    shadowColor: '#6D6D6D',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 8,
  },
});
