import * as React from "react";
import Svg, { Circle, Line } from "react-native-svg";
const ScissorsIcon = (props) => (
  <Svg
    width={24}
    height={24}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    {...props}
  >
    <Circle cx={6} cy={6} r={2.5} stroke={props.color} strokeWidth={1.5} />
    <Circle cx={6} cy={18} r={2.5} stroke={props.color} strokeWidth={1.5} />
    <Line x1={20} y1={4} x2={7.8} y2={16.2} stroke={props.color} strokeWidth={1.5} strokeLinecap="round" />
    <Line x1={7.8} y1={7.8} x2={20} y2={20} stroke={props.color} strokeWidth={1.5} strokeLinecap="round" />
  </Svg>
);
export default ScissorsIcon;
