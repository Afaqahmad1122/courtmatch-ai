import React, {ReactNode, useEffect} from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import FastImage from '@d11/react-native-fast-image';
import Toast, {ToastShowParams} from 'react-native-toast-message';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import ProfilePlaceholder from './ProfilePlaceholder';
import {PlusSvg, ToastCloseSvg, TrashSvg} from '../assets/icons';
import {toastConfig} from '../utils/toastConfig';
import {normalize} from '../utils/responsive';
import font from '../constants/font.style';
import {myColors} from '../constants/theme';

export type ScoreSide = 'you' | 'opponent';
export type ScoreWinner = 'team1' | 'team2' | 'tie' | null;

export interface ScorePair {
  you: string;
  opponent: string;
}

export interface ScorePairError {
  you: boolean;
  opponent: boolean;
}

export interface ScoreTeamPlayer {
  id: string | number;
  image?: string | null;
}

const SCORE_PATTERN = /^\d*$/;

let pendingCloseToast: ToastShowParams | null = null;

/** Queues a toast to show on the app's root Toast once the open sheet unmounts. */
export function showToastAfterClose(params: ToastShowParams) {
  pendingCloseToast = params;
}

export function SheetToast() {
  useEffect(
    () => () => {
      if (pendingCloseToast) {
        const params = pendingCloseToast;
        pendingCloseToast = null;
        Toast.show(params);
      }
    },
    [],
  );
  return <Toast config={toastConfig} />;
}
const HIT_SLOP = {top: 10, bottom: 10, left: 10, right: 10};

interface ScoreSheetProps {
  visible: boolean;
  title: string;
  chips?: string[];
  footer?: ReactNode;
  children: ReactNode;
  onClose: () => void;
}

export default function ScoreSheet({
  visible,
  title,
  chips,
  footer,
  children,
  onClose,
}: ScoreSheetProps) {
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose}>
          <View style={styles.backdrop} />
        </Pressable>
        <View
          style={[
            styles.sheet,
            {paddingBottom: Math.max(insets.bottom, normalize(16))},
          ]}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <Text style={styles.title} numberOfLines={1}>
              {title}
            </Text>
            <Pressable onPress={onClose} hitSlop={HIT_SLOP}>
              <ToastCloseSvg width={normalize(40)} height={normalize(40)} />
            </Pressable>
          </View>

          {chips && chips.length > 0 ? (
            <View style={styles.chipsRow}>
              {chips.map((chip, i) => (
                <View key={`${i}-${chip}`} style={styles.chip}>
                  <Text style={styles.chipText}>{chip}</Text>
                </View>
              ))}
            </View>
          ) : null}

          <ScrollView
            style={styles.body}
            contentContainerStyle={styles.bodyContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>

          {footer ? <View style={styles.footer}>{footer}</View> : null}
        </View>
      </KeyboardAvoidingView>
      <SheetToast />
    </Modal>
  );
}

interface ScoreTeamCardProps {
  players: ScoreTeamPlayer[];
  title: string;
  subtitle?: string;
  onPress?: () => void;
}

export function ScoreTeamCard({
  players,
  title,
  subtitle,
  onPress,
}: ScoreTeamCardProps) {
  return (
    <Pressable
      style={styles.teamCard}
      onPress={onPress}
      disabled={!onPress}>
      <View style={styles.avatars}>
        {players.length > 0 ? (
          players.map((player, i) => (
            <View
              key={player.id}
              style={[styles.avatarWrap, i > 0 && styles.avatarOverlap]}>
              {player.image ? (
                <FastImage
                  style={styles.avatar}
                  source={{uri: player.image}}
                />
              ) : (
                <ProfilePlaceholder
                  width={normalize(32)}
                  height={normalize(32)}
                />
              )}
            </View>
          ))
        ) : (
          <View style={styles.avatarWrap}>
            <ProfilePlaceholder width={normalize(32)} height={normalize(32)} />
          </View>
        )}
      </View>
      <View style={styles.teamInfo}>
        <Text style={styles.teamName} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.teamSubtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

interface ScoreGridProps {
  sets: ScorePair[];
  onChangeSet: (index: number, side: ScoreSide, value: string) => void;
  winner?: ScoreWinner;
  isSetError?: (index: number) => boolean;
  tiebreaks?: ScorePair[];
  tbErrors?: ScorePairError[];
  tbLabel?: string;
  isTbVisible?: (index: number) => boolean;
  onChangeTb?: (index: number, side: ScoreSide, value: string) => void;
  onAddSet?: () => void;
  canRemoveSet?: (index: number) => boolean;
  onRemoveSet?: (index: number) => void;
  errorText?: string;
}

const SIDES: ScoreSide[] = ['you', 'opponent'];

export function ScoreGrid({
  sets,
  onChangeSet,
  winner,
  isSetError,
  tiebreaks,
  tbErrors,
  tbLabel = 'TB',
  isTbVisible,
  onChangeTb,
  onAddSet,
  canRemoveSet,
  onRemoveSet,
  errorText,
}: ScoreGridProps) {
  const handleChange =
    (cb: ((i: number, side: ScoreSide, v: string) => void) | undefined) =>
    (i: number, side: ScoreSide) =>
    (value: string) => {
      if (cb && SCORE_PATTERN.test(value)) {
        cb(i, side, value);
      }
    };
  const changeSet = handleChange(onChangeSet);
  const changeTb = handleChange(onChangeTb);
  const hasRemovable =
    !!onRemoveSet && !!canRemoveSet && sets.some((_, i) => canRemoveSet(i));

  return (
    <View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.gridScroll}>
        <View style={styles.winnerColumn}>
          {SIDES.map(side => (
            <View key={side} style={styles.winnerSlot}>
              {winner === (side === 'you' ? 'team1' : 'team2') && (
                <View style={styles.winnerTriangle} />
              )}
            </View>
          ))}
        </View>

        <View style={styles.setColumns}>
          {sets.map((set, i) => {
            const tbVisible = !!isTbVisible?.(i);
            const setError = !!isSetError?.(i);
            return (
              <View key={`set-${i}`} style={styles.setColumn}>
                <View style={styles.labelsRow}>
                  <Text style={styles.label}>SET {i + 1}</Text>
                  {tbVisible && <Text style={styles.label}>{tbLabel}</Text>}
                </View>
                {SIDES.map(side => (
                  <View key={side} style={styles.cellRow}>
                    <TextInput
                      style={[
                        styles.cell,
                        tbVisible && styles.cellWithTb,
                        setError && styles.cellError,
                      ]}
                      value={set[side]}
                      onChangeText={changeSet(i, side)}
                      keyboardType="number-pad"
                      returnKeyType="done"
                      maxLength={2}
                    />
                    {tbVisible && (
                      <TextInput
                        style={[
                          styles.cell,
                          styles.tbCell,
                          tbErrors?.[i]?.[side] && styles.tbCellError,
                        ]}
                        value={tiebreaks?.[i]?.[side] ?? ''}
                        onChangeText={changeTb(i, side)}
                        keyboardType="number-pad"
                        returnKeyType="done"
                        maxLength={2}
                      />
                    )}
                  </View>
                ))}
                {hasRemovable && (
                  <View style={styles.removeSlot}>
                    {canRemoveSet?.(i) && (
                      <Pressable
                        onPress={() => onRemoveSet?.(i)}
                        hitSlop={HIT_SLOP}>
                        <TrashSvg
                          width={normalize(20)}
                          height={normalize(20)}
                        />
                      </Pressable>
                    )}
                  </View>
                )}
              </View>
            );
          })}
        </View>

        {onAddSet && (
          <View style={styles.addSetSlot}>
            <Pressable
              style={styles.addSetBtn}
              onPress={onAddSet}
              hitSlop={HIT_SLOP}>
              <PlusSvg
                width={normalize(14)}
                height={normalize(14)}
                color={myColors.primary}
              />
            </Pressable>
          </View>
        )}
      </ScrollView>

      {errorText ? <Text style={styles.errorText}>{errorText}</Text> : null}
    </View>
  );
}

const CELL_WIDTH = normalize(48);
const CELL_HEIGHT = normalize(40);
const LABEL_HEIGHT = normalize(16);
const ROW_GAP = normalize(12);
const LABEL_GAP = normalize(8);

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    flex: 1,
    backgroundColor: '#00000060',
  },
  sheet: {
    backgroundColor: myColors.white,
    borderTopLeftRadius: normalize(24),
    borderTopRightRadius: normalize(24),
    paddingHorizontal: normalize(16),
    maxHeight: '90%',
    shadowColor: '#6D6D6D',
    shadowOffset: {width: 2, height: 0},
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 8,
  },
  handle: {
    alignSelf: 'center',
    width: normalize(64),
    height: 4,
    borderRadius: 2,
    marginTop: normalize(12),
    backgroundColor: myColors.neutral80,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: normalize(4),
    marginRight: normalize(-8),
  },
  title: {
    flex: 1,
    fontSize: normalize(20),
    lineHeight: normalize(32),
    fontFamily: font[700],
    color: myColors.neutral,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: normalize(8),
    marginTop: normalize(8),
  },
  chip: {
    paddingHorizontal: normalize(8),
    paddingVertical: normalize(4),
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#D8F1A3',
    backgroundColor: '#F6FFE2',
  },
  chipText: {
    fontSize: normalize(12),
    lineHeight: normalize(20),
    fontFamily: font[500],
    color: '#5A7915',
  },
  body: {
    marginTop: normalize(16),
  },
  bodyContent: {
    gap: normalize(20),
    paddingBottom: normalize(4),
  },
  footer: {
    paddingTop: normalize(16),
  },
  teamCard: {
    minHeight: normalize(56),
    flexDirection: 'row',
    alignItems: 'center',
    gap: normalize(6),
    paddingHorizontal: normalize(16),
    paddingVertical: normalize(8),
    borderRadius: 6,
    borderLeftWidth: 2,
    borderBottomWidth: 2,
    borderColor: '#EDEDFF',
    backgroundColor: myColors.white,
    shadowColor: '#040070',
    shadowOffset: {width: 0, height: -1},
    shadowOpacity: 0.03,
    shadowRadius: 10,
    elevation: 1,
  },
  avatars: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarWrap: {
    borderWidth: 2,
    borderColor: myColors.white,
    borderRadius: 999,
    backgroundColor: myColors.white,
    overflow: 'hidden',
  },
  avatarOverlap: {
    marginLeft: normalize(-8),
  },
  avatar: {
    width: normalize(32),
    height: normalize(32),
    borderRadius: 999,
  },
  teamInfo: {
    flex: 1,
  },
  teamName: {
    fontSize: normalize(14),
    lineHeight: normalize(20),
    fontFamily: font[600],
    color: '#505050',
  },
  teamSubtitle: {
    fontSize: normalize(12),
    lineHeight: normalize(16),
    fontFamily: font[400],
    color: '#505050',
  },
  gridScroll: {
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  winnerColumn: {
    width: normalize(7),
    marginRight: normalize(20),
    marginTop: LABEL_HEIGHT + LABEL_GAP,
    gap: ROW_GAP,
  },
  winnerSlot: {
    height: CELL_HEIGHT,
    justifyContent: 'center',
  },
  winnerTriangle: {
    width: 0,
    height: 0,
    borderTopWidth: normalize(5),
    borderBottomWidth: normalize(5),
    borderLeftWidth: normalize(7),
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
    borderLeftColor: myColors.success40,
  },
  setColumns: {
    flexDirection: 'row',
    gap: normalize(12),
  },
  setColumn: {
    gap: ROW_GAP,
  },
  labelsRow: {
    flexDirection: 'row',
    height: LABEL_HEIGHT,
    marginBottom: LABEL_GAP - ROW_GAP,
  },
  label: {
    width: CELL_WIDTH,
    textAlign: 'center',
    fontSize: normalize(12),
    lineHeight: LABEL_HEIGHT,
    fontFamily: font[400],
    color: myColors.neutral30,
  },
  cellRow: {
    flexDirection: 'row',
  },
  cell: {
    width: CELL_WIDTH,
    height: CELL_HEIGHT,
    padding: 0,
    borderRadius: 6,
    borderLeftWidth: 3,
    borderBottomWidth: 3,
    borderColor: myColors.neutral90,
    backgroundColor: myColors.neutral95,
    textAlign: 'center',
    textAlignVertical: 'center',
    fontSize: normalize(14),
    fontFamily: font[400],
    color: myColors.neutral30,
  },
  cellWithTb: {
    borderRightWidth: 3,
    borderTopRightRadius: 0,
    borderBottomRightRadius: 0,
    marginRight: -1,
  },
  cellError: {
    borderColor: myColors.error80,
    backgroundColor: myColors.error95,
  },
  tbCell: {
    borderLeftWidth: 0,
    borderTopLeftRadius: 0,
    borderBottomLeftRadius: 0,
    backgroundColor: '#0EA5E91A',
  },
  tbCellError: {
    backgroundColor: myColors.error95,
  },
  removeSlot: {
    height: normalize(24),
    width: CELL_WIDTH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addSetSlot: {
    height: LABEL_HEIGHT + LABEL_GAP + CELL_HEIGHT * 2 + ROW_GAP,
    marginLeft: normalize(15),
    justifyContent: 'center',
  },
  addSetBtn: {
    width: normalize(32),
    height: normalize(32),
    marginTop: LABEL_HEIGHT + LABEL_GAP,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: myColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorText: {
    marginTop: normalize(12),
    fontSize: normalize(12),
    fontFamily: font[600],
    color: myColors.error,
    textAlign: 'center',
  },
});
