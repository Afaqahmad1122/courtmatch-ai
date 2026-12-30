import * as React from 'react';
import Svg, {Path} from 'react-native-svg';

const CommentsIcon = props => (
  <Svg
    width={24}
    height={24}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    {...props}>
    <Path
      d="M8.5 10.4997H15.5M7 18.4297H11L15.45 21.3897C15.6002 21.4898 15.7747 21.5473 15.955 21.556C16.1353 21.5646 16.3145 21.5242 16.4736 21.439C16.6328 21.3538 16.7658 21.227 16.8585 21.0722C16.9512 20.9173 17.0001 20.7402 17 20.5597V18.4297C20 18.4297 22 16.4297 22 13.4297V7.42969C22 4.42969 20 2.42969 17 2.42969H7C4 2.42969 2 4.42969 2 7.42969V13.4297C2 16.4297 4 18.4297 7 18.4297Z"
      stroke={props.color || '#46454F'}
      strokeWidth={1.5}
      strokeMiterlimit={10}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export default CommentsIcon;
