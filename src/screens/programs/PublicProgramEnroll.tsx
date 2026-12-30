import moment from 'moment';
import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import InAppBrowser from 'react-native-inappbrowser-reborn';
import { ScrollView } from 'react-native-gesture-handler';
import Svg, { Path } from 'react-native-svg';
import {
  initPaymentSheet,
  presentPaymentSheet,
} from '@stripe/stripe-react-native';
import AddressAutocomplete, { ResolvedAddress } from '../../components/AddressAutocomplete';
import Button from '../../components/Button';
import Checkbox from '../../components/CheckBox';
import DropdownComponent from '../../components/DropdownComponent';
import HtmlText from '../../components/HtmlText';
import Input from '../../components/TextInput';
import MyHeader from '../../components/MyHeader';
import WaiverGuardianFields, { resolveGuardianRelationship } from '../../components/WaiverGuardianFields';
import { genders } from '../../constants/data';
import font from '../../constants/font.style';
import { myColors } from '../../constants/theme';
import { normalize } from '../../utils/responsive';
import { useGlobalStyles } from '../../constants/golobalStyle';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  enrollPublicProgramAction,
  getPublicProgramAction,
  getPublicProgramWaiverAction,
} from '../../services/V1/actions';

const SIGNATURE_FONTS = [
  { key: 'sacramento', label: 'Sacramento', fontFamily: 'Sacramento-Regular', fontSize: 26 },
  { key: 'greatVibes', label: 'Great Vibes', fontFamily: 'GreatVibes-Regular', fontSize: 24 },
  { key: 'pacifico', label: 'Pacifico', fontFamily: 'Pacifico-Regular', fontSize: 20 },
];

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

// Memoized per-stroke path: a finished stroke's `points` array keeps the same
// reference across renders (only the in-progress stroke's array is replaced),
// so this skips recomputing the smoothed path for every already-drawn stroke
// on each new touch-move point.
const SignatureStrokePath = memo(function SignatureStrokePath({
  points,
}: {
  points: { x: number; y: number }[];
}) {
  const d = useMemo(() => smoothPath(points), [points]);
  return (
    <Path
      d={d}
      stroke={myColors.neutral30}
      strokeWidth={2.5}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
});

export default function PublicProgramEnroll({ route, navigation }: any) {
  const { token } = route.params ?? {};
  const globalStyles = useGlobalStyles();

  const [loadingWaiver, setLoadingWaiver] = useState(true);
  const [waiverInfo, setWaiverInfo] = useState<{ required: boolean; waiver: any } | null>(null);
  const [programInfo, setProgramInfo] = useState<{
    genderBalance?: string;
    waiverDuplicationRule?: string;
  } | null>(null);
  const [stage, setStage] = useState<'form' | 'success' | 'error'>('form');
  const [errorMessage, setErrorMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [gender, setGender] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [zipCode, setZipCode] = useState('');
  const [country, setCountry] = useState('');
  const [addressResolved, setAddressResolved] = useState(false);
  const [signingFor, setSigningFor] = useState<'self' | 'minor'>('self');
  const [guardianFirstName, setGuardianFirstName] = useState('');
  const [guardianLastName, setGuardianLastName] = useState('');
  const [guardianRelationship, setGuardianRelationship] = useState('');
  const [guardianRelationshipOther, setGuardianRelationshipOther] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [signatureMode, setSignatureMode] = useState<'draw' | 'type'>('draw');
  const [typedSignature, setTypedSignature] = useState('');
  const [signatureFontKey, setSignatureFontKey] = useState(SIGNATURE_FONTS[0].key);
  const [strokes, setStrokes] = useState<{ x: number; y: number }[][]>([]);
  const [scrollEnabled, setScrollEnabled] = useState(true);
  const padSize = useRef({ width: 0, height: 0 });
  const svgRef = useRef<any>(null);

  useEffect(() => {
    (async () => {
      try {
        const [waiverData, programData] = await Promise.all([
          getPublicProgramWaiverAction(token),
          getPublicProgramAction(token),
        ]);
        setWaiverInfo(waiverData || { required: false, waiver: null });
        setProgramInfo(programData || null);
      } catch (err: any) {
        setWaiverInfo({ required: false, waiver: null });
      } finally {
        setLoadingWaiver(false);
      }
    })();
  }, [token]);

  const clampToPad = (x: number, y: number) => [
    Math.min(Math.max(x, 0), padSize.current.width || x),
    Math.min(Math.max(y, 0), padSize.current.height || y),
  ];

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
      onPanResponderRelease: () => setScrollEnabled(true),
      onPanResponderTerminate: () => setScrollEnabled(true),
    }),
  ).current;

  const requiresWaiver = !!(waiverInfo?.required && waiverInfo?.waiver);
  const requiresGender = programInfo?.genderBalance === 'equal';
  const requiresAddress = programInfo?.waiverDuplicationRule !== 'allow';
  const isMinor = signingFor === 'minor';
  const resolvedGuardianRelationship = resolveGuardianRelationship(
    guardianRelationship,
    guardianRelationshipOther,
  );
  const selectedSignatureFont =
    SIGNATURE_FONTS.find(sf => sf.key === signatureFontKey) ?? SIGNATURE_FONTS[0];
  const hasDrawnSignature = strokes.length > 0;
  const hasSignature =
    signatureMode === 'type' ? typedSignature.trim().length > 0 : hasDrawnSignature;

  const isValid =
    !!firstName.trim() &&
    !!lastName.trim() &&
    /.+@.+\..+/.test(email.trim()) &&
    (!requiresGender || !!gender) &&
    (!requiresAddress || (!!address.trim() && addressResolved)) &&
    (!requiresWaiver ||
      (agreed &&
        hasSignature &&
        (!isMinor ||
          (!!guardianFirstName.trim() &&
            !!guardianLastName.trim() &&
            !!resolvedGuardianRelationship))));

  const handlePayment = async (
    clientSecret: string,
    customer?: string | null,
    ephemeralKey?: string | null,
  ) => {
    const { error: setupError } = await initPaymentSheet({
      merchantDisplayName: 'CourtMatch',
      returnURL: 'courtmatch://payment',
      paymentIntentClientSecret: clientSecret,
      ...(customer ? { customerId: customer } : {}),
      ...(ephemeralKey ? { customerEphemeralKeySecret: ephemeralKey } : {}),
      applePay: { merchantCountryCode: 'US' },
      allowsDelayedPaymentMethods: false,
      defaultBillingDetails: { name: firstName, email },
    });
    if (setupError) {
      throw new Error(setupError.message);
    }
    const { error: presentError } = await presentPaymentSheet();
    if (presentError) {
      throw new Error(presentError.message);
    }
  };

  const openCheckoutUrl = async (url: string) => {
    try {
      if (await InAppBrowser.isAvailable()) {
        await InAppBrowser.open(url);
      } else {
        await Linking.openURL(url);
      }
    } catch (e) {
      await Linking.openURL(url);
    }
  };

  const handleSubmit = async () => {
    if (!isValid || submitting) return;
    setSubmitting(true);
    try {
      const payload: any = {
        firstName: `${firstName.trim()} ${lastName.trim()}`.trim(),
        email: email.trim(),
        gender: gender || undefined,
        address: address.trim() || undefined,
        city: city.trim() || undefined,
        state: state.trim() || undefined,
        zipCode: zipCode.trim() || undefined,
        country: country.trim() || undefined,
        ...(phone.trim() ? { phone: phone.trim() } : {}),
      };

      if (requiresWaiver) {
        const filledData = {
          signingFor,
          participantFirstName: firstName.trim(),
          participantLastName: lastName.trim(),
          participantDate: moment().format('YYYY-MM-DD'),
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          date: moment().format('YYYY-MM-DD'),
          ...(isMinor
            ? {
                guardianFirstName: guardianFirstName.trim(),
                guardianLastName: guardianLastName.trim(),
                guardianRelationship: resolvedGuardianRelationship,
              }
            : {}),
        };
        payload.waiver =
          signatureMode === 'type'
            ? { waiverId: waiverInfo?.waiver?.id, filledData, signatureType: 'type', signatureText: typedSignature.trim() }
            : await new Promise(resolve => {
                svgRef.current?.toDataURL((base64: string) => {
                  resolve({
                    waiverId: waiverInfo?.waiver?.id,
                    filledData,
                    signatureType: 'draw',
                    signatureBase64: base64,
                  });
                });
              });
      }

      const res: any = await enrollPublicProgramAction(token, payload);

      // Backend response shape for the checkout/payment block isn't guaranteed
      // stable (web's client probes several key names too) — check the common
      // variants rather than a single hardcoded path.
      const checkout = res?.checkout ?? res;
      const clientSecret =
        checkout?.paymentIntent ?? checkout?.client_secret ?? checkout?.clientSecret;
      const checkoutUrl = checkout?.checkoutUrl ?? checkout?.url ?? res?.checkoutUrl;

      if (clientSecret) {
        await handlePayment(clientSecret, checkout?.customer, checkout?.ephemeralKey);
      } else if (checkoutUrl) {
        await openCheckoutUrl(checkoutUrl);
      }

      setStage('success');
    } catch (err: any) {
      // Validation errors (400) carry the real reason in `description` (string
      // or array); `message` alone is often a generic "Bad Request Exception".
      const desc = err?.description;
      const raw =
        (Array.isArray(desc) ? desc.join(', ') : desc) ||
        err?.message ||
        (typeof err === 'string' ? err : '');
      const message = /not been published/i.test(raw)
        ? 'Not Available Yet'
        : raw || 'Link Expired';
      setErrorMessage(message);
      setStage('error');
    } finally {
      setSubmitting(false);
    }
  };

  if (stage === 'success') {
    return (
      <SafeAreaView style={globalStyles.safeArea}>
        <MyHeader title="" icon="back" />
        <View style={styles.centerWrap}>
          <Text style={styles.successIcon}>✓</Text>
          <Text style={styles.successTxt}>You're Enrolled!</Text>
          <Button
            title="Done"
            style={{ marginTop: normalize(24), minWidth: normalize(160) }}
            onPress={() => navigation.popToTop?.() ?? navigation.goBack()}
          />
        </View>
      </SafeAreaView>
    );
  }

  if (stage === 'error') {
    return (
      <SafeAreaView style={globalStyles.safeArea}>
        <MyHeader title="" icon="back" />
        <View style={styles.centerWrap}>
          <Text style={styles.errorTxt}>{errorMessage}</Text>
          <Button
            title="Try Again"
            style={{ marginTop: normalize(24), minWidth: normalize(160) }}
            onPress={() => setStage('form')}
          />
        </View>
      </SafeAreaView>
    );
  }

  if (loadingWaiver) {
    return (
      <SafeAreaView style={globalStyles.safeArea}>
        <MyHeader title="Enroll" icon="back" />
        <View style={styles.centerWrap}>
          <ActivityIndicator size="large" color={myColors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={globalStyles.safeArea}>
      <MyHeader title="Enroll" icon="back" />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={normalize(16)}>
      <ScrollView
        style={{ paddingHorizontal: normalize(16) }}
        contentContainerStyle={{ paddingTop: normalize(16), paddingBottom: normalize(40) }}
        scrollEnabled={scrollEnabled}
        keyboardShouldPersistTaps="handled">
        <Text style={styles.formHeading}>Your Info</Text>
        <View style={{ gap: normalize(12) }}>
          <Input placeholder="First Name" value={firstName} onChangeText={setFirstName} />
          <Input placeholder="Last Name" value={lastName} onChangeText={setLastName} />
          <Input placeholder="Email" value={email} onChangeText={setEmail} keyboardType="email-address" />
          <Input placeholder="Phone (optional)" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
          <DropdownComponent
            label={requiresGender ? 'Gender' : 'Gender (optional)'}
            placeHolder="Select"
            disabled={false}
            required={requiresGender}
            data={genders}
            value={gender ? genders.find(g => g.code === gender) : undefined}
            onValueChange={item => setGender(item.code ?? '')}
          />
          <AddressAutocomplete
            value={address}
            onChangeText={setAddress}
            onEdited={() => {
              setAddressResolved(false);
              setCity('');
              setState('');
              setZipCode('');
              setCountry('');
            }}
            onResolved={(details: ResolvedAddress) => {
              setAddress(details.address);
              setCity(details.city);
              setState(details.state);
              setZipCode(details.zipCode);
              setCountry(details.country);
              setAddressResolved(true);
            }}
          />
        </View>

        {requiresWaiver ? (
          <>
            <WaiverGuardianFields
              signingFor={signingFor}
              onSigningForChange={setSigningFor}
              guardianFirstName={guardianFirstName}
              onGuardianFirstNameChange={setGuardianFirstName}
              guardianLastName={guardianLastName}
              onGuardianLastNameChange={setGuardianLastName}
              guardianRelationship={guardianRelationship}
              onGuardianRelationshipChange={setGuardianRelationship}
              guardianRelationshipOther={guardianRelationshipOther}
              onGuardianRelationshipOtherChange={setGuardianRelationshipOther}
            />

            <Text style={styles.formHeading}>{waiverInfo?.waiver?.name ?? 'Waiver'}</Text>
            {waiverInfo?.waiver?.content ? (
              <View style={{ marginBottom: normalize(12) }}>
                {expanded ? (
                  <HtmlText html={waiverInfo.waiver.content} style={styles.waiverBody} />
                ) : null}
                <Pressable onPress={() => setExpanded(v => !v)}>
                  <Text style={styles.viewWaiverTxt}>
                    {expanded ? 'Hide Waiver' : 'View Full Waiver'}
                  </Text>
                </Pressable>
              </View>
            ) : null}

            <Checkbox
              checked={agreed}
              onPress={() => setAgreed(v => !v)}
              label="I have read and agree to all waiver terms."
            />

            <View style={styles.signatureHeaderRow}>
              <Text style={styles.formHeading}>Signature</Text>
              <View style={styles.signatureModeToggle}>
                <Pressable
                  onPress={() => setSignatureMode('draw')}
                  style={[styles.signatureModeBtn, signatureMode === 'draw' && styles.signatureModeBtnActive]}>
                  <Text style={[styles.signatureModeTxt, signatureMode === 'draw' && styles.signatureModeTxtActive]}>
                    Draw
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setSignatureMode('type')}
                  style={[styles.signatureModeBtn, signatureMode === 'type' && styles.signatureModeBtnActive]}>
                  <Text style={[styles.signatureModeTxt, signatureMode === 'type' && styles.signatureModeTxtActive]}>
                    Type
                  </Text>
                </Pressable>
              </View>
            </View>

            {signatureMode === 'type' ? (
              <View style={{ gap: normalize(12) }}>
                <Input
                  placeholder="Signature"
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
                          style={{ fontFamily: sf.fontFamily, fontSize: normalize(sf.fontSize) }}
                          numberOfLines={1}>
                          {typedSignature}
                        </Text>
                        <Text style={styles.fontDropdownOptionLabel}>{sf.label}</Text>
                      </Pressable>
                    ))}
                  </View>
                ) : null}
              </View>
            ) : (
              <View>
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
                      <SignatureStrokePath key={i} points={points} />
                    ))}
                  </Svg>
                  {!hasDrawnSignature ? (
                    <Text style={styles.drawPlaceholder}>Draw your signature here</Text>
                  ) : null}
                </View>
                {hasDrawnSignature ? (
                  <Pressable onPress={() => setStrokes([])} style={styles.drawClearBtn}>
                    <Text style={styles.drawClearTxt}>Clear</Text>
                  </Pressable>
                ) : null}
              </View>
            )}
          </>
        ) : null}

        <Button
          style={{ marginTop: normalize(24) }}
          title="Submit"
          isLoading={submitting}
          disabled={!isValid || submitting}
          onPress={handleSubmit}
        />
      </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  centerWrap: { alignItems: 'center', justifyContent: 'center', flex: 1, paddingHorizontal: normalize(24) },
  successIcon: {
    fontSize: normalize(40),
    color: myColors.primary,
    marginBottom: normalize(8),
  },
  successTxt: { fontFamily: font[700], fontSize: normalize(20), color: myColors.neutral30, textAlign: 'center' },
  errorTxt: { fontFamily: font[700], fontSize: normalize(18), color: myColors.error, textAlign: 'center' },
  formHeading: {
    fontFamily: font[700],
    fontSize: normalize(14),
    color: myColors.neutral30,
    marginTop: normalize(20),
    marginBottom: normalize(12),
  },
  waiverBody: {
    fontFamily: font[400],
    fontSize: normalize(13),
    lineHeight: normalize(20),
    color: myColors.neutral40,
    marginBottom: normalize(8),
  },
  viewWaiverTxt: {
    fontFamily: font[600],
    fontSize: normalize(14),
    color: myColors.primary,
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
  signatureModeBtnActive: { backgroundColor: myColors.primary },
  signatureModeTxt: { fontFamily: font[600], fontSize: normalize(13), color: myColors.neutral40 },
  signatureModeTxtActive: { color: myColors.white },
  fontDropdown: {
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
  fontDropdownOptionFirst: { borderTopWidth: 0 },
  fontDropdownOptionSelected: { backgroundColor: myColors.primary99 },
  fontDropdownOptionLabel: { fontFamily: font[400], fontSize: normalize(12), color: myColors.neutral70 },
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
  drawPlaceholder: { fontFamily: font[400], fontSize: normalize(13), color: myColors.neutral70 },
  drawClearBtn: { alignSelf: 'flex-end', marginTop: normalize(8) },
  drawClearTxt: { fontFamily: font[600], fontSize: normalize(13), color: myColors.primary },
});
