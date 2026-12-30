import React, {useEffect, useState} from 'react';
import {StyleSheet, Text, View} from 'react-native';
import Toast from 'react-native-toast-message';
import {normalize} from '../../utils/responsive';
import font from '../../constants/font.style';
import {myColors} from '../../constants/theme';
import moment from 'moment';
import Button from '../../components/Button';
import ScoreSheet, {
  ScoreGrid,
  ScoreTeamCard,
  ScoreTeamPlayer,
  showToastAfterClose,
} from '../../components/ScoreSheet';
import {submitGameScoreAction} from '../../services/V1/actions';
import {
  isCalcuttaType,
  isRoundRobinType,
  isTempUser,
} from '../../utils/tournamentUtils';

interface SetRow {
  you: string;
  opponent: string;
}

interface TbRow {
  you: string;
  opponent: string;
}

interface TbErr {
  you: boolean;
  opponent: boolean;
}

interface Props {
  visible: boolean;
  match: any;
  userInfo: any[];
  tournamentType: string;
  maxSet?: number;
  event?: any;
  onClose: () => void;
  onSuccess: () => void;
}

function getUserInfo(userInfo: any[], userId: number) {
  return userInfo?.find(u => u.id === userId || u.userId === userId);
}

// Winner from already-resolved set scores. Tied sets are pre-resolved via TB by
// resolveTbSets before this is called, so this just counts set wins exactly like
// the web getCurrentWinner (USTA scoring for pool/group, total games for best-of-1).
function getCurrentWinner(
  sets: SetRow[],
  maxSet: number,
  matchStage: string | undefined,
): 'team1' | 'team2' | 'tie' | null {
  const hasValid = sets.some(s => Number(s.you) > 0 || Number(s.opponent) > 0);
  if (!hasValid) {
    return null;
  }

  const isPoolStage = matchStage === 'pool' || matchStage === 'group';
  let t1 = 0;
  let t2 = 0;

  if (maxSet === 1) {
    sets.forEach(s => {
      t1 += Number(s.you) || 0;
      t2 += Number(s.opponent) || 0;
    });
  } else if (isPoolStage) {
    let t1SetWins = 0;
    let t2SetWins = 0;
    sets.forEach(s => {
      const a = Number(s.you) || 0;
      const b = Number(s.opponent) || 0;
      if (a > b) {t1SetWins++;}
      else if (b > a) {t2SetWins++;}
    });
    if (t1SetWins > t2SetWins) {
      t1 = 3;
      t2 = 1 + t2SetWins;
    } else if (t2SetWins > t1SetWins) {
      t2 = 3;
      t1 = 1 + t1SetWins;
    } else {
      t1 = 1 + t1SetWins;
      t2 = 1 + t2SetWins;
    }
  } else {
    sets.forEach(s => {
      const a = Number(s.you) || 0;
      const b = Number(s.opponent) || 0;
      if (a > b) {t1++;}
      else if (b > a) {t2++;}
    });
  }

  if (t1 > t2) {return 'team1';}
  if (t2 > t1) {return 'team2';}
  return 'tie';
}

function getTeamCardProps(
  team: any,
  teamName: string | undefined,
  userInfo: any[],
  isRotate: boolean,
) {
  const users: any[] = team?.users ?? [];
  const visibleUsers = users.filter(u => !isTempUser(u.id ?? u.userId));
  const title =
    visibleUsers.length > 0
      ? visibleUsers
          .map((u: any) => {
            const info = getUserInfo(userInfo, u.id ?? u.userId);
            return info?.firstName && info?.lastName
              ? `${info.firstName} ${info.lastName}`
              : info?.firstName ?? u.name ?? '';
          })
          .filter(Boolean)
          .join(' & ')
      : team?.pairingLabel || team?.name || 'TBD';
  const players: ScoreTeamPlayer[] = users.map((u: any, i: number) => ({
    id: u.id ?? u.userId ?? i,
    image: getUserInfo(userInfo, u.id ?? u.userId)?.profileImage,
  }));
  const subtitle =
    !isRotate && !!teamName && teamName !== title ? teamName : undefined;
  return {players, title, subtitle};
}

function getInitialSets(match: any, maxSet: number): SetRow[] {
  const isPoolStage =
    match?.stage === 'pool' || match?.stage === 'group';

  // Number of set inputs comes from the event's maxSet (best-of-N). Best-of-1
  // shows 1 in pool play, 3 elsewhere (single-set playoff = 10-pt tiebreak).
  const numberOfSets =
    maxSet === 1 ? (isPoolStage ? 1 : 3) : Number(maxSet) || 3;

  const t1Data: any[] = match?.teams?.[0]?.scores?.[0]?.setData ?? [];
  const t2Data: any[] = match?.teams?.[1]?.scores?.[0]?.setData ?? [];
  if (t1Data.length > 0 && t2Data.length > 0) {
    // Pad recorded sets out to maxSet (never truncate) — matches web.
    const count = Math.max(t1Data.length, t2Data.length, numberOfSets);
    return Array.from({length: count}, (_, i) => ({
      you: t1Data[i]?.toString() ?? '',
      opponent: t2Data[i]?.toString() ?? '',
    }));
  }

  return Array.from({length: numberOfSets}, () => ({you: '', opponent: ''}));
}

function getInitialTbs(match: any, length: number): TbRow[] {
  const t1: any[] = match?.teams?.[0]?.scores?.[0]?.tiebreakerData ?? [];
  const t2: any[] = match?.teams?.[1]?.scores?.[0]?.tiebreakerData ?? [];
  return Array.from({length}, (_, i) => ({
    you: t1[i] != null ? String(t1[i]) : '',
    opponent: t2[i] != null ? String(t2[i]) : '',
  }));
}

export default function ScoreModal({
  visible,
  match,
  userInfo,
  tournamentType,
  maxSet = 3,
  event,
  onClose,
  onSuccess,
}: Props) {
  const [sets, setSets] = useState<SetRow[]>(() =>
    getInitialSets(match, maxSet),
  );
  const [tbs, setTbs] = useState<TbRow[]>(() =>
    getInitialTbs(match, getInitialSets(match, maxSet).length),
  );
  const [tbErrors, setTbErrors] = useState<TbErr[]>([]);
  const [tbErrorText, setTbErrorText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const team1 = match?.teams?.[0];
  const team2 = match?.teams?.[1];

  const isCalcutta = isCalcuttaType(tournamentType);
  const isRoundRobin = isRoundRobinType(tournamentType);
  const matchStage = match?.stage;
  // Tiebreaker config — mirrors web ScoreSubmissionModalRefined.
  const localTiebreakerType: string = event?.tiebreakerType ?? '10';
  // Calcutta resolves any tied set with a per-set tiebreaker (target points 10/7).
  const calcuttaTbActive = isCalcutta && localTiebreakerType !== 'none';
  // Non-Calcutta: the deciding (final) set is played as a 10-pt match tiebreak.
  const localFinalSetTiebreaker =
    !isCalcutta && maxSet > 1 && !!event?.finalSetTiebreaker;
  const isFinalTiebreakSet = (i: number) =>
    localFinalSetTiebreaker && i === maxSet - 1;
  // Calcutta enforces a target (10/7, win by 2); final-set TB has no enforced target.
  const tbTarget = calcuttaTbActive
    ? localTiebreakerType === '7'
      ? 7
      : 10
    : 0;
  const tbHeaderLabel = tbTarget ? `TB${tbTarget}` : 'TB';

  useEffect(() => {
    if (visible && match) {
      const initialSets = getInitialSets(match, maxSet);
      setSets(initialSets);
      setTbs(getInitialTbs(match, initialSets.length));
      setTbErrors([]);
      setTbErrorText('');
    }
  }, [visible, match?.id]);

  const isPoolStage = matchStage === 'pool' || matchStage === 'group';
  const effectiveMaxSet =
    maxSet === 1 && !isPoolStage ? 3 : maxSet === 1 && isPoolStage ? 1 : maxSet;

  // Resolve tied sets to TB-winner +1 (web resolveTbSets), then count set wins so the
  // displayed winner respects the tiebreaker. Calcutta resolves every tied set; the
  // non-Calcutta final-set tiebreaker resolves only the deciding set.
  const resolveTbSets = (raw: SetRow[]): SetRow[] => {
    if (!calcuttaTbActive && !localFinalSetTiebreaker) {
      return raw;
    }
    const indices = calcuttaTbActive ? raw.map((_, i) => i) : [maxSet - 1];
    let next = raw;
    let copied = false;
    for (const fi of indices) {
      const s = raw[fi];
      if (!s) {
        continue;
      }
      const tied = s.you !== '' && s.opponent !== '' && s.you === s.opponent;
      const y = tbs[fi]?.you ?? '';
      const o = tbs[fi]?.opponent ?? '';
      if (!tied || y === '' || o === '' || parseInt(y, 10) === parseInt(o, 10)) {
        continue;
      }
      if (!copied) {
        next = raw.map(x => ({...x}));
        copied = true;
      }
      const base = parseInt(next[fi].you, 10);
      if (parseInt(y, 10) > parseInt(o, 10)) {
        next[fi].you = String(base + 1);
      } else {
        next[fi].opponent = String(base + 1);
      }
    }
    return next;
  };

  const winner = getCurrentWinner(resolveTbSets(sets), maxSet, matchStage);
  const tieBlocked = winner === 'tie' && !isCalcutta && !isRoundRobin;
  const hasTbError = tbErrors.some(e => e?.you || e?.opponent);

  // Best-of-N rule: winner must reach ceil(maxSet/2) set wins (skipped for round-robin
  // pool play and best-of-1). Mirrors web validateMatchFormat.
  const validateBestOfN = (a: number[], b: number[]): boolean => {
    if (maxSet < 2 || isRoundRobin) {
      return true;
    }
    const requiredWins = Math.ceil(maxSet / 2);
    let w1 = 0;
    let w2 = 0;
    for (let p = 0; p < a.length; p++) {
      if (a[p] > b[p]) {
        w1++;
      } else if (b[p] > a[p]) {
        w2++;
      }
    }
    if (w1 < requiredWins && w2 < requiredWins) {
      Toast.show({
        type: 'error',
        text2: `Best of ${maxSet}: winner must win ${requiredWins} sets`,
      });
      return false;
    }
    return true;
  };

  const finishSubmit = (res: any) => {
    setIsSubmitting(false);
    if (res !== null) {
      showToastAfterClose({
        type: 'success',
        text2: 'Score submitted successfully',
      });
      resetState();
      onSuccess();
    } else {
      Toast.show({type: 'error', text2: 'Failed to submit score'});
    }
  };

  const handleSubmit = async () => {
    const filledIdx: number[] = sets
      .map((s, i) => (s.you !== '' || s.opponent !== '' ? i : -1))
      .filter(i => i >= 0);
    if (filledIdx.length === 0) {
      Toast.show({
        type: 'error',
        text2: 'Please enter scores for at least one set',
      });
      return;
    }
    if (tieBlocked) {
      Toast.show({type: 'error', text2: 'Match cannot end in a tie'});
      return;
    }

    const s1 = filledIdx.map(i => parseInt(sets[i].you, 10) || 0);
    const s2 = filledIdx.map(i => parseInt(sets[i].opponent, 10) || 0);

    if (calcuttaTbActive || localFinalSetTiebreaker) {
      // Validate every set's tiebreaker pair (mirrors web handleSubmitScore).
      const nextErrors: TbErr[] = [];
      let firstMsg = '';
      sets.forEach((_, i) => {
        const {err, msg} = computeTbError(tbs, i);
        nextErrors[i] = err;
        if ((err.you || err.opponent) && !firstMsg) {
          firstMsg = msg;
        }
      });
      setTbErrors(nextErrors);
      if (firstMsg) {
        setTbErrorText(firstMsg);
        Toast.show({type: 'error', text2: firstMsg});
        return;
      }
      setTbErrorText('');

      const hasTbData = filledIdx.some(
        i => (tbs[i]?.you ?? '') !== '' || (tbs[i]?.opponent ?? '') !== '',
      );
      // Send null explicitly when cleared so the backend wipes stored TB data.
      const tb1 = hasTbData
        ? filledIdx.map(i =>
            (tbs[i]?.you ?? '') !== '' ? parseInt(tbs[i].you, 10) : null,
          )
        : null;
      const tb2 = hasTbData
        ? filledIdx.map(i =>
            (tbs[i]?.opponent ?? '') !== ''
              ? parseInt(tbs[i].opponent, 10)
              : null,
          )
        : null;

      // Best-of-N completion: count a tied set with TB data as a win for the TB
      // winner (without mutating setData — the backend stores both and resolves
      // ties via tiebreakerData). Calcutta resolves every tied set; final-set TB
      // resolves only the deciding set.
      const formatS1 = s1.slice();
      const formatS2 = s2.slice();
      const formatIndices = calcuttaTbActive ? filledIdx.slice() : [maxSet - 1];
      for (const setIdx of formatIndices) {
        const pos = filledIdx.indexOf(setIdx);
        if (pos === -1 || formatS1[pos] !== formatS2[pos]) {
          continue;
        }
        const tbYou = tbs[setIdx]?.you ?? '';
        const tbOpp = tbs[setIdx]?.opponent ?? '';
        if (tbYou === '' || tbOpp === '') {
          continue;
        }
        if (parseInt(tbYou, 10) > parseInt(tbOpp, 10)) {
          formatS1[pos] = formatS2[pos] + 1;
        } else {
          formatS2[pos] = formatS1[pos] + 1;
        }
      }
      if (!validateBestOfN(formatS1, formatS2)) {
        return;
      }

      setIsSubmitting(true);
      const scores = [
        {teamId: team1?.id, setData: s1, tiebreakerData: tb1},
        {teamId: team2?.id, setData: s2, tiebreakerData: tb2},
      ];
      const res = await submitGameScoreAction(match.id, scores, {
        nonPointTiebreaker: !!event?.nonPointTiebreaker,
      });
      finishSubmit(res);
    } else {
      if (!validateBestOfN(s1, s2)) {
        return;
      }
      setIsSubmitting(true);
      const scores = [
        {teamId: team1?.id, setData: s1},
        {teamId: team2?.id, setData: s2},
      ];
      const res = await submitGameScoreAction(match.id, scores);
      finishSubmit(res);
    }
  };

  const resetState = () => {
    setSets([
      {you: '', opponent: ''},
      {you: '', opponent: ''},
      {you: '', opponent: ''},
    ]);
    setTbs([
      {you: '', opponent: ''},
      {you: '', opponent: ''},
      {you: '', opponent: ''},
    ]);
    setTbErrors([]);
    setTbErrorText('');
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  const updateSet = (
    index: number,
    field: 'you' | 'opponent',
    value: string,
  ) => {
    if (!/^\d*$/.test(value)) {
      return;
    }
    const next = [...sets];
    next[index] = {...next[index], [field]: value};
    setSets(next);
    // Clear TB row + its error for this set when main scores are edited (web).
    if (tbs[index] && (tbs[index].you !== '' || tbs[index].opponent !== '')) {
      const nextTbs = [...tbs];
      nextTbs[index] = {you: '', opponent: ''};
      setTbs(nextTbs);
      if (tbErrors[index]?.you || tbErrors[index]?.opponent) {
        const errs = [...tbErrors];
        errs[index] = {you: false, opponent: false};
        setTbErrors(errs);
      }
      setTbErrorText('');
    }
  };

  // Validate a single set's tiebreaker pair — mirrors web validateTbAt:
  // completeness, equal-scores, and first-to-N + win-by-2 enforcement.
  const computeTbError = (
    tbsArr: TbRow[],
    i: number,
  ): {err: TbErr; msg: string} => {
    const youRaw = tbsArr[i]?.you ?? '';
    const oppRaw = tbsArr[i]?.opponent ?? '';
    const youFilled = youRaw !== '';
    const oppFilled = oppRaw !== '';
    if (!youFilled && !oppFilled) {
      return {err: {you: false, opponent: false}, msg: ''};
    }
    const youErr = oppFilled && !youFilled;
    const oppErr = youFilled && !oppFilled;
    const equalErr = youFilled && oppFilled && youRaw === oppRaw;
    let targetErr = false;
    if (tbTarget > 0 && youFilled && oppFilled && !equalErr) {
      const y = parseInt(youRaw, 10);
      const o = parseInt(oppRaw, 10);
      const w = Math.max(y, o);
      const l = Math.min(y, o);
      if (!(w >= tbTarget && w - l >= 2)) {
        targetErr = true;
      }
    }
    const bothErr = equalErr || targetErr;
    const msg =
      youErr || oppErr
        ? 'Both tiebreaker scores must be entered'
        : equalErr
        ? 'Tiebreaker scores cannot be equal'
        : targetErr
        ? `Tiebreaker is first to ${tbTarget}, win by 2`
        : '';
    return {err: {you: youErr || bothErr, opponent: oppErr || bothErr}, msg};
  };

  const updateTb = (
    index: number,
    field: 'you' | 'opponent',
    value: string,
  ) => {
    if (!/^\d*$/.test(value)) {
      return;
    }
    const next = [...tbs];
    while (next.length <= index) {
      next.push({you: '', opponent: ''});
    }
    next[index] = {...next[index], [field]: value};
    setTbs(next);
    // Validate live as the user types (web validates on blur).
    const {err, msg} = computeTbError(next, index);
    const errs = [...tbErrors];
    errs[index] = err;
    setTbErrors(errs);
    setTbErrorText(msg);
  };

  const isSetTied = (s: SetRow) =>
    s.you !== '' &&
    s.opponent !== '' &&
    parseInt(s.you, 10) === parseInt(s.opponent, 10);

  const showTbForSet = (i: number, s: SetRow) => {
    if (!calcuttaTbActive && !isFinalTiebreakSet(i)) {return false;}
    const tied = isSetTied(s);
    const hasTbValue =
      (tbs[i]?.you ?? '') !== '' || (tbs[i]?.opponent ?? '') !== '';
    return tied || hasTbValue;
  };

  const addSet = () => {
    setSets([...sets, {you: '', opponent: ''}]);
    setTbs([...tbs, {you: '', opponent: ''}]);
  };

  const isRotate = tournamentType === 'round_robin_rotate';
  const tieRuleActive = !isCalcutta && !isRoundRobin;
  const chips = [
    match?.round != null ? `R${match.round}` : null,
    match?.matchNumber != null ? `Game ${match.matchNumber}` : null,
    match?.startDate && match?.endDate
      ? `${moment.unix(match.startDate / 1000).format('HH:mm')} - ${moment
          .unix(match.endDate / 1000)
          .format('HH:mm')}`
      : null,
    match?.resourceName || null,
  ].filter((chip): chip is string => !!chip);

  return (
    <ScoreSheet
      visible={visible}
      title="Submit Score"
      chips={chips}
      onClose={handleClose}
      footer={
        <Button
          title="Submit"
          isLoading={isSubmitting}
          disabled={tieBlocked || hasTbError}
          onPress={handleSubmit}
          style={styles.submitBtn}
        />
      }>
      <ScoreTeamCard
        {...getTeamCardProps(team1, match?.team1, userInfo, isRotate)}
      />
      <ScoreGrid
        sets={sets}
        onChangeSet={updateSet}
        winner={winner}
        isSetError={i =>
          tieRuleActive && isSetTied(sets[i]) && !showTbForSet(i, sets[i])
        }
        tiebreaks={tbs}
        tbErrors={tbErrors}
        tbLabel={tbHeaderLabel}
        isTbVisible={i => showTbForSet(i, sets[i])}
        onChangeTb={updateTb}
        onAddSet={sets.length < effectiveMaxSet ? addSet : undefined}
        errorText={tbErrorText}
      />
      <ScoreTeamCard
        {...getTeamCardProps(team2, match?.team2, userInfo, isRotate)}
      />
      {tieBlocked && (
        <View style={styles.tieWarning}>
          <Text style={styles.tieWarningText}>
            Match cannot end in a tie. Adjust scores to determine a winner.
          </Text>
        </View>
      )}
    </ScoreSheet>
  );
}

const styles = StyleSheet.create({
  tieWarning: {
    backgroundColor: myColors.error95,
    borderRadius: normalize(10),
    borderWidth: 1,
    borderColor: myColors.error80,
    padding: normalize(12),
  },
  tieWarningText: {
    fontSize: normalize(12),
    fontFamily: font[500],
    color: myColors.error40,
  },
  submitBtn: {
    marginVertical: 0,
  },
});
