import * as React from "react";
import Svg, { Rect, Path } from "react-native-svg";
const MatchPlayerPlaceholder = (props: any) => (
    <Svg
        width={40}
        height={40}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        {...props}
    >
        <Rect x={1} y={1} width={38} height={38} rx={19} fill="#fff" />
        <Rect
            x={1}
            y={1}
            width={38}
            height={38}
            rx={19}
            fill="#B9B5B5"
            fillOpacity={0.2}
        />
        <Rect
            x={1}
            y={1}
            width={38}
            height={38}
            rx={19}
            stroke="#000"
            strokeOpacity={0.2}
            strokeLinecap="round"
            strokeDasharray="2 4"
        />
        <Path
            d="M20.398 22.155v-.411c0-1.33.822-2.035 1.643-2.602.802-.548 1.605-1.252 1.605-2.544a3.24 3.24 0 0 0-3.248-3.247 3.24 3.24 0 0 0-3.248 3.247m3.238 10.233h.02"
            stroke="#74747E"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
        />
    </Svg>
);
export default MatchPlayerPlaceholder;
