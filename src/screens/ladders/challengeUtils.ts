/**
 * Adapt a ladder challenge (challenges-tab shape with `teams[].userTeams`, or
 * match-history shape with `challenger`/`opponent`) into the `match` shape the
 * tournament ScoreModal / ScheduleModal expect: teams carrying a `users` array
 * (id + profile fields) and a `scores` payload so edit-score pre-fills.
 */
export function challengeToMatch(challenge: any, userInfo: any[] = []): any {
  if (!challenge) {
    return null;
  }
  const resolve = (userId: any) =>
    userInfo.find((u: any) => Number(u.id ?? u.userId) === Number(userId));

  const buildUsers = (ids: any[]) =>
    (ids ?? []).map((id: any) => {
      const u = resolve(id) ?? {};
      return {
        id,
        userId: id,
        firstName: u.firstName,
        lastName: u.lastName,
        name: u.name,
        profileImage: u.profileImage ?? u.profilePic,
      };
    });

  let teams: any[] = [];

  if (Array.isArray(challenge.teams) && challenge.teams.length > 0) {
    teams = challenge.teams.map((team: any) => {
      const users =
        Array.isArray(team.users) && team.users.length > 0
          ? team.users
          : (team.userTeams ?? []).map((ut: any) => {
              const u = resolve(ut.userId) ?? ut.user ?? {};
              return {
                id: ut.userId,
                userId: ut.userId,
                firstName: u.firstName,
                lastName: u.lastName,
                name: u.name,
                profileImage: u.profileImage ?? u.profilePic,
              };
            });
      return {...team, users};
    });
  } else if (challenge.challenger || challenge.opponent) {
    // Match-history shape — build both sides from challenger/opponent.
    const side = (src: any) => {
      const ids = src?.userIds ?? (src?.userId != null ? [src.userId] : []);
      const scores = src?.setData
        ? [{setData: src.setData, score: src.score ?? null}]
        : src?.score != null
        ? [{score: src.score}]
        : [];
      return {id: src?.teamId ?? 0, users: buildUsers(ids), scores};
    };
    teams = [side(challenge.challenger), side(challenge.opponent)];
  }

  return {...challenge, teams};
}
