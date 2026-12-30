export const TOURNAMENT_FORMATS: {key: string; label: string; desc: string}[] = [
  {
    key: 'single_elimination',
    label: 'Single Elimination',
    desc: 'A player is eliminated after one loss. Winners advance each round until a champion is decided.',
  },
  {
    key: 'double_elimination',
    label: 'Double Elimination',
    desc: 'A player is eliminated after two losses, with a second chance through a losers bracket.',
  },
  {
    key: 'round_robin',
    label: 'Round Robin',
    desc: 'Each player competes against all others, and rankings are based on total results.',
  },
  {
    key: 'round_robin_single',
    label: 'Round Robin with Play-Offs (Single Elimination)',
    desc: 'Players start in a round robin, then top players advance to a single-elimination final stage.',
  },
  {
    key: 'round_robin_double',
    label: 'Round Robin with Play-Offs (Double Elimination)',
    desc: 'Players start in a round robin, then top players advance to a double-elimination playoff.',
  },
  {
    key: 'round_robin_rotate',
    label: 'Rotate Partner',
    desc: 'Players switch partners each round for variety and balanced play.',
  },
  {
    key: 'calcutta',
    label: 'Calcutta',
    desc: 'Team-based tournament where players rotate partners within their team and play against equivalent level pairings from other teams.',
  },
];

// Gender + team-size matrix shared across event create forms
export const EVENT_TYPES = [
  {id: 1, name: "Men's singles", gender: 'M', size: 1},
  {id: 2, name: "Men's doubles", gender: 'M', size: 2},
  {id: 3, name: "Women's singles", gender: 'F', size: 1},
  {id: 4, name: "Women's doubles", gender: 'F', size: 2},
  {id: 5, name: 'Mixed singles', gender: 'A', size: 1},
  {id: 6, name: 'Mixed doubles', gender: 'A', size: 2},
];

export const MAX_SET_OPTIONS = ['1', '3', '5'];

export const COST_RE = /^\d+(\.\d{0,2})?$/;
