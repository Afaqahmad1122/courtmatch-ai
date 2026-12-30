import * as React from "react";
import Svg, { Path } from "react-native-svg";
const ChevronRight = (props) => (
  <Svg
    width={32}
    height={32}
    color="#46454F"
    viewBox="0 0 32 32"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    {...props}
  >
    <Path
      d="m13.94 21.28 4.347-4.347a1.324 1.324 0 0 0 0-1.866L13.94 10.72"
      stroke={props.color}
      strokeWidth={1.5}
      strokeMiterlimit={10}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);
export default ChevronRight;
