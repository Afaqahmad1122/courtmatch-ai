import React, {useCallback, useEffect, useRef, useState} from 'react';
import ROW from '../../../components/ROW';
import {StyleSheet} from 'react-native';
const MessagePopup = ({id, user, group, groupImage, isOnlineStatus}) => {
  return <ROW bbr={20} bbl={20} flex style={{zIndex: 2}}></ROW>;
};
export default MessagePopup;

const styles = StyleSheet.create({
  menuStyle: {
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.2,
    shadowRadius: 1.41,

    elevation: 2,
  },
  emojiStyle: {
    height: 40,
    width: 40,
    fontSize: 30,
  },
});
