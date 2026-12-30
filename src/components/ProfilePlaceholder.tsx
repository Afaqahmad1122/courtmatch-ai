import * as React from 'react';
import Svg, {Circle, Path} from 'react-native-svg';
const ProfilePlaceholder = props => (
  <Svg
    width={props.width}
    height={props.height}
    viewBox="0 0 100 100"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    {...props}>
    <Circle cx={50} cy={50} r={50} fill="#F5F5F5" />
    <Path
      d="M42.253 40.886c0-4.273 3.474-7.747 7.747-7.747 4.272 0 7.746 3.474 7.746 7.746a7.726 7.726 0 0 1-7.46 7.73h-.076a1.917 1.917 0 0 0-.438-.001c-4.265-.165-7.519-3.551-7.519-7.728Zm-.793 23.612h-.002c-2.087-1.392-3.18-3.23-3.18-5.158 0-1.927 1.094-3.783 3.197-5.19 2.34-1.55 5.433-2.339 8.547-2.339 3.114 0 6.197.79 8.52 2.338 2.083 1.389 3.164 3.227 3.18 5.159 0 1.944-1.095 3.782-3.182 5.19-2.331 1.566-5.423 2.363-8.54 2.363-3.117 0-6.21-.797-8.54-2.363Z"
      fill="#CFCFCF"
      stroke="#CFCFCF"
    />
  </Svg>
);
export default ProfilePlaceholder;
