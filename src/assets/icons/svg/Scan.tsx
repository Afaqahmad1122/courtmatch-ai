import * as React from "react";
import Svg, { Path } from "react-native-svg";
const Scan = (props) => (
  <Svg
    width={25}
    height={24}
    viewBox="0 0 25 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    {...props}
  >
    <Path
      d="M3.91 22c0-3.87 3.85-7 8.59-7 .96 0 1.89.13 2.76.37M12.5 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10"
      stroke={props.color || "#fff"}
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M22.5 18c0 .75-.21 1.46-.58 2.06-.21.36-.48.68-.79.94-.7.63-1.62 1-2.63 1a3.97 3.97 0 0 1-3.42-1.94A3.9 3.9 0 0 1 14.5 18c0-1.26.58-2.39 1.5-3.12A3.998 3.998 0 0 1 22.5 18"
      stroke={props.color || "#fff"}
      strokeWidth={1.5}
      strokeMiterlimit={10}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="m16.94 18 .99.99 2.13-1.97"
      stroke={props.color || "#fff"}
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);
export default Scan;
