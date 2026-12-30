import React, {Component, PropsWithChildren} from 'react';
import {
  Animated,
  StyleSheet,
  Text,
  View,
  I18nManager,
  Appearance,
} from 'react-native';

import {RectButton} from 'react-native-gesture-handler';

import Swipeable from 'react-native-gesture-handler/Swipeable';
import CommentOffIcon from '../../../assets/icons/svg/CommentOffIcon';
import ROW from '../../../components/ROW';
import {myColors} from '../../../constants/theme';
import TrashIcon from '../../../assets/icons/svg/TrashIcon';
import MuteIcon from '../../../assets/icons/svg/MuteIcon';
import UnmuteIcon from '../../../assets/icons/svg/UnmuteIcon';

export default class AppleStyleSwipeableRow extends Component<
  PropsWithChildren<unknown>
> {
  state = {
    activeTheme: Appearance.getColorScheme(),
  };

  componentDidMount(): void {
    Appearance.addChangeListener(e => {
      this.setState({activeTheme: e.colorScheme});
    });
  }

  renderLeftActions = (
    _progress: Animated.AnimatedInterpolation<number>,
    dragX: Animated.AnimatedInterpolation<number>,
  ) => {
    const trans = dragX.interpolate({
      inputRange: [0, 50, 100, 101],
      outputRange: [-20, 0, 0, 1],
      extrapolate: 'clamp',
    });
    return (
      <RectButton style={styles.leftAction} onPress={this.close}>
        <Animated.Text
          style={[
            styles.actionText,
            {
              transform: [{translateX: trans}],
            },
          ]}>
          Archive
        </Animated.Text>
      </RectButton>
    );
  };

  renderRightAction = (
    icon: string,
    text: string,
    color: string,
    color2: string,
    x: number,
    progress: Animated.AnimatedInterpolation<number>,
  ) => {
    const trans = progress.interpolate({
      inputRange: [0, 1],
      outputRange: [x, 0],
    });
    const pressHandler = (icon: any) => {
      this.close();
      if (icon == 'delete') {
        const id = this.props.item._id;

        this.props.delete({id: id});
      }
      if (icon == 'block') {
        const id = this.props.user?.id;

        this.props.block(id);
      }
      if (icon == 'unblock') {
        const id = this.props.user?.id;

        this.props.unblock(id);
      }
      if (icon == 'mute') {
        const id = this.props.item._id;

        this.props.mute({id: id});
      }
      if (icon == 'unmute') {
        const id = this.props.item._id;

        this.props.unmute({id: id});
      }
    };

    return (
      <Animated.View style={{flex: 1, transform: [{translateX: trans}]}}>
        {icon == 'delete' ? (
          <ROW
            style={[
              styles.rightAction,
              {
                backgroundColor: '#F9DEDC',
                shadowColor: '#000',
              },
            ]}
            colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0)']}>
            <RectButton
              style={{alignItems: 'center'}}
              onPress={() => pressHandler(icon)}>
              <TrashIcon color={myColors.headerTitle} />
              <Text style={{marginTop: 10, color: myColors.headerTitle}}>
                {text}
              </Text>
            </RectButton>
          </ROW>
        ) : icon == 'block' ? (
          <ROW
            style={[
              styles.rightAction,
              {
                backgroundColor: '#F2B8B5',
                shadowColor: '#000',
              },
            ]}
            colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0)']}>
            <RectButton
              style={{alignItems: 'center'}}
              onPress={() => pressHandler(icon)}>
              <CommentOffIcon color={myColors.headerTitle} />
              <Text style={{marginTop: 10, color: myColors.headerTitle}}>
                {text}
              </Text>
            </RectButton>
          </ROW>
        ) : icon == 'mute' ? (
          <ROW
            style={[
              styles.rightAction,
              {
                backgroundColor: '#FFEEBE',
              },
            ]}
            colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0)']}>
            <RectButton
              style={{alignItems: 'center'}}
              onPress={() => pressHandler(icon)}>
              <MuteIcon color={myColors.headerTitle} width={24} />
              <Text style={{marginTop: 10, color: myColors.headerTitle}}>
                {text}
              </Text>
            </RectButton>
          </ROW>
        ) : (
          <ROW
            useAngle
            angle={0}
            style={[
              styles.rightAction,
              {
                backgroundColor: '#FFEEBE',
              },
            ]}
            colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0)']}>
            <RectButton
              style={{alignItems: 'center'}}
              onPress={() => pressHandler(icon)}>
              <UnmuteIcon color={myColors.headerTitle} width={24} />
              <Text style={{marginTop: 10, color: myColors.headerTitle}}>
                {text}
              </Text>
            </RectButton>
          </ROW>
        )}
      </Animated.View>
    );
  };

  renderRightActions = (
    progress: Animated.AnimatedInterpolation<number>,
    _dragAnimatedValue: Animated.AnimatedInterpolation<number>,
  ) => {
    return (
      <View
        style={{
          width: this.props.group ? 145:216,

          flexDirection: I18nManager.isRTL ? 'row-reverse' : 'row',
        }}>
        {this.renderRightAction(
          this.props.muted ? 'unmute' : 'mute',
          this.props.muted ? 'Unmute' : 'Mute',
          '#FFEEBE',
          'rgba(0,0,0,0)',
          216,
          progress,
        )}
        {this.renderRightAction(
          'delete',
          'Delete',
          '#F9DEDC',
          'rgba(0,0,0,0',
          144,
          progress,
        )}

        {!this.props?.group &&
          this.renderRightAction(
            this.props.blocked ? 'unblock' : 'block',
            this.props.blocked ? 'Unblock' : 'Block',
            '#F2B8B5',
            'rgba(0,0,0,0)',
            72,
            progress,
          )}
      </View>
    );
  };

  swipeableRow?: Swipeable;

  updateRef = (ref: Swipeable) => {
    this.swipeableRow = ref;
  };
  close = () => {
    this.swipeableRow?.close();
  };
  render() {
    const {children} = this.props;
    return (
      <Swipeable
        key={this.props.item._id}
        ref={this.updateRef}
        friction={2}
        enableTrackpadTwoFingerGesture
        //leftThreshold={30}
        rightThreshold={40}
        //renderLeftActions={this.renderLeftActions}
        renderRightActions={this.renderRightActions}
        onSwipeableOpen={direction => {}}
        onSwipeableClose={direction => {}}>
        {children}
      </Swipeable>
    );
  }
}

const styles = StyleSheet.create({
  leftAction: {
    flex: 1,
    backgroundColor: '#497AFC',
    justifyContent: 'center',
  },
  actionText: {
    color: 'white',
    fontSize: 13,
    backgroundColor: 'transparent',
    paddingHorizontal: 2,
  },
  rightAction: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
  },
});
