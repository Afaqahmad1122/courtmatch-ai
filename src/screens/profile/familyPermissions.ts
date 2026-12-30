export type ChatMode = 'none' | 'no_adult' | 'selected' | 'family' | 'unrestricted';

export interface FamilyPermissionSettings {
  chat: ChatMode;
  chatMembers: number[];
  purchase: 'none' | 'limit' | 'request' | 'unrestricted';
  purchaseLimit: string;
  reservations: 'none' | 'window' | 'unrestricted';
  windowStart: string;
  windowEnd: string;
  leagues: 'none' | 'cost' | 'unrestricted';
  leagueCostLimit: string;
  profile: 'hidden' | 'unrestricted';
  lessons: 'none' | 'cost' | 'unrestricted';
  lessonCostLimit: string;
}

export const defaultFamilyPermissions: FamilyPermissionSettings = {
  chat: 'unrestricted',
  chatMembers: [],
  purchase: 'unrestricted',
  purchaseLimit: '',
  reservations: 'unrestricted',
  windowStart: '8',
  windowEnd: '20',
  leagues: 'unrestricted',
  leagueCostLimit: '',
  profile: 'unrestricted',
  lessons: 'unrestricted',
  lessonCostLimit: '',
};

export const chatModeLabel: Record<ChatMode, string> = {
  none: 'No chat',
  no_adult: 'No adult chat',
  selected: 'Selected members only',
  family: 'Family only',
  unrestricted: 'No restrictions',
};
