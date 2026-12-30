// Codes must match the web app's REACTIONS map (src/utils/reactions.ts there) —
// the backend just stores whatever numeric code is sent, so both platforms have
// to agree on what each code means or a reaction added on one side is unrecognized
// (and hidden) on the other.
export const EMOJIES = [
  {id: 1, code: 1, icon: '👍'},
  {id: 2, code: 2, icon: '❤️'},
  {id: 3, code: 3, icon: '😂'},
  {id: 4, code: 4, icon: '😢'},
  {id: 5, code: 5, icon: '👎'},
  {id: 6, code: 6, icon: '😠'},
];

export interface ReactionGroup {
  reactId: number;
  icon: string;
  count: number;
  userIds: any[];
}

// Groups a flat `{userId, reactId}[]` into one pill per emoji with a count,
// instead of one pill per person — and drops any reactId that doesn't map to
// a known emoji instead of rendering a blank pill.
export function groupReactions(
  reactions: {userId: any; reactId: any}[] = [],
): ReactionGroup[] {
  const byReactId = new Map<number, any[]>();
  for (const r of reactions ?? []) {
    const key = Number(r.reactId);
    if (!byReactId.has(key)) byReactId.set(key, []);
    byReactId.get(key)!.push(r.userId);
  }
  return Array.from(byReactId.entries())
    .map(([reactId, userIds]) => ({
      reactId,
      icon: EMOJIES.find(e => e.code === reactId)?.icon,
      count: userIds.length,
    }))
    .filter((g): g is ReactionGroup => !!g.icon);
}
