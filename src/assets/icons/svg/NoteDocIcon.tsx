import * as React from 'react';
import Svg, { Path } from 'react-native-svg';

const NoteDocIcon = (props: any) => (
  <Svg
    xmlns="http://www.w3.org/2000/svg"
    width={props.width || 24}
    height={props.height || 24}
    viewBox="0 0 24 24"
    fill="none"
    {...props}>
    <Path
      d="M14 2.5H8C6.34315 2.5 5 3.84315 5 5.5V18.5C5 20.1569 6.34315 21.5 8 21.5H16C17.6569 21.5 19 20.1569 19 18.5V7.5L14 2.5Z"
      stroke={props.color || '#5E5D66'}
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M13.5 2.5V6.5C13.5 7.05228 13.9477 7.5 14.5 7.5H19"
      stroke={props.color || '#5E5D66'}
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M9 13H15M9 16.5H12.5"
      stroke={props.color || '#5E5D66'}
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export default NoteDocIcon;
