import React, { useEffect, useRef, useState } from 'react';

import {
  Image,
  Keyboard,
  PermissionsAndroid,
  Platform,
  Pressable,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import { TextInput } from 'react-native';
import ImageCropPicker from 'react-native-image-crop-picker';
import Toast from 'react-native-toast-message';
import { Logger } from '../../../utils/functions';

import { useCallbackOne, useMemoOne } from 'use-memo-one';

import {
  Gesture,
  GestureDetector,
  LongPressGestureHandler,
  State,
} from 'react-native-gesture-handler';
import Animated, {
  FadeIn,
  FadeOut,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import ROW from '../../../components/ROW';
import SendIcon from '../../../assets/icons/svg/SendIcon';
import ArrowUp from '../../../assets/icons/svg/ArrowUpIcon';
import font from '../../../constants/font.style';
import TitleText from '../../../components/TitleText';
import CloseIcon from '../../../assets/icons/svg/CloseIcon';
import Plus from '../../../assets/icons/svg/Plus';
import ShareMatchesModal from './ShareMatchesModal';
import ShareReservationsModal from './ShareReservationsModal';
import CreatePollModal from './CreatePollModal';
import { myColors } from '../../../constants/theme';
import ChatGalleryIcon from '../../../assets/icons/svg/ChatGalleryIcon';
import ChatCameraOptionIcon from '../../../assets/icons/svg/ChatCameraOptionIcon';
import ChatReservationOptionIcon from '../../../assets/icons/svg/ChatReservationOptionIcon';
import ChatMatchOptionIcon from '../../../assets/icons/svg/ChatMatchOptionIcon';
import ChatPollOptionIcon from '../../../assets/icons/svg/ChatPollOptionIcon';
//import AudioRecorderPlayer, { AVEncoderAudioQualityIOSType, AVEncodingOption, AudioEncoderAndroidType, AudioSet, AudioSourceAndroidType, OutputFormatAndroidType, RecordBackType } from 'react-native-audio-recorder-player';

/* const audioRecorderPlayer = new AudioRecorderPlayer();
audioRecorderPlayer.setSubscriptionDuration(0.1); // optional. Default is 0.5
 */
const Composer = ({
  disabled = false,
  blocked = false,
  blocker = false,
  unblock,
  chatId,
  activeMessage,
  setFocusInput,
  getUserInfo,
  submitMessage,
  reply,
  setReply,
  edit,
  setEdit,
  startTyping,
}) => {
  //fs.mkdir(`${fs.DownloadDirectoryPath}/TennisLand/`);
  const [recordSecs, setRecordSecs] = useState(0);
  const [recordTime, setRecordTime] = useState('00:00:00');
  /* const [currentPositionSec, setCurrentPositionSec] = useState(0)
    const [currentDurationSec, setCurrentDurationSec] = useState(0)
    const [playTime, setPlayTime] = useState('00:00:00')
    const [duration, setDuration] = useState('00:00:00') */

  /*  const onPauseRecord = async () => {
         await audioRecorderPlayer.pauseRecorder();
     };
 
     const onResumeRecord = async () => {
         await audioRecorderPlayer.resumeRecorder();
     }; */

  /* const onStartPlay = async () => {
        //console.log('onStartPlay');
        const msg = await audioRecorderPlayer.startPlayer(path);
        //console.log(msg);
        audioRecorderPlayer.addPlayBackListener((e) => {
            setCurrentPositionSec(e.currentPosition)
            setCurrentDurationSec(e.duration)
            setPlayTime(audioRecorderPlayer.mmssss(Math.floor(e.currentPosition)))
            setDuration(audioRecorderPlayer.mmssss(Math.floor(e.duration)))

            return;
        });
    };

    const onPausePlay = async () => {
        await audioRecorderPlayer.pausePlayer();
    };

    const onResumePlay = async () => {
        await audioRecorderPlayer.resumePlayer();
    };

    const onStopPlay = async () => {
        //console.log('onStopPlay');
        audioRecorderPlayer.stopPlayer();
        audioRecorderPlayer.removePlayBackListener();
    }; */

  const [text, setText] = useState('');
  const [capturedImage, setCapturedImage] = useState(null);
  const textInputRef = useRef<TextInput>(null);
  const handleOnPress = useCallbackOne(() => {
    if (!showSend) {
      return;
    }
    if (!submitMessage) {
      return;
    }
    if (capturedImage) {
      const image = capturedImage;
      const body = text.trim();
      setCapturedImage(null);
      setText('');
      // On some Android keyboards (active IME composing region), clearing the
      // controlled value alone leaves the native EditText showing stale text
      // — clear it imperatively too so the composer always visibly empties.
      textInputRef.current?.clear();
      submitMessage(body, { image });
      return;
    }
    if (text) {
      const body = text.trim();
      setText('');
      textInputRef.current?.clear();
      if (edit) {
        setEdit(false);
        Keyboard.dismiss();
      }
      submitMessage(body);
    }
  }, [text, submitMessage, capturedImage, edit]);

  const showSend = useMemoOne(
    () => (text && text.trim().length > 0) || !!capturedImage,
    [text, capturedImage],
  );
  useEffect(() => {
    if (edit) {
      setText(activeMessage.text);
    } else {
      setText('');
    }
  }, [edit]);

  const [composerHeight, setComposerHeight] = useState(48);
  const onInputSizeChanged = size => {
    const newComposerHeight = Math.max(48, Math.min(200, size.height));

    setComposerHeight(newComposerHeight);
  };
  const dimensionsRef = useRef();

  const determineInputSizeChange = useCallbackOne(
    dimensions => {
      //startTyping();
      if (!dimensions) {
        return;
      }
      if (
        !dimensionsRef ||
        !dimensionsRef.current ||
        (dimensionsRef.current &&
          (dimensionsRef.current.width !== dimensions.width ||
            dimensionsRef.current.height !== dimensions.height))
      ) {
        dimensionsRef.current = dimensions;
        onInputSizeChanged(dimensions);
      }
    },
    [onInputSizeChanged],
  );

  const handleContentSizeChange = ({ nativeEvent: { contentSize } }) =>
    determineInputSizeChange(contentSize);

  const handleComposerRef = useRef();
  const handleComposerRef2 = useRef();
  const [recording, setRecording] = useState(false);
  const changeRecording = id => {
    setRecording(id);
  };
  const [translate, setTranslate] = useState(0);
  const changeTranslate = id => {
    setTranslate(id);
  };

  const [showAttachOptions, setShowAttachOptions] = useState(false);
  const attachOptions = [
    { key: 'gallery', label: 'Gallery', Icon: ChatGalleryIcon },
    { key: 'camera', label: 'Camera', Icon: ChatCameraOptionIcon },
    { key: 'reservation', label: 'Reservation', Icon: ChatReservationOptionIcon },
    { key: 'match', label: 'Match', Icon: ChatMatchOptionIcon },
    { key: 'poll', label: 'Poll', Icon: ChatPollOptionIcon },
  ];
  const toggleAttachOptions = () => setShowAttachOptions(prev => !prev);
  const plusRotation = useSharedValue(0);
  useEffect(() => {
    plusRotation.value = withTiming(showAttachOptions ? 1 : 0, {
      duration: 180,
    });
  }, [showAttachOptions]);
  const plusAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${plusRotation.value * 45}deg` }],
  }));

  const [showMatchesModal, setShowMatchesModal] = useState(false);
  const [showReservationsModal, setShowReservationsModal] = useState(false);
  const [showPollModal, setShowPollModal] = useState(false);
  const onAttachOptionPress = async key => {
    setShowAttachOptions(false);
    if (key === 'match') {
      setShowMatchesModal(true);
    } else if (key === 'reservation') {
      setShowReservationsModal(true);
    } else if (key === 'poll') {
      setShowPollModal(true);
    } else if (key === 'camera') {
      try {
        const res = await ImageCropPicker.openCamera({
          mediaType: 'photo',
          compressImageQuality: 0.8,
        });
        setCapturedImage(res);
      } catch (err) {
        if (err?.code !== 'E_PICKER_CANCELLED') {
          Logger({ data: err, code: 'open camera (composer)' });
          Toast.show({
            type: 'error',
            text2: 'Could not open camera',
          });
        }
      }
    } else if (key === 'gallery') {
      try {
        const res = await ImageCropPicker.openPicker({
          mediaType: 'photo',
          compressImageQuality: 0.8,
        });
        setCapturedImage(res);
      } catch (err) {
        if (err?.code !== 'E_PICKER_CANCELLED') {
          Logger({ data: err, code: 'open gallery (composer)' });
          Toast.show({
            type: 'error',
            text2: 'Could not open gallery',
          });
        }
      }
    }
  };
  const onSendMatches = selectedMatches => {
    if (!selectedMatches?.length || !submitMessage) {
      return;
    }
    const body = selectedMatches.length === 1 ? 'Shared a match' : 'Shared matches';
    submitMessage(body, { matchIds: selectedMatches.map(m => m.id) });
  };
  const onSendReservations = selectedReservations => {
    if (!selectedReservations?.length || !submitMessage) {
      return;
    }
    const body =
      selectedReservations.length === 1
        ? 'Shared a reservation'
        : 'Shared reservations';
    submitMessage(body, {
      reservationIds: selectedReservations.map(r => r.id),
    });
  };

  const onSendPoll = poll => {
    if (!submitMessage) {
      return;
    }
    submitMessage(poll.question, {
      poll: {
        question: poll.question,
        options: poll.options.map((label: string) => ({ label })),
      },
    });
  };

  /*  const longPress = Gesture.LongPress()
         .minDuration(1000)
         .onStart(event => {
             isLongPressed.value = true
             setRecording(true)
         });
 
     const panGesture = Gesture.Pan()
         .manualActivation(true)
         .onTouchesMove((event, stateManager) => {
             if (isLongPressed.value) {
                 stateManager.activate();
             } else {
                 stateManager.fail();
             }
         })
         .onUpdate(event => {
             //console.log(event.x);
         })
         .onTouchesUp(() => {
             isLongPressed.value = false
             setRecording(false)
         }); */

  if (blocked) {
    return (
      <>
        <ROW>
          <Pressable onPress={unblock}>
            <ROW
              style={{
                backgroundColor: '#fff',
                paddingHorizontal: 16,
                paddingVertical: 8,
              }}
              colors={['rgba(255,255,255,0.05)', 'rgba(255,255,255,0.05)']}>
              <ROW row aligncenter p={12} justifycenter>
                <TitleText>User blocked</TitleText>
              </ROW>
            </ROW>
          </Pressable>
        </ROW>
      </>
    );
  }
  if (blocker) {
    return (
      <>
        <ROW>
          <ROW
            style={{
              backgroundColor: '#fff',
              paddingHorizontal: 16,
              paddingVertical: 8,
            }}
            colors={['rgba(255,255,255,0.05)', 'rgba(255,255,255,0.05)']}>
            <ROW row aligncenter p={12} justifycenter>
              <TitleText>Unavailable</TitleText>
            </ROW>
          </ROW>
        </ROW>
      </>
    );
  }

  return (
    <View style={{ position: 'relative' }}>
      <ROW>
        {(reply || edit) && (
          <ROW

          >
            <ROW row aligncenter pr={16}>
              <ROW flex ph={16} pv={8}>
                <TitleText
                  style={{
                    fontSize: 12,
                    lineHeight: 18,
                    fontFamily: font[600],
                  }}
                  color={'#007A4D'}>{`${getUserInfo(activeMessage.user._id).firstName ?? 'N/A'
                    }`}</TitleText>
                <TitleText
                  style={{
                    fontSize: 12,
                    lineHeight: 18,
                    fontFamily: font[400],
                  }}
                  color={'#000'}
                  numberOfLines={1}>
                  {activeMessage.text}
                </TitleText>
              </ROW>
              <Pressable
                onPress={() => {
                  setReply(false);
                  setEdit(false);
                  setFocusInput(false);
                  setText('');
                  Keyboard.dismiss();
                }}>
                <CloseIcon color={myColors.neutral20} />
              </Pressable>
            </ROW>
            <ROW h={1} w={'100%'} bg={myColors.neutral80}></ROW>
          </ROW>
        )}
        {capturedImage && (
          <ROW
            style={{ backgroundColor: '#fff' }}
            colors={['rgba(255,255,255,0.05)', 'rgba(255,255,255,0.05)']}>
            <ROW row aligncenter pr={16}>
              <ROW row aligncenter flex ph={16} pv={8}>
                <Image
                  source={{ uri: capturedImage.path }}
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 8,
                    marginRight: 10,
                  }}
                />
                <TitleText
                  style={{ fontSize: 12, lineHeight: 18, fontFamily: font[400] }}
                  color={'#000'}>
                  Photo selected
                </TitleText>
              </ROW>
              <Pressable onPress={() => setCapturedImage(null)}>
                <CloseIcon color={myColors.neutral40} />
              </Pressable>
            </ROW>
            <ROW h={1} w={'100%'} bg={myColors.neutral80}></ROW>
          </ROW>
        )}
        <ROW
          style={{
            paddingHorizontal: 16,
            paddingVertical: 8,
          }}
          colors={['rgba(255,255,255,0.05)', 'rgba(255,255,255,0.05)']}>
          <ROW
            style={{ backgroundColor: '#fff', borderRadius: 4 }}
            colors={['rgba(255,255,255,0.11)', 'rgba(255,255,255,0.11)']}>
            <ROW row alignstart pr={recording ? 0 : 12}>
              {!recording ? (
                <>
                  <TextInput
                    ref={textInputRef}
                    placeholder={'Message'}
                    placeholderTextColor={disabled ? myColors.neutral60 : '#000'}
                    onFocus={() => setFocusInput(true)}
                    onBlur={() => setFocusInput(false)}
                    accessible
                    multiline={true}
                    keyboardAppearance="default"
                    onContentSizeChange={handleContentSizeChange}
                    onChangeText={setText}
                    editable={!disabled}
                    style={[
                      {
                        fontFamily: 'Poppins-Regular',
                        lineHeight: 28,
                        backgroundColor: 'transparent',
                        color: '#000',
                        fontSize: 16,
                        textAlignVertical: 'top',
                        minHeight: 48,
                        maxHeight: 200,
                        flex: 1,
                        paddingHorizontal: 16,
                      },
                    ]}
                    value={text}
                    enablesReturnKeyAutomatically
                    underlineColorAndroid="transparent"
                  />




                  <View ref={handleComposerRef}>

                    <ROW alignstart row pt={12}>
                      <ROW pr={8} pt={2}>
                        {text == '' &&
                          <TouchableOpacity
                            accessible
                            accessibilityLabel={
                              showAttachOptions ? 'Close attach options' : 'Attach'
                            }
                            accessibilityRole="button"
                            activeOpacity={0.7}
                            disabled={disabled}
                            onPress={toggleAttachOptions}>
                            <Animated.View style={plusAnimatedStyle}>
                              <Plus width={16} height={16} color={disabled ? myColors.neutral60 : myColors.neutral40} />
                            </Animated.View>
                          </TouchableOpacity>
                        }
                      </ROW>
                      <TouchableOpacity
                        accessible
                        accessibilityLabel="send"
                        disabled={disabled}
                        onPress={handleOnPress}
                        accessibilityRole="button">
                        <SendIcon color={showSend ? myColors.primary : myColors.neutral} />
                      </TouchableOpacity>

                    </ROW>
                  </View>

                </>
              ) : (
                <>
                  {/* <ROW row flex pv={12} pl={16} justifybetween>
                                    <ROW style={{ zIndex: 2, backgroundColor: CommentSendBackground, borderRadius: (12) }} colors={['rgba(255,255,255,0.11)', 'rgba(255,255,255,0.11)']} >
                                        <ROW style={{ zIndex: 2 }} row aligncenter >
                                            <Animatable.View useNativeDriver direction='alternate' duration={700} easing={'linear'} iterationCount={"infinite"} animation={{
                                                0: {
                                                    opacity: 0
                                                },
                                                .5: {
                                                    opacity: .5
                                                },
                                                1: {
                                                    opacity: 1
                                                }
                                            }}>
                                                <ROW mr={8} br={100} w={10} h={10} bg={'red'}></ROW>
                                            </Animatable.View>
                                            <TitleText color={colors.color.NeutralColor} bold={4} size={(14)} style={{ backgroundColor: 'transparent', lineHeight: (24) }}>{recordTime}</TitleText>
                                        </ROW>
                                    </ROW>
                                    <Animatable.View direction='alternate' duration={1000} easing={'linear'} iterationCount={"infinite"} animation={{
                                        0: {
                                            left: -0
                                        },
                                        .5: {
                                            left: -10
                                        },
                                        1: {
                                            left: -20
                                        }
                                    }}>

                                        <ROW row aligncenter style={{ transform: [{ translateX: translate }], zIndex: 1 }}>
                                            <ChevronLeft width={18} height={18} color={colors.color.NeutralColor} />
                                            <TitleText color={colors.color.NeutralColor} bold={4} size={(12)} style={{ lineHeight: (24) }}>{appText('chat_composer_slide_to_cancel')}</TitleText>

                                        </ROW>

                                    </Animatable.View>
                                </ROW> */}
                </>
              )}

              {/* <Animatable.View ref={handleComposerRef2} style={{ width: showSend ? 0 : 70 }}>
                            <ROW row alignstart pt={recording ? 0 : 12} >
                                {!recording ?
                                    <Pressable >
                                        <GalleryIcon color={CommentSendText} />
                                    </Pressable>
                                    : null}
                                <Animatable.View useNativeDriver direction='alternate' duration={700} easing={'linear'} iterationCount={recording ? "infinite" : 0} animation={{
                                    0: {
                                        opacity: 0.6
                                    },
                                    .5: {
                                        opacity: 0.8
                                    },
                                    1: {
                                        opacity: 1
                                    }
                                }}>
                                    <GestureDetector gesture={composed}>

                                        <View style={{ transform: [{ translateX: translate }], borderRadius: 12, padding: recording ? 12 : 0, marginLeft: 16, backgroundColor: recording ? 'green' : 'transparent' }}>
                                            <MicrophoneIcon color={recording ? '#fff' : CommentSendText} />
                                        </View>
                                    </GestureDetector>
                                </Animatable.View>

                                


                            </ROW>
                        </Animatable.View> */}
            </ROW>
          </ROW>
        </ROW>
      </ROW>

      {showAttachOptions && !recording && (
        <Animated.View
          entering={FadeIn.duration(150)}
          exiting={FadeOut.duration(120)}
          style={{
            position: 'absolute',
            right: 16,
            bottom: composerHeight + 32,
            width: 150,
            backgroundColor: '#fff',
            borderRadius: 20,
            paddingVertical: 8,
            paddingHorizontal: 12,
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 6 },
            shadowOpacity: 0.12,
            shadowRadius: 16,
            elevation: 20,
            zIndex: 1000,
          }}>
          {attachOptions.map(({ key, label, Icon }) => (
            <TouchableOpacity
              key={key}
              accessible
              accessibilityLabel={label}
              accessibilityRole="button"
              activeOpacity={0.6}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                paddingVertical: 10,
              }}
              onPress={() => onAttachOptionPress(key)}>
              <Icon width={24} height={24} color={myColors.neutral40} />
              <Text
                style={{
                  marginLeft: 12,
                  fontSize: 15,
                  fontFamily: font[400],
                  color: '#000',
                }}>
                {label}
              </Text>
            </TouchableOpacity>
          ))}
        </Animated.View>
      )}

      <ShareMatchesModal
        visible={showMatchesModal}
        onClose={() => setShowMatchesModal(false)}
        onSend={onSendMatches}
        onReopen={() => setShowMatchesModal(true)}
      />

      <ShareReservationsModal
        visible={showReservationsModal}
        onClose={() => setShowReservationsModal(false)}
        onSend={onSendReservations}
      />

      <CreatePollModal
        visible={showPollModal}
        onClose={() => setShowPollModal(false)}
        onSend={onSendPoll}
      />
    </View>
  );
};

export default Composer;
