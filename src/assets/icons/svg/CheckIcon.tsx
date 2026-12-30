import * as React from 'react';
import Svg, { Path } from 'react-native-svg';

const CheckIcon = ({ color = '#FFFFFF', ...props }) => (
  <Svg
    width={13}
    height={10}
    viewBox="0 0 13 10"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    {...props}>
    <Path
      d="M0.75 4.58L4.58 8.41L12.2535 0.75"
      stroke={color}
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export default CheckIcon;
