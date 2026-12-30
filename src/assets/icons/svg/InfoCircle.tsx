import * as React from 'react';
import Svg, { Circle, Path } from 'react-native-svg';
const InfoCircle = props => (
  <Svg
    width={props.width || 16}
    height={props.height || 16}
    viewBox="0 0 16 16"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    {...props}>
    <Circle
      cx={8}
      cy={8}
      r={6.5}
      stroke={props.color || '#fff'}
      strokeWidth={1.3}
    />
    <Path
      d="M8 7.3v3.4"
      stroke={props.color || '#fff'}
      strokeWidth={1.3}
      strokeLinecap="round"
    />
    <Circle cx={8} cy={5.3} r={0.9} fill={props.color || '#fff'} />
  </Svg>
);
export default InfoCircle;
