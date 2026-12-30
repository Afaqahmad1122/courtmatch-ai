import React from 'react';
import {View, StyleSheet} from 'react-native';
import Svg, {Path, Rect, G, Defs, ClipPath} from 'react-native-svg';
import {normalize} from '../../../utils/responsive';

// Glyph kinds matching the web TournamentFormatTab icons.
type GlyphKind = 'single' | 'double' | 'roundrobin' | 'rotate' | 'cup';

const STROKE = '#46454F';

// Per-format icon stacks (web round_robin_single/double show two icons).
const FORMAT_GLYPHS: Record<string, GlyphKind[]> = {
  single_elimination: ['single'],
  double_elimination: ['double'],
  round_robin: ['roundrobin'],
  round_robin_single: ['roundrobin', 'single'],
  round_robin_double: ['roundrobin', 'double'],
  round_robin_rotate: ['rotate'],
  calcutta: ['cup'],
};

const BG: Record<GlyphKind, string> = {
  single: '#F4FFBC',
  double: '#DEF6FF',
  roundrobin: '#FFDAEF',
  rotate: '#FFDCC1',
  cup: '#D5FFC3',
};

const Glyph = ({glyph, size}: {glyph: GlyphKind; size: number}) => {
  if (glyph === 'single' || glyph === 'double') {
    return (
      <Svg width={size} height={size} viewBox="0 0 28 28" fill="none">
        <Rect width={28} height={28} rx={4} fill={BG[glyph]} />
        <Path
          d="M6.5 6.5H10.6667V11.5H6.5M10.6667 9H16.5V19H10.6667M16.5 14H22.3333M6.5 16.5H10.6667V21.5H6.5"
          stroke={STROKE}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    );
  }
  if (glyph === 'roundrobin') {
    return (
      <Svg width={size} height={size} viewBox="0 0 28 28" fill="none">
        <Rect width={28} height={28} rx={4} fill={BG.roundrobin} />
        <Path
          d="M11.5001 7.1012C9.63202 7.5271 7.99771 8.65157 6.93227 10.244C5.86683 11.8364 5.451 13.7761 5.77007 15.6654M11.5001 7.1012L9.00007 6.08203M11.5001 7.1012L10.6667 9.41536M19.8867 17.7487C20.4014 16.713 20.6684 15.5719 20.6667 14.4154C20.6667 10.6987 17.9642 7.61453 14.4167 7.0187M19.8867 17.7487L22.3334 16.082M19.8867 17.7487L18.5834 15.2487M6.93007 18.582C7.61481 19.6082 8.54237 20.4494 9.63035 21.0309C10.7183 21.6124 11.9331 21.9162 13.1667 21.9154C15.012 21.9177 16.793 21.2374 18.1667 20.0054M6.93007 18.582H9.8334M6.93007 18.582V21.4987"
          stroke={STROKE}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    );
  }
  if (glyph === 'rotate') {
    return (
      <Svg width={size} height={size} viewBox="0 0 28 28" fill="none">
        <Rect width={28} height={28} rx={4} fill={BG.rotate} />
        <G clipPath="url(#clip0)">
          <Path
            d="M12.5792 13.1654C12.5792 11.5529 10.9751 10.2487 9.00007 10.2487C7.02507 10.2487 5.4209 11.5529 5.4209 13.1654M9.00007 8.9987C9.5526 8.9987 10.0825 8.7792 10.4732 8.3885C10.8639 7.9978 11.0834 7.4679 11.0834 6.91536C11.0834 6.36283 10.8639 5.83293 10.4732 5.44223C10.0825 5.05152 9.5526 4.83203 9.00007 4.83203C8.44753 4.83203 7.91763 5.05152 7.52693 5.44223C7.13623 5.83293 6.91673 6.36283 6.91673 6.91536C6.91673 7.4679 7.13623 7.9978 7.52693 8.3885C7.91763 8.7792 8.44753 8.9987 9.00007 8.9987Z"
            stroke={STROKE}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Path
            d="M22.5792 23.1654C22.5792 21.5529 20.9751 20.2487 19.0001 20.2487C17.0251 20.2487 15.4209 21.5529 15.4209 23.1654M19.0001 18.9987C19.5526 18.9987 20.0825 18.7792 20.4732 18.3885C20.8639 17.9978 21.0834 17.4679 21.0834 16.9154C21.0834 16.3628 20.8639 15.8329 20.4732 15.4422C20.0825 15.0515 19.5526 14.832 19.0001 14.832C18.4475 14.832 17.9176 15.0515 17.5269 15.4422C17.1362 15.8329 16.9167 16.3628 16.9167 16.9154C16.9167 17.4679 17.1362 17.9978 17.5269 18.3885C17.9176 18.7792 18.4475 18.9987 19.0001 18.9987Z"
            stroke={STROKE}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Path
            d="M14 6.83203C15.0043 6.61237 16.0473 6.64412 17.0364 6.92445C18.0254 7.20478 18.93 7.72503 19.6696 8.43898C20.7781 9.50478 21.4532 10.9429 21.5649 12.4766M14 6.83203L15.7419 8.51113M14 6.83203L15.6868 5.08209"
            stroke={STROKE}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Path
            d="M12.5854 22.2891C11.5773 22.4902 10.5351 22.4393 9.5513 22.1409C8.56755 21.8424 7.67271 21.3057 6.94627 20.5783C5.85756 19.4923 5.20902 18.042 5.12547 16.5065M12.5854 22.2891L10.8746 20.5783M12.5854 22.2891L10.8668 24.0077"
            stroke={STROKE}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </G>
        <Defs>
          <ClipPath id="clip0">
            <Rect width={20} height={20} fill="white" transform="translate(4 4)" />
          </ClipPath>
        </Defs>
      </Svg>
    );
  }
  // cup (calcutta)
  return (
    <Svg width={size} height={size} viewBox="0 0 28 28" fill="none">
      <Rect width={28} height={28} rx={4} fill={BG.cup} />
      <Path
        d="M14.125 17.75V19.5"
        stroke={STROKE}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M9.95825 22.332H18.2916V21.4987C18.2916 20.582 17.5416 19.832 16.6249 19.832H11.6249C10.7083 19.832 9.95825 20.582 9.95825 21.4987V22.332Z"
        stroke={STROKE}
        strokeMiterlimit={10}
      />
      <Path
        d="M9.12508 22.3346H19.1251M14.0001 17.3346C10.7751 17.3346 8.16675 14.7263 8.16675 11.5013V9.0013C8.16675 7.15964 9.65841 5.66797 11.5001 5.66797H16.5001C18.3417 5.66797 19.8334 7.15964 19.8334 9.0013V11.5013C19.8334 14.7263 17.2251 17.3346 14.0001 17.3346Z"
        stroke={STROKE}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M8.55828 13.7083C7.93328 13.5083 7.38328 13.1417 6.94995 12.7083C6.19995 11.875 5.69995 10.875 5.69995 9.70833C5.69995 8.54167 6.61662 7.625 7.78328 7.625H8.32495C8.15828 8.00833 8.07495 8.43333 8.07495 8.875V11.375C8.07495 12.2083 8.24995 12.9917 8.55828 13.7083ZM19.4416 13.7083C20.0666 13.5083 20.6166 13.1417 21.0499 12.7083C21.7999 11.875 22.2999 10.875 22.2999 9.70833C22.2999 8.54167 21.3833 7.625 20.2166 7.625H19.675C19.8416 8.00833 19.925 8.43333 19.925 8.875V11.375C19.925 12.2083 19.75 12.9917 19.4416 13.7083Z"
        stroke={STROKE}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
};

export default function TournamentFormatIcon({
  formatKey,
}: {
  formatKey: string;
}) {
  const glyphs = FORMAT_GLYPHS[formatKey] ?? ['single'];
  const size = normalize(28);
  return (
    <View style={styles.row}>
      {glyphs.map((g, i) => (
        <Glyph key={i} glyph={g} size={size} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {flexDirection: 'row', gap: normalize(8), alignItems: 'center'},
});
