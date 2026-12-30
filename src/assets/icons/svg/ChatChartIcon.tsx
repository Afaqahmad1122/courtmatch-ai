import * as React from "react";
import Svg, { Path } from "react-native-svg";
const ChatChartIcon = (props) => (
  <Svg
    width={24}
    height={24}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    {...props}
  >
    <Path
      d="M7.7132 11.125H3.62695C2.66445 11.125 1.87695 11.9125 1.87695 12.875V20.75H7.7132V11.125Z"
      fill={props.color}
    />
    <Path
      d="M12.6624 6.75H10.3262C9.36367 6.75 8.57617 7.5375 8.57617 8.5V20.75H14.4124V8.5C14.4124 7.5375 13.6337 6.75 12.6624 6.75Z"
      fill={props.color}
    />
    <Path
      d="M19.3773 14.625H15.291V20.75H21.1273V16.375C21.1273 15.4125 20.3398 14.625 19.3773 14.625Z"
      fill={props.color}
    />
  </Svg>
);
export default ChatChartIcon;
