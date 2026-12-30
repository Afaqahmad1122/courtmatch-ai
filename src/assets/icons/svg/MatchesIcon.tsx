import * as React from "react";
import Svg, { ClipPath, Defs, G, Mask, Path, Rect } from "react-native-svg";

const MatchesIcon = ({ color = "#5E5D66", ...props }: { color?: string;[key: string]: any }) => (
    <Svg
        width={24}
        height={24}
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        {...props}
    >
        <G clipPath="url(#clip0_28268_9742)">
            <Mask id="mask0_28268_9742" maskUnits="userSpaceOnUse" x={0} y={0} width={24} height={24}>
                <Path d="M23.25 23.25V0.75H0.75V23.25H23.25Z" fill="white" stroke="white" strokeWidth={1.5} />
            </Mask>
            <G mask="url(#mask0_28268_9742)">
                <Path d="M7.72948 2.7056C9.55226 4.52838 10.0113 7.48824 8.49976 8.99982C6.98818 10.5114 4.0784 10.0022 2.25562 8.17946C0.432847 6.35668 0.180567 3.65369 1.69214 2.14212C3.20371 0.630544 5.90671 0.882824 7.72948 2.7056Z" fill="white" stroke={color} strokeWidth={1.5} strokeMiterlimit={10} />
                <Path d="M8.29297 8.74318L16.4366 16.8868" fill="white" />
                <Path d="M8.29297 8.74318L16.4366 16.8868" stroke={color} strokeWidth={1.5} strokeMiterlimit={10} />
                <Path d="M22.0059 22.4562C21.4874 22.9747 20.6467 22.9747 20.1282 22.4562L17.1844 19.5124L16.4365 16.8868L19.0621 17.6347L22.0059 20.5785C22.5243 21.097 22.5243 21.9377 22.0059 22.4562Z" fill="white" stroke={color} strokeWidth={1.5} strokeMiterlimit={10} />
                <Path d="M16.2703 2.70583C14.4475 4.5286 13.9882 7.48849 15.4998 9.00006C17.0113 10.5116 19.9214 10.0025 21.7442 8.17969C23.5669 6.35691 23.8192 3.65392 22.3076 2.14235C20.7961 0.630773 18.0931 0.883053 16.2703 2.70583Z" fill="white" stroke={color} strokeWidth={1.5} strokeMiterlimit={10} />
                <Path d="M15.7069 8.74318L7.56323 16.8868" fill="white" />
                <Path d="M15.7069 8.74318L7.56323 16.8868" stroke={color} strokeWidth={1.5} strokeMiterlimit={10} />
                <Path d="M1.99384 22.4562C2.51233 22.9747 3.35303 22.9747 3.87151 22.4562L6.8153 19.5124L7.56319 16.8868L4.93763 17.6347L1.99384 20.5785C1.47536 21.097 1.47536 21.9377 1.99384 22.4562Z" fill="white" stroke={color} strokeWidth={1.5} strokeMiterlimit={10} />
            </G>
        </G>
        <Defs>
            <ClipPath id="clip0_28268_9742">
                <Rect width={24} height={24} fill="white" />
            </ClipPath>
        </Defs>
    </Svg>
);
export default MatchesIcon;
