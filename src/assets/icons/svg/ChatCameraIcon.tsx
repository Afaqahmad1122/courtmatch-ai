import * as React from "react";
import Svg, { Circle, Path } from "react-native-svg";
const ChatCameraIcon = (props) => (
  <Svg
    width={24}
    height={24}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    {...props}
  >
    <Path
      d="M21 8.5V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8.5a2 2 0 0 1 2-2h2.4a1 1 0 0 0 .85-.47l.85-1.36A1 1 0 0 1 12 4.2a1 1 0 0 1 .9.47l.85 1.36a1 1 0 0 0 .85.47H19a2 2 0 0 1 2 2Z"
      stroke={props.color}
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Circle
      cx={12}
      cy={12.5}
      r={3.5}
      stroke={props.color}
      strokeWidth={1.5}
    />
  </Svg>
);
export default ChatCameraIcon;
