import * as React from "react";
import Svg, { G, Mask, Path, Defs, ClipPath, Rect } from "react-native-svg";

const ChatMatchOptionIcon = (props) => (
  <Svg width={24} height={24} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
    <G clipPath="url(#clip0_23986_252114)">
      <Mask id="mask0_23986_252114" maskType="luminance" maskUnits="userSpaceOnUse" x={0} y={0} width={24} height={24}>
        <Path d="M23.25 23.25V0.75H0.75V23.25H23.25Z" fill="white" stroke="white" strokeWidth={1.5} />
      </Mask>
      <G mask="url(#mask0_23986_252114)">
        <Path d="M7.72777 2.70334C9.55055 4.52612 10.0096 7.48599 8.49805 8.99756C6.98647 10.5091 4.07669 9.99998 2.25391 8.1772C0.431138 6.35442 0.178858 3.65143 1.69043 2.13986C3.202 0.628285 5.905 0.880566 7.72777 2.70334Z" fill="white" stroke={props.color || "#46454F"} strokeWidth={1.5} strokeMiterlimit={10} />
        <Path d="M8.28906 8.74306L16.4327 16.8867L8.28906 8.74306Z" fill="white" />
        <Path d="M8.28906 8.74306L16.4327 16.8867" stroke={props.color || "#46454F"} strokeWidth={1.5} strokeMiterlimit={10} />
        <Path d="M22.0068 22.4549C21.4884 22.9734 20.6477 22.9734 20.1292 22.4549L17.1854 19.5111L16.4375 16.8855L19.0631 17.6334L22.0068 20.5772C22.5253 21.0958 22.5253 21.9364 22.0068 22.4549Z" fill="white" stroke={props.color || "#46454F"} strokeWidth={1.5} strokeMiterlimit={10} />
        <Path d="M16.2715 2.70333C14.4488 4.5261 13.9894 7.48599 15.501 8.99756C17.0126 10.5091 19.9226 9.99996 21.7454 8.17718C23.5682 6.35441 23.8204 3.65142 22.3089 2.13984C20.7973 0.62827 18.0943 0.88055 16.2715 2.70333Z" fill="white" stroke={props.color || "#46454F"} strokeWidth={1.5} strokeMiterlimit={10} />
        <Path d="M15.7062 8.74306L7.5625 16.8867L15.7062 8.74306Z" fill="white" />
        <Path d="M15.7062 8.74306L7.5625 16.8867" stroke={props.color || "#46454F"} strokeWidth={1.5} strokeMiterlimit={10} />
        <Path d="M1.99042 22.4549C2.50891 22.9734 3.34961 22.9734 3.86809 22.4549L6.81188 19.5111L7.55977 16.8855L4.93421 17.6334L1.99042 20.5772C1.47194 21.0958 1.47194 21.9364 1.99042 22.4549Z" fill="white" stroke={props.color || "#46454F"} strokeWidth={1.5} strokeMiterlimit={10} />
      </G>
    </G>
    <Defs>
      <ClipPath id="clip0_23986_252114">
        <Rect width={24} height={24} fill="white" />
      </ClipPath>
    </Defs>
  </Svg>
);

export default ChatMatchOptionIcon;
