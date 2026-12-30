import * as React from 'react';
import Svg, { Circle, Path, SvgProps } from 'react-native-svg';

/** AI Coach (ball + spark), same outline and 24px size as the other profile menu icons. */
const AiCoachIcon = (props: SvgProps & { color?: string }) => {
  const color = props.color || '#5e5d66';
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24" fill="none" {...props}>
      <Circle cx={10.5} cy={13.5} r={8.5} stroke={color} strokeWidth={1.5} />
      <Path
        d="M4.4 19.4c1.9-1.3 3.1-3.4 3.1-5.9S6.3 8.9 4.4 7.6m12.2 11.8c-1.9-1.3-3.1-3.4-3.1-5.9s1.2-4.6 3.1-5.9"
        stroke={color}
        strokeWidth={1.5}
        strokeLinecap="round"
      />
      <Path
        d="M19.5 1.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"
        fill={color}
      />
    </Svg>
  );
};
export default AiCoachIcon;
