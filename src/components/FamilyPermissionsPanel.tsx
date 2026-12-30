import { Pressable, StyleSheet, Text, View } from 'react-native';
import TitleText from './TitleText';
import Input from './TextInput';
import DropdownComponent, { DropdownItem } from './DropdownComponent';
import {
  PermCupSvg,
  PermChatSvg,
  PermLessonSvg,
  PermProfileSvg,
  PermPurchaseSvg,
  PermReservationSvg,
  PermShieldSvg,
  RadioSelectedSvg,
} from '../assets/icons';
import font from '../constants/font.style';
import { myColors } from '../constants/theme';
import { normalize } from '../utils/responsive';
import { ChatMode, FamilyPermissionSettings } from '../screens/profile/familyPermissions';

const hours: DropdownItem<string>[] = Array.from({ length: 18 }, (_, i) => i + 6).map(h => ({
  value: String(h),
  label: `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? 'AM' : 'PM'}`,
}));

const chatOptions: { value: ChatMode; label: string }[] = [
  { value: 'none', label: 'No Chat' },
  { value: 'no_adult', label: 'No adult chat' },
  { value: 'selected', label: 'Selected members only' },
  { value: 'family', label: 'Family only' },
  { value: 'unrestricted', label: 'No restrictions' },
];

const Radio = ({
  selected,
  label,
  onPress,
}: {
  selected: boolean;
  label: string;
  onPress: () => void;
}) => (
  <Pressable style={styles.radioRow} onPress={onPress}>
    <View style={styles.radioBox}>
      {selected ? (
        <RadioSelectedSvg width={normalize(21.5)} height={normalize(21.5)} />
      ) : (
        <View style={styles.radioOff} />
      )}
    </View>
    <TitleText color={myColors.neutral30} size={14} lh={24} numberOfLines={0} style={{ flex: 1 }}>
      {label}
    </TitleText>
  </Pressable>
);

const Card = ({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) => (
  <View style={styles.card}>
    <View style={styles.cardHeader}>
      {icon}
      <TitleText color={myColors.neutral30} weight={700} size={14} lh={24} numberOfLines={0} style={{ flex: 1 }}>
        {title}
      </TitleText>
    </View>
    <View>{children}</View>
  </View>
);

const AmountRow = ({
  label,
  value,
  suffix,
  onChange,
}: {
  label: string;
  value: string;
  suffix: string;
  onChange: (v: string) => void;
}) => (
  <View style={styles.amountRow}>
    <Input
      value={value}
      onChangeText={v => onChange(v.replace(/[^\d.]/g, ''))}
      keyboardType="numeric"
      placeholder={`${label} *`}
      containerStyle={styles.amountInput}
    />
    <TitleText color={myColors.neutral30} size={14} lh={24}>
      {suffix}
    </TitleText>
  </View>
);

interface Props {
  firstName: string;
  possessive?: string;
  settings: FamilyPermissionSettings;
  onChange: (patch: Partial<FamilyPermissionSettings>) => void;
}

const FamilyPermissionsPanel = ({ firstName, possessive = 'their', settings, onChange }: Props) => (
  <View style={styles.panel}>
    <View style={styles.infoBox}>
      <PermShieldSvg width={normalize(24)} height={normalize(24)} />
      <TitleText color={myColors.neutral30} size={14} lh={24} numberOfLines={0} style={{ flex: 1 }}>
        {'These controls apply only when '}
        <Text style={styles.bold}>{firstName}</Text>
        {' is signed in '}
        <Text style={styles.bold}>{'as a family member'}</Text>
        {`. They don't limit what you can do on ${possessive} behalf.`}
      </TitleText>
    </View>

    <Card icon={<PermChatSvg width={normalize(24)} height={normalize(24)} />} title="Chat">
      {chatOptions.map(o => (
        <Radio
          key={o.value}
          selected={settings.chat === o.value}
          label={o.label}
          onPress={() => onChange({ chat: o.value })}
        />
      ))}
    </Card>

    <Card icon={<PermPurchaseSvg width={normalize(24)} height={normalize(24)} />} title="Purchase . POS & Rentals">
      <Radio selected={settings.purchase === 'none'} label="No purchases" onPress={() => onChange({ purchase: 'none' })} />
      <Radio selected={settings.purchase === 'limit'} label="Purchase limit" onPress={() => onChange({ purchase: 'limit' })} />
      {settings.purchase === 'limit' ? (
        <AmountRow label="Dollar Amount e.g. 50" value={settings.purchaseLimit} suffix="/ Month" onChange={v => onChange({ purchaseLimit: v })} />
      ) : null}
      <Radio selected={settings.purchase === 'request'} label="Purchase request — notifies you first" onPress={() => onChange({ purchase: 'request' })} />
      <Radio selected={settings.purchase === 'unrestricted'} label="No restrictions" onPress={() => onChange({ purchase: 'unrestricted' })} />
    </Card>

    <Card icon={<PermReservationSvg width={normalize(24)} height={normalize(24)} />} title="Reservations">
      <Radio selected={settings.reservations === 'none'} label="No self-booking" onPress={() => onChange({ reservations: 'none' })} />
      <Radio selected={settings.reservations === 'window'} label="Limited time window" onPress={() => onChange({ reservations: 'window' })} />
      {settings.reservations === 'window' ? (
        <View style={styles.timeRow}>
          <DropdownComponent
            labelInside
            data={hours}
            value={hours.find(h => h.value === settings.windowStart)}
            disabled={false}
            label="Earliest"
            placeHolder="Select time"
            containerStyle={styles.half}
            onValueChange={h => onChange({ windowStart: h.value })}
          />
          <DropdownComponent
            labelInside
            data={hours}
            value={hours.find(h => h.value === settings.windowEnd)}
            disabled={false}
            label="Latest"
            placeHolder="Select time"
            containerStyle={styles.half}
            onValueChange={h => onChange({ windowEnd: h.value })}
          />
        </View>
      ) : null}
      <Radio selected={settings.reservations === 'unrestricted'} label="No restrictions" onPress={() => onChange({ reservations: 'unrestricted' })} />
    </Card>

    <Card icon={<PermCupSvg width={normalize(24)} height={normalize(24)} />} title="Leagues & tournaments">
      <Radio selected={settings.leagues === 'none'} label="No self-enrollment" onPress={() => onChange({ leagues: 'none' })} />
      <Radio selected={settings.leagues === 'cost'} label="Limited by cost" onPress={() => onChange({ leagues: 'cost' })} />
      {settings.leagues === 'cost' ? (
        <AmountRow label="Dollar Amount e.g. 50" value={settings.leagueCostLimit} suffix="/ Entry" onChange={v => onChange({ leagueCostLimit: v })} />
      ) : null}
      <Radio selected={settings.leagues === 'unrestricted'} label="No restrictions" onPress={() => onChange({ leagues: 'unrestricted' })} />
    </Card>

    <Card icon={<PermProfileSvg width={normalize(24)} height={normalize(24)} />} title="Member profile">
      <Radio selected={settings.profile === 'hidden'} label="Hidden" onPress={() => onChange({ profile: 'hidden' })} />
      <Radio selected={settings.profile === 'unrestricted'} label="No restrictions" onPress={() => onChange({ profile: 'unrestricted' })} />
    </Card>

    <Card icon={<PermLessonSvg width={normalize(24)} height={normalize(24)} />} title="Lessons">
      <Radio selected={settings.lessons === 'none'} label="No self-booking" onPress={() => onChange({ lessons: 'none' })} />
      <Radio selected={settings.lessons === 'cost'} label="Limited by cost" onPress={() => onChange({ lessons: 'cost' })} />
      {settings.lessons === 'cost' ? (
        <AmountRow label="Dollar Amount e.g. 50" value={settings.lessonCostLimit} suffix="/ Lesson" onChange={v => onChange({ lessonCostLimit: v })} />
      ) : null}
      <Radio selected={settings.lessons === 'unrestricted'} label="No restrictions" onPress={() => onChange({ lessons: 'unrestricted' })} />
    </Card>
  </View>
);

export default FamilyPermissionsPanel;

const styles = StyleSheet.create({
  panel: { gap: normalize(16) },
  bold: { fontFamily: font[700], fontWeight: '700' },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: normalize(4),
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(8),
    borderRadius: normalize(4),
    backgroundColor: myColors.infoBg,
  },
  card: {
    gap: normalize(8),
    paddingHorizontal: normalize(8),
    paddingVertical: normalize(12),
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(4),
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: normalize(4),
    paddingHorizontal: normalize(8),
  },
  radioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: normalize(40),
    paddingHorizontal: normalize(8),
    gap: normalize(8),
  },
  radioBox: {
    width: normalize(24),
    height: normalize(24),
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOff: {
    width: normalize(20),
    height: normalize(20),
    borderRadius: normalize(12),
    borderWidth: 1.5,
    borderColor: myColors.neutral,
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: normalize(8),
    paddingHorizontal: normalize(8),
  },
  amountInput: { flex: 1 },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(16),
    paddingHorizontal: normalize(8),
  },
  half: { flex: 1 },
});
