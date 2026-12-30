import React, { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GOOGLE_PLACES_API_KEY } from '@env';
import Input from './TextInput';
import font from '../constants/font.style';
import { myColors } from '../constants/theme';
import { normalize } from '../utils/responsive';

// Mirrors court-reservation-web's public.tsx address field: Google Places
// Autocomplete (legacy JSON endpoints, 300ms debounce, 3-char minimum),
// resolved via Place Details into street line / city / state / zip / country.

export type ResolvedAddress = {
  address: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
};

type Props = {
  value: string;
  onChangeText: (text: string) => void;
  onResolved: (details: ResolvedAddress) => void;
  onEdited: () => void;
};

const findComponent = (components: any[], type: string, useShortName = false) => {
  const c = components.find(comp => comp.types?.includes(type));
  if (!c) return '';
  return useShortName ? c.short_name : c.long_name;
};

const AddressAutocomplete: React.FC<Props> = ({ value, onChangeText, onResolved, onEdited }) => {
  const [predictions, setPredictions] = useState<any[]>([]);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fetchPredictions = async (input: string) => {
    try {
      const res = await fetch(
        `https://maps.googleapis.com/maps/api/place/autocomplete/json?input=${encodeURIComponent(
          input,
        )}&key=${GOOGLE_PLACES_API_KEY}`,
      );
      const data = await res.json();
      setPredictions(data?.predictions ?? []);
    } catch {
      setPredictions([]);
    }
  };

  const handleChangeText = (text: string) => {
    onChangeText(text);
    onEdited();
    setPredictions([]);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    const trimmed = text.trim();
    if (trimmed.length < 3) return;
    debounceRef.current = setTimeout(() => fetchPredictions(trimmed), 300);
  };

  const selectPrediction = async (prediction: any) => {
    setPredictions([]);
    try {
      const res = await fetch(
        `https://maps.googleapis.com/maps/api/place/details/json?place_id=${prediction.place_id}&fields=formatted_address,address_components&key=${GOOGLE_PLACES_API_KEY}`,
      );
      const data = await res.json();
      const components: any[] = data?.result?.address_components ?? [];
      const streetLine = [
        findComponent(components, 'street_number'),
        findComponent(components, 'route', true),
      ]
        .filter(Boolean)
        .join(' ')
        .trim();
      const resolvedAddress =
        streetLine || String(data?.result?.formatted_address ?? prediction.description).split(',')[0];

      onChangeText(resolvedAddress);
      onResolved({
        address: resolvedAddress,
        city:
          findComponent(components, 'locality', true) ||
          findComponent(components, 'postal_town', true) ||
          findComponent(components, 'sublocality', true),
        state: findComponent(components, 'administrative_area_level_1'),
        zipCode: findComponent(components, 'postal_code'),
        country: findComponent(components, 'country'),
      });
    } catch {
      // leave the typed text as-is; onResolved never fires so the caller's
      // "resolved" flag stays false and submission stays blocked
    }
  };

  return (
    <View>
      <Input placeholder="Start typing your address" value={value} onChangeText={handleChangeText} />
      {predictions.length > 0 ? (
        <View style={styles.dropdown}>
          {predictions.map((p, i) => (
            <Pressable
              key={p.place_id}
              style={[styles.option, i === 0 && styles.optionFirst]}
              onPress={() => selectPrediction(p)}>
              <Text style={styles.optionTxt} numberOfLines={2}>
                {p.description}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
};

export default AddressAutocomplete;

const styles = StyleSheet.create({
  dropdown: {
    borderWidth: 1,
    borderColor: myColors.neutral90,
    borderRadius: normalize(4),
    backgroundColor: myColors.white,
    marginTop: normalize(4),
    overflow: 'hidden',
  },
  option: {
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(10),
    borderTopWidth: 1,
    borderTopColor: myColors.neutral95,
  },
  optionFirst: { borderTopWidth: 0 },
  optionTxt: { fontFamily: font[400], fontSize: normalize(13), color: myColors.neutral30 },
});
