import * as React from "react";
import Svg, { Path } from "react-native-svg";
const TailRight = (props) => (
  <Svg
    width={15}
    height={14}
    viewBox="0 0 15 14"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    {...props}
  >
    <Path
      d="m1 7 12.857.19m-6-6.19 6 6-6 6"
      stroke="#fff"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);
export default TailRight;
