import React, { useEffect, useState } from 'react';
import { View, ViewStyle } from 'react-native';
import Input from '../../../components/TextInput';

export interface PriceTier {
  id: string;
  playerCountFrom: number | '';
  playerCountTo: number | '';
  price: number;
}

export interface SportActive {
  sportId: number;
  levelFrom: number | null;
  levelTo: number | null;
  priceTiers: PriceTier[];
}

export interface TimeSlot {
  id: string;
  from: string;
  to: string;
}

export interface DayAvailability {
  day: string;
  dayInitial: string;
  isAvailable: boolean;
  timeSlots: TimeSlot[];
}

export const DAY_NAMES: DayAvailability[] = [
  { day: 'Sunday', dayInitial: 'S', isAvailable: false, timeSlots: [] },
  { day: 'Monday', dayInitial: 'M', isAvailable: false, timeSlots: [] },
  { day: 'Tuesday', dayInitial: 'T', isAvailable: false, timeSlots: [] },
  { day: 'Wednesday', dayInitial: 'W', isAvailable: false, timeSlots: [] },
  { day: 'Thursday', dayInitial: 'T', isAvailable: false, timeSlots: [] },
  { day: 'Friday', dayInitial: 'F', isAvailable: false, timeSlots: [] },
  { day: 'Saturday', dayInitial: 'S', isAvailable: false, timeSlots: [] },
];

let tierIdCounter = 0;
export const makeTierId = () => `tier-${++tierIdCounter}`;

/**
 * Converts a raw coach doc's `sports` (new levelFrom/levelTo/priceTiers shape,
 * or the legacy single-levelId shape) into editable SportActive[] state.
 */
export function normalizeCoachSports(
  coachSports: any[],
  hourlyRate?: number,
): SportActive[] {
  return coachSports.map((s: any) => {
    if (s.levelFrom != null && s.priceTiers?.length) {
      return {
        sportId: s.sportId,
        levelFrom: s.levelFrom,
        levelTo: s.levelTo,
        priceTiers: s.priceTiers.map((tt: any) => ({
          id: makeTierId(),
          playerCountFrom: tt.playerCountFrom ?? '',
          playerCountTo: tt.playerCountTo ?? '',
          price: tt.price,
        })),
      };
    }
    const levelId = s.levelId;
    return {
      sportId: s.sportId,
      levelFrom: levelId,
      levelTo: levelId,
      priceTiers: [
        {
          id: makeTierId(),
          playerCountFrom: 1,
          playerCountTo: 1,
          price: hourlyRate ?? 0,
        },
      ],
    };
  });
}

/**
 * Returns a translation key for the first validation failure found, or null
 * if every sport/tier is valid. Mirrors the backend's accepted shape, since
 * the API applies no server-side validation on these fields itself.
 */
export function validateSportsPricing(
  sports: SportActive[],
  getLevelOptions: (sportId: number) => { id: number }[],
): string | null {
  if (!sports.length) return 'select_at_least_one_sport';

  const levelInvalid = sports.some(s => {
    const lf = getLevelOptions(s.sportId);
    const fromIdx = lf.findIndex(o => o.id == s.levelFrom);
    const toIdx = lf.findIndex(o => o.id == s.levelTo);
    return (
      s.levelFrom == null ||
      s.levelTo == null ||
      fromIdx === -1 ||
      toIdx === -1 ||
      fromIdx > toIdx
    );
  });
  if (levelInvalid) return 'coach_level_required';

  const tierCountInvalid = sports.some(
    s =>
      s.priceTiers.length > 1 &&
      s.priceTiers.some(
        tier =>
          tier.playerCountFrom === '' ||
          tier.playerCountTo === '' ||
          typeof tier.playerCountFrom !== 'number' ||
          typeof tier.playerCountTo !== 'number' ||
          isNaN(tier.playerCountFrom) ||
          isNaN(tier.playerCountTo),
      ),
  );
  if (tierCountInvalid) return 'coach_tier_count_required';

  const tierRangeInvalid = sports.some(s =>
    s.priceTiers.some(
      tier =>
        typeof tier.playerCountFrom === 'number' &&
        typeof tier.playerCountTo === 'number' &&
        tier.playerCountFrom > tier.playerCountTo,
    ),
  );
  if (tierRangeInvalid) return 'coach_tier_range_invalid';

  const priceInvalid = sports.some(s =>
    s.priceTiers.some(
      tier => typeof tier.price !== 'number' || isNaN(tier.price) || tier.price <= 0,
    ),
  );
  if (priceInvalid) return 'coach_price_required';

  return null;
}

/** Shapes local editor state into the `FacilityCoachUpsertDto.sports` payload. */
export function toCoachSportsPayload(sports: SportActive[]) {
  return sports.map(s => ({
    sportId: Number(s.sportId),
    levelFrom: Number(s.levelFrom),
    levelTo: Number(s.levelTo),
    priceTiers: s.priceTiers.map(tier => ({
      playerCountFrom: tier.playerCountFrom === '' ? null : Number(tier.playerCountFrom),
      playerCountTo: tier.playerCountTo === '' ? null : Number(tier.playerCountTo),
      price: Number(tier.price),
    })),
  }));
}

/**
 * Numeric field backed by local text state. The displayed text is NOT
 * round-tripped through the parsed parent value on every keystroke, which is
 * what caused the cursor to jump left/right while typing. Parent state is only
 * updated via onChangeNumber; the local text re-syncs from `value` only when
 * the parsed local text no longer matches it (e.g. programmatic changes).
 */
export const TierNumberInput = React.memo(function TierNumberInput({
  value,
  integer,
  placeholder,
  containerStyle,
  onChangeNumber,
}: {
  value: number | '' | null;
  integer?: boolean;
  placeholder?: string;
  containerStyle?: ViewStyle;
  onChangeNumber: (n: number | '') => void;
}) {
  const isEmpty = (v: number | '' | null) => v === '' || v == null;
  const [text, setText] = useState(isEmpty(value) ? '' : String(value));

  useEffect(() => {
    const parsed =
      text === '' ? '' : integer ? parseInt(text, 10) : parseFloat(text);
    const normalized =
      parsed === '' || isNaN(parsed as number) ? '' : (parsed as number);
    if (normalized !== value) {
      setText(isEmpty(value) ? '' : String(value));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <View style={containerStyle}>
      <Input
        value={text}
        keyboardType="numeric"
        placeholder={placeholder}
        onChangeText={(val: string) => {
          setText(val);
          const v = val.trim();
          if (v === '') {
            onChangeNumber('');
            return;
          }
          const n = integer ? parseInt(v, 10) : parseFloat(v);
          onChangeNumber(isNaN(n) ? '' : n);
        }}
      />
    </View>
  );
});
