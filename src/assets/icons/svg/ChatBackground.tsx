import React from 'react';
import { ImageBackground } from 'react-native';
import { myColors } from '../../../constants/theme';
import ROW from '../../../components/ROW';

function ChatBackground({ children }) {
  return (
    <ROW flex>
      <ImageBackground
        style={{ width: '100%', height: '100%', backgroundColor: myColors.neutral95 }}
        resizeMode="cover"
        source={require('../../images/chatbgcourtmatch.png')}>
        {children}
      </ImageBackground>
    </ROW>
  );
}

export default ChatBackground;
