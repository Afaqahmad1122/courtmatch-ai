import React, { useEffect, useRef, useState } from "react";
import Slider from '@react-native-community/slider'
import TitleText from "../../../../components/shared/TitleText";
import PlayerIcon from "../../../../components/shared/svgs/PlayerIcon";
import ROW from "../../../../components/shared/ROW";
import { Pressable, View } from "react-native";
import AudioRecorderPlayer, { AVEncoderAudioQualityIOSType, AVEncodingOption, AudioEncoderAndroidType, AudioSet, AudioSourceAndroidType, OutputFormatAndroidType, RecordBackType } from 'react-native-audio-recorder-player';
import fs from 'react-native-fs'
import useThemeColors from "../../../../context/theme/useTheme";
import figmaScale from "../../../../utils/figmaScale";
import PauseIcon from "../../../../components/shared/svgs/PauseIcon";
import PlayIcon from "../../../../components/shared/svgs/PlayIcon";
import UnmuteIcon from "../../../../components/shared/svgs/UnmuteIcon";
import MuteIcon from "../../../../components/shared/svgs/MuteIcon";
import WaveForms from "./WaveForms";
import MaskedView from '@react-native-masked-view/masked-view'
import { PanGestureHandler } from "react-native-gesture-handler";
import Animated, { runOnJS, useAnimatedGestureHandler, useAnimatedStyle, useSharedValue } from "react-native-reanimated";


const VoiceBubble = ({ item }) => {
    const [audioRecorderPlayer, setAudio] = useState(new AudioRecorderPlayer());
    audioRecorderPlayer.setSubscriptionDuration(0.1); // optional. Default is 0.5
    const [currentPositionSec, setCurrentPositionSec] = useState(0)
    const [currentDurationSec, setCurrentDurationSec] = useState(0)
    const [playTime, setPlayTime] = useState('00:00')
    const [duration, setDuration] = useState('00:00')
    const [playing, setPlaying] = useState(0)
    const [mute, setMute] = useState(false)

    const onStartPlay = async () => {
        //console.log('onStartPlay');
        audioRecorderPlayer.stopPlayer();
        audioRecorderPlayer.removePlayBackListener();
        const msg = await audioRecorderPlayer.startPlayer(item.link);
        //console.log(msg);
        audioRecorderPlayer.addPlayBackListener((e) => {

            setCurrentPositionSec(e.currentPosition)
            setCurrentDurationSec(e.duration)
            setPlayTime(audioRecorderPlayer.mmss(Math.floor(e.currentPosition / 1000)))
            setDuration(audioRecorderPlayer.mmss(Math.floor(e.duration / 1000)))

            return () => {
                setPlaying(0)
            }
        });
    };

    const { ChatsMessageMyBubbleBackground } = useThemeColors()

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
    };
    function getWaveForms(size = 150) {
        const waveforms = [];

        for (let i = 0; i < size; i++) {
            waveforms.push(Math.max(10, Math.floor(Math.random() * 30)));
        }

        return waveforms;
    }
    let panX = useSharedValue(0);
    const WAVEFORMS = [2, 8, 14, 4, 16, 14, 10, 10, 10, 14, 10, 16, 10, 4, 2]
    const panGestureHandler = useAnimatedGestureHandler({
        onStart(_, context) {

            if (isNaN(panX.value)) {
                //console.log('NaN', panX.value);
                panX.value = 0;
            }
            context.startX = panX.value;


        },
        onActive(event, context) {
            const nextPanX = context.startX + event.translationX;


            if (nextPanX < 0) {
                panX.value = 0;
            } else if (nextPanX > 100) {
                panX.value = 100;
            } else {
                panX.value = nextPanX;
            }
            if (playing == 2) {
                runOnJS(seekAudio)(panX.value)
            }

            //console.log(nextPanX, panX.value);
        },
        onEnd() {

        },
    });
    function seekAudio(pan) {
        audioRecorderPlayer.seekToPlayer(pan * currentDurationSec / 100)
    }
    useEffect(() => {
        panX.value = currentPositionSec * 100 / currentDurationSec
    }, [currentPositionSec])
    const playedAnimatedStyle = useAnimatedStyle(() => {
        return {
            width: panX.value,
        };
    });
    return (<>

        <ROW w={230} row aligncenter justifycenter ph={8} pv={8} bg={ChatsMessageMyBubbleBackground} style={{ borderRadius: (12), borderBottomRightRadius: (4) }}>
            <Pressable onPress={() => {
                if (playing == 2) {
                    onPausePlay()
                    setPlaying(1)
                }
                else if (playing == 1) {
                    onResumePlay()
                    setPlaying(2)
                }
                else {
                    onStartPlay()
                    setPlaying(2)
                }
            }}>
                <ROW bg={'#fff'} br={100} w={32} h={32} aligncenter justifycenter>
                    {playing == 2 ?
                        <PauseIcon />
                        :
                        <PlayIcon />
                    }
                </ROW>
            </Pressable>
            <ROW flex row aligncenter>
                <ROW flex ml={12} mr={12} row aligncenter h={1}>
                    <ROW flex h={100}>
                        <PanGestureHandler onGestureEvent={panGestureHandler}>
                            <Animated.View style={{ flex: 1 }}>
                                <MaskedView
                                    style={{ flex: 1, flexDirection: 'row', height: '100%' }}
                                    maskElement={
                                        <View
                                            style={{
                                                backgroundColor: 'transparent',
                                                flex: 1,
                                                justifyContent: 'center',
                                            }}
                                        >
                                            <WaveForms waveForms={WAVEFORMS} />
                                        </View>
                                    }
                                >
                                    <Animated.View style={[{
                                        position: 'absolute',
                                        zIndex: 1,
                                        left: 0,
                                        bottom: 0,
                                        top: 0,
                                        //width: currentPositionSec * 100 / currentDurationSec + '%',
                                        backgroundColor: '#fff',
                                    }, playedAnimatedStyle]} />
                                    <View
                                        style={{ flex: 1, backgroundColor: '#ffffff70' }}
                                    />

                                </MaskedView>
                            </Animated.View>
                        </PanGestureHandler>
                    </ROW>
                    {/* <Slider
                        onValueChange={(e) => {
                            audioRecorderPlayer.seekToPlayer(e)
                        }}
                        value={currentPositionSec}
                        maximumValue={currentDurationSec}
                        thumbTintColor="#fff"
                        maximumTrackTintColor="#fff"
                        minimumTrackTintColor="#fff"
                    /> */}
                </ROW>
                <ROW w={40} mt={4}>
                    {playing ?
                        <TitleText color={'#fff'} style={{ lineHeight: (16) }} size={(14)} bold={4}>{playTime}</TitleText>
                        :
                        <TitleText color={'#fff'} style={{ lineHeight: (16) }} size={(14)} bold={4}>{duration}</TitleText>
                    }
                </ROW>
                <Pressable onPress={() => {
                    setMute(!mute)
                    if (mute) {
                        audioRecorderPlayer.setVolume(1)
                    }
                    else {
                        audioRecorderPlayer.setVolume(0)
                    }

                }} style={{ marginLeft: 8 }}>
                    {!mute ?
                        <UnmuteIcon color={'#fff'} />
                        :
                        <MuteIcon color={'#fff'} />
                    }
                </Pressable>
            </ROW>
        </ROW>
    </>)
}

export default VoiceBubble