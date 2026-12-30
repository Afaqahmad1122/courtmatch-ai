import Svg, {Path} from 'react-native-svg';

export const ChevronLeft = ({
  width = 28,
  height = 28,
  color,
  active = false,
}) => {
  return (
    <Svg
      xmlns="http://www.w3.org/2000/svg"
      width={width}
      height={height}
      viewBox="0 0 24 24"
      fill="none">
      <Path
        stroke={color}
        strokeLinecap="round"
        stroke-linejoin="round"
        stroke-miterlimit="10"
        stroke-width="1.5"
        d="M15 19.92L8.48 13.4c-.77-.77-.77-2.03 0-2.8L15 4.08"></Path>
    </Svg>
  );
};
