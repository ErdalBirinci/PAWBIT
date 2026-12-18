import type { FoodItem, PetMood, PetState, ShopItem, Stage } from '@pawbit/engine';

export interface UserInfo {
  id: string;
  email: string;
  displayName: string;
  role: string;
  emailVerified: boolean;
  createdAt?: number;
}

export interface ProfileInfo {
  bio: string;
  timezone: string;
  locale: string;
  theme: string;
  discoverable: number;
}

export interface Wallet {
  coins: number;
  gems: number;
}

export interface MeData {
  user: UserInfo;
  profile: ProfileInfo;
  settings: Record<string, unknown>;
  wallet: Wallet;
  tier: 'free' | 'premium';
  entitlements: Record<string, unknown>;
  unreadNotifications?: NotificationEntry[];
  features?: {
    aiConfigured?: boolean;
    aiEnabled?: boolean;
    stripeConfigured?: boolean;
    devBilling?: boolean;
    emailMode?: string;
  };
}

/** Pet state as returned by the server (PetState + presentation helpers). */
export interface PetClient extends PetState {
  equipped: string[];
  mood: PetMood;
  ageHours: number;
}

export interface Habitat {
  wallpaper: string;
  flooring: string;
  placed: string[];
}

export interface CharacterInfo {
  id: string;
  name: string;
  species: string;
  title: string;
  ability?: { id: string; name: string; description: string };
  sleep?: { start: number; end: number; nocturnal: boolean };
  careTips?: string[];
}

export interface PetDetail {
  pet: PetClient;
  character: CharacterInfo;
  habitat: Habitat;
  equipped: string[];
  evolution?: { from: string; to: string; branch: string | null; at: number }[];
  nextEvolution?: {
    next: Stage | null;
    requirements?: { label: string; current: number; target: number; met: boolean }[];
    hint?: string;
  } | null;
  ageHours?: number;
  wallet?: Wallet;
  quests?: Quest[];
  dateKey?: string;
  localHour?: number;
  fetchedAt?: number;
}

export interface PetListEntry extends PetClient {
  character: { name: string; species: string; title: string };
  habitat: Habitat;
}

export interface PetsResponse {
  pets: PetListEntry[];
  slots: number;
  tier: 'free' | 'premium';
  unlockedCharacters: string[];
}

export interface FoodEntry extends FoodItem {
  quantity: number;
}

export interface ItemEntry extends ShopItem {
  quantity: number;
  equippedBy?: { petId: string; petName: string }[];
}

export interface InventoryData {
  wallet: Wallet;
  foods: FoodEntry[];
  items: ItemEntry[];
  transactions?: { id: number; kind: string; currency: string; amount: number; meta: Record<string, unknown>; createdAt: number }[];
  fetchedAt?: number;
}

export interface Quest {
  id: string;
  name: string;
  description: string;
  target: number;
  progress: number;
  coins: number;
  xp: number;
  complete: boolean;
  claimed: boolean;
  icon?: string;
}

export interface QuestsData {
  dateKey?: string;
  quests: Quest[];
  claimedDays?: string[];
  eventQuests?: { eventId: string; eventName: string; name: string; description: string; target: number; coins: number; xp: number }[];
  fetchedAt?: number;
}

export interface NotificationEntry {
  id: number;
  kind: string;
  title: string;
  body: string;
  data?: Record<string, unknown>;
  readAt: number | null;
  createdAt: number;
}

export interface NotificationsData {
  notifications: NotificationEntry[];
  fetchedAt?: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  provider: string | null;
  createdAt: number;
}

export interface ChatThread {
  messages: ChatMessage[];
  usage: { used: number; limit: number };
  aiEnabled: boolean;
  aiConfigured: boolean;
}

export interface ChatResponse {
  reply: string;
  provider: string;
  safety?: string;
  aiConfigured: boolean;
  usage: { used: number; limit: number };
  memoriesUsed?: string[];
  newMemories?: string[];
  messageId: string;
  intent?: string;
  providerError?: string;
}

export interface UnlockedAchievement {
  id: string;
  name: string;
  coins: number;
  gems: number;
  xp: number;
}

export interface ActionResponse {
  ok: boolean;
  reason?: string;
  message: string;
  reaction?: string;
  xpGained?: number;
  coinsGained?: number;
  evolvedTo?: string;
  hatched?: boolean;
  pet: PetClient;
  wallet: Wallet;
  quests?: Quest[];
  achievements?: UnlockedAchievement[];
  dateKey?: string;
}

export interface ClaimResponse {
  ok: boolean;
  wallet?: Wallet;
  [key: string]: unknown;
}
