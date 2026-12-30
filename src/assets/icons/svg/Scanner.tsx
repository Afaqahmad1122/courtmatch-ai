import * as React from "react";
import Svg, { Path } from "react-native-svg";
const Scanner = (props) => (
  <Svg
    width={25}
    height={24}
    viewBox="0 0 25 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    {...props}
  >
    <Path
      d="M2.5 9V6.5C2.5 4.01 4.51 2 7 2h2.5m6 0H18c2.49 0 4.5 2.01 4.5 4.5V9m0 7v1.5c0 2.49-2.01 4.5-4.5 4.5h-1.5m-7 0H7c-2.49 0-4.5-2.01-4.5-4.5V15m17-3h-14m12-2.5v5q0 3-3 3h-4q-3 0-3-3v-5q0-3 3-3h4q3 0 3 3"
      stroke={props.color || "#fff"}
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);
export default Scanner;
