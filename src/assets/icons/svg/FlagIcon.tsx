import * as React from "react";
import Svg, { Path } from "react-native-svg";

const FlagIcon = (props) => (
  <Svg
    width={(24)}
    height={(24)}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    {...props}
  >
    <Path
      d="M5 21V4c0-.55.45-1 1-1h9.5c.87 0 1.36 1 .83 1.69L14 8l2.33 3.31c.53.69.04 1.69-.83 1.69H6"
      stroke={props.color}
      strokeWidth={1.5}
      strokeMiterlimit={10}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);
export default FlagIcon;
