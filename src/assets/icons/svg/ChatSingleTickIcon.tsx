import Svg, { Path } from "react-native-svg";

export const ChatSingleTickIcon = ({ size = 20, color = '#fff' }) => {
    return (
        <Svg xmlns="http://www.w3.org/2000/svg" width={size - 4} height={size} fill="none" viewBox="0 0 12 24">
            <Path fill={color} fill-rule="evenodd" d="M16.5303 6.46967C16.8232 6.76256 16.8232 7.23744 16.5303 7.53033L6.53033 17.5303C6.38968 17.671 6.19891 17.75 6 17.75 5.80109 17.75 5.61032 17.671 5.46967 17.5303L1.46967 13.5303C1.17678 13.2374 1.17678 12.7626 1.46967 12.4697 1.76256 12.1768 2.23744 12.1768 2.53033 12.4697L6 15.9393 15.4697 6.46967C15.7626 6.17678 16.2374 6.17678 16.5303 6.46967z" clip-rule="evenodd">
            </Path>
        </Svg>
    )
};