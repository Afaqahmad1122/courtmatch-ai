import * as React from 'react';
import Svg, {Mask, Path} from 'react-native-svg';
export const ArrowUp = ({width = 28, height = 28, color, active = false}) => {
  return (
    <Svg
      xmlns="http://www.w3.org/2000/svg"
      width={width}
      height={height}
      viewBox="0 0 24 24"
      fill="none">
      <Path
        stroke={color}
        strokeLinecap="round"
        stroke-linejoin="round"
        stroke-miterlimit="10"
        stroke-width="1.5"
        d="M18.07 9.57L12 3.5 5.93 9.57M12 20.5V3.67"></Path>
    </Svg>
  );
};
export default ArrowUp;
