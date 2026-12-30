import * as React from 'react';
import Svg, { Path } from 'react-native-svg';

const WaitlistIcon = ({ color = '#504AFF', ...props }) => (
  <Svg
    width={18}
    height={18}
    viewBox="0 0 18 18"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    {...props}>
    <Path
      d="M7.5 17.25H12C15.75 17.25 17.25 15.75 17.25 12V7.5C17.25 3.75 15.75 2.25 12 2.25H7.5C3.75 2.25 2.25 3.75 2.25 7.5V12C2.25 15.75 3.75 17.25 7.5 17.25Z"
      stroke={color}
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M6.75 8.06 7.87 9.18 10.28 6.95"
      stroke={color}
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M12.58 11.25H9.76H6.95"
      stroke={color}
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export default WaitlistIcon;
