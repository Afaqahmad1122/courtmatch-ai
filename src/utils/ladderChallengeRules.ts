const ACTIVE_CHALLENGE_STATUSES = new Set(["pending", "accepted", "scheduled"]);

export interface LadderChallengeRuleResult {
  valid: boolean;
  reason?: string;
}

interface LadderChallengeRuleInput {
  challengerUserIds: number[];
  challengedUserIds: number[];
  eventData?: any;
  scoreboard?: any;
  challengesData?: any;
  matchHistoryData?: any;
  now?: Date;
}

const toNumber = (value: any): number | null => {
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? num : null;
};

const toRuleNumber = (value: any): number | null => {
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
};

const normalizeTeam = (ids: any[]): number[] =>
  Array.from(new Set((ids ?? []).map(toNumber).filter((id): id is number => id !== null))).sort(
    (a, b) => a - b
  );

const sameTeam = (a: number[], b: number[]) =>
  a.length === b.length && a.every((id, index) => id === b[index]);

const teamsOverlap = (a: number[], b: number[]) => a.some((id) => b.includes(id));

const getRows = (data?: any): any[] => {
  if (!data) return [];
  if (Array.isArray(data)) return data;
  if (Array.isArray(data.data)) return data.data;
  return [];
};

const rowUserIds = (row: any): number[] =>
  normalizeTeam(
    Array.isArray(row?.userIds) && row.userIds.length > 0
      ? row.userIds
      : [row?.userId, row?.partnerUserId].filter(Boolean)
  );

const getTeamIds = (team?: any): number[] =>
  normalizeTeam((team?.userTeams ?? []).map((ut: any) => ut?.userId));

const getChallengeTeams = (challenge: any) => {
  const teams = challenge?.teams ?? [];
  if (teams.length === 0 && (challenge?.challenger || challenge?.opponent)) {
    return {
      challengerIds: normalizeTeam(
        challenge?.challenger?.userIds ?? [challenge?.challenger?.userId].filter(Boolean)
      ),
      opponentIds: normalizeTeam(challenge?.opponent?.userIds ?? [challenge?.opponent?.userId].filter(Boolean)),
    };
  }

  const challengerTeam =
    teams.find((team: any) => Number(team?.id) === Number(challenge?.challengerTeamId)) ?? teams[0];
  const opponentTeam =
    teams.find((team: any) => Number(team?.id) !== Number(challenge?.challengerTeamId)) ?? teams[1];

  return {
    challengerIds: getTeamIds(challengerTeam),
    opponentIds: getTeamIds(opponentTeam),
  };
};

const sidesMatch = (a1: number[], a2: number[], b1: number[], b2: number[]) =>
  (sameTeam(a1, b1) && sameTeam(a2, b2)) || (sameTeam(a1, b2) && sameTeam(a2, b1));

const getDate = (item: any): Date | null => {
  const raw =
    item?.completedAt ??
    item?.updatedAt ??
    item?.createdAt ??
    item?.startDateString ??
    item?.startDate ??
    item?.date;
  if (!raw) return null;

  const date =
    typeof raw === "number"
      ? new Date(raw > 9999999999 ? raw : raw * 1000)
      : new Date(String(raw).replace(" ", "T"));

  return Number.isNaN(date.getTime()) ? null : date;
};

const getRank = (scoreboard: any, teamIds: number[]): number | null => {
  const rows = getRows(scoreboard);
  for (let index = 0; index < rows.length; index += 1) {
    const ids = rowUserIds(rows[index]);
    if (sameTeam(ids, teamIds)) {
      return Number(rows[index]?.position ?? rows[index]?.rank ?? index + 1);
    }
  }
  return null;
};

const periodStart = (now: Date, period?: string) => {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);

  if ((period ?? "").toLowerCase() === "month") {
    start.setDate(1);
    return start;
  }

  const day = start.getDay();
  const diffToMonday = (day + 6) % 7;
  start.setDate(start.getDate() - diffToMonday);
  return start;
};

const getAllChallengeLikeItems = (challengesData?: any, matchHistoryData?: any) => [
  ...getRows(challengesData),
  ...getRows(matchHistoryData),
];

export function evaluateLadderChallengeRules({
  challengerUserIds,
  challengedUserIds,
  eventData,
  scoreboard,
  challengesData,
  matchHistoryData,
  now = new Date(),
}: LadderChallengeRuleInput): LadderChallengeRuleResult {
  const challengerIds = normalizeTeam(challengerUserIds);
  const opponentIds = normalizeTeam(challengedUserIds);

  if (challengerIds.length === 0 || opponentIds.length === 0) {
    return { valid: false, reason: "Please select challenger and opponent." };
  }

  if (teamsOverlap(challengerIds, opponentIds)) {
    return { valid: false, reason: "A player cannot challenge themselves or their own team." };
  }

  const challenges = getRows(challengesData);
  const activeChallenges = challenges.filter((challenge) =>
    ACTIVE_CHALLENGE_STATUSES.has(String(challenge?.status ?? "").toLowerCase())
  );

  const hasSameActiveChallenge = activeChallenges.some((challenge) => {
    const teams = getChallengeTeams(challenge);
    return sidesMatch(challengerIds, opponentIds, teams.challengerIds, teams.opponentIds);
  });

  if (hasSameActiveChallenge) {
    return {
      valid: false,
      reason: "These players already have an active challenge with each other.",
    };
  }

  const maxActiveChallenges = toNumber(eventData?.maxActiveChallenges);
  if (maxActiveChallenges !== null) {
    const startedActiveCount = activeChallenges.filter((challenge) =>
      sameTeam(getChallengeTeams(challenge).challengerIds, challengerIds)
    ).length;

    if (startedActiveCount >= maxActiveChallenges) {
      return {
        valid: false,
        reason: `This challenger already has ${maxActiveChallenges} active challenge${
          maxActiveChallenges === 1 ? "" : "s"
        }.`,
      };
    }
  }

  const challengerRank = getRank(scoreboard, challengerIds);
  const opponentRank = getRank(scoreboard, opponentIds);
  if (challengerRank !== null && opponentRank !== null) {
    if (challengerRank === opponentRank) {
      return { valid: false, reason: "Players with the same rank cannot challenge each other." };
    }

    if (opponentRank < challengerRank) {
      const challengeUpRanks = toNumber(eventData?.challengeUpRanks);
      if (challengeUpRanks !== null && challengerRank - opponentRank > challengeUpRanks) {
        return {
          valid: false,
          reason: `Players can only challenge ${challengeUpRanks} rank${
            challengeUpRanks === 1 ? "" : "s"
          } above them.`,
        };
      }
    } else {
      const challengeDownSpots = toNumber(eventData?.challengeDownSpots);
      if (challengeDownSpots !== null && opponentRank - challengerRank > challengeDownSpots) {
        return {
          valid: false,
          reason: `Players can only challenge down ${challengeDownSpots} spot${
            challengeDownSpots === 1 ? "" : "s"
          }.`,
        };
      }
    }
  }

  const challengeWindowDays = toRuleNumber(eventData?.challengeWindowDays);
  if (challengeWindowDays !== null && challengeWindowDays > 0) {
    const latestPastChallengeDate = getAllChallengeLikeItems(challengesData, matchHistoryData)
      .filter((item) => !ACTIVE_CHALLENGE_STATUSES.has(String(item?.status ?? "").toLowerCase()))
      .filter((item) => {
        const teams = getChallengeTeams(item);
        return sidesMatch(challengerIds, opponentIds, teams.challengerIds, teams.opponentIds);
      })
      .map(getDate)
      .filter((date): date is Date => !!date)
      .sort((a, b) => b.getTime() - a.getTime())[0];

    if (latestPastChallengeDate) {
      const elapsedDays = (now.getTime() - latestPastChallengeDate.getTime()) / (1000 * 60 * 60 * 24);
      if (elapsedDays < challengeWindowDays) {
        return {
          valid: false,
          reason: `Players must wait ${challengeWindowDays} day${
            challengeWindowDays === 1 ? "" : "s"
          } before re-challenging the same person.`,
        };
      }
    }
  }

  const challengesPerPeriod = toNumber(eventData?.challengesPerPeriod);
  if (challengesPerPeriod !== null) {
    const start = periodStart(now, eventData?.challengePeriod);
    const startedInPeriod = challenges.filter((challenge) => {
      const date = getDate(challenge);
      const status = String(challenge?.status ?? "").toLowerCase();
      return (
        date !== null &&
        date >= start &&
        date <= now &&
        status !== "denied" &&
        sameTeam(getChallengeTeams(challenge).challengerIds, challengerIds)
      );
    }).length;

    if (startedInPeriod >= challengesPerPeriod) {
      return {
        valid: false,
        reason: `This challenger has already started ${challengesPerPeriod} challenge${
          challengesPerPeriod === 1 ? "" : "s"
        } this ${(eventData?.challengePeriod ?? "week").toString().toLowerCase()}.`,
      };
    }
  }

  return { valid: true };
}

export function getRankForUsers(scoreboard: any, userIds: number[]): number | null {
  return getRank(scoreboard, normalizeTeam(userIds));
}

export function isChallengeAcceptExpired(challenge: any, deadlineDays?: number, now = new Date()) {
  const days = toRuleNumber(deadlineDays);
  const createdAt = challenge?.createdAt
    ? typeof challenge.createdAt === "number"
      ? new Date(challenge.createdAt > 9999999999 ? challenge.createdAt : challenge.createdAt * 1000)
      : new Date(String(challenge.createdAt).replace(" ", "T"))
    : getDate(challenge);
  if (days === null || days <= 0 || !createdAt) return false;
  if (Number.isNaN(createdAt.getTime())) return false;
  const deadline = new Date(createdAt);
  deadline.setDate(deadline.getDate() + days);
  return deadline.getTime() < now.getTime();
}
