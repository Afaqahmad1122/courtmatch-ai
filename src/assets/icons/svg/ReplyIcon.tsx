import * as React from "react";
import Svg, { Path } from "react-native-svg";

const ReplyIcon = (props) => (
  <Svg
    width={(24)}
    height={(24)}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    {...props}
  >
    <Path
      d="M15.13 18.31c2.76 0 5-2.24 5-5s-2.24-5-5-5h-11"
      stroke={props.color}
      strokeWidth={1.5}
      strokeMiterlimit={10}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M6.43 10.81 3.87 8.25l2.56-2.56"
      stroke={props.color}
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);
export default ReplyIcon;
