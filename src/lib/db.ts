import type {
  Bookmark, Comment, Conversation, Follow, Like, Message, Notification,
  Post, Repost, Session, User, UserSettings,
} from '@/types';
import { loadJSON, saveJSON, STORAGE_KEY } from './utils';

export interface DB {
  users: User[];
  posts: Post[];
  comments: Comment[];
  likes: Like[];
  bookmarks: Bookmark[];
  reposts: Repost[];
  follows: Follow[];
  conversations: Conversation[];
  messages: Message[];
  notifications: Notification[];
  settings: UserSettings[];
  sessions: Session[];
}

const avatar = (seed: string) =>
  `https://api.dicebear.com/9.x/thumbs/svg?seed=${encodeURIComponent(seed)}&backgroundColor=1b2330,243044,17202d`;
const cover = (seed: string) =>
  `https://picsum.photos/seed/${encodeURIComponent(seed)}/1200/420`;

function seedDb(): DB {
  const day = (daysAgo: number) => new Date(Date.now() - daysAgo * 86400000).toISOString();

  // System bot account only. No artificial posts/users/demo conversations.
  const users: User[] = [
    {
      id: 'u_sydia',
      name: 'Sydia',
      handle: 'Sydia',
      email: 'sydia@vibe.local',
      bio: 'Tu asistente experimental dentro de VIBE. Cuenta automatizada de prueba.',
      avatar: avatar('SydiaBot'),
      cover: cover('sydia-cover'),
      location: 'Dentro de VIBE',
      joinedAt: day(30),
      kind: 'bot',
      botBadge: 'Bot oficial de prueba',
      verified: true,
      isPrivate: false,
    },
  ];

  const settings: UserSettings[] = users.map((u) => ({
    userId: u.id,
    appearance: { theme: 'dark', accent: '#3B6FF0', fontSize: 'md' },
    notifications: { likes: true, comments: true, follows: true, reposts: true, mentions: true, messages: true },
    privacy: { privateProfile: !!u.isPrivate, allowMessagesFrom: 'everyone', showActivity: true },
    content: { sensitiveFilter: true, mutedWords: [] },
  }));

  return {
    users,
    posts: [],
    comments: [],
    likes: [],
    bookmarks: [],
    reposts: [],
    follows: [],
    conversations: [],
    messages: [],
    notifications: [],
    settings,
    sessions: [],
  };
}

export function getDb(): DB {
  const existing = loadJSON<DB | null>(STORAGE_KEY, null);
  if (existing && existing.users?.length) return existing;
  const seeded = seedDb();
  saveJSON(STORAGE_KEY, seeded);
  return seeded;
}

export function setDb(db: DB): void {
  saveJSON(STORAGE_KEY, db);
}

export function updateDb(mutator: (db: DB) => void): DB {
  const db = getDb();
  mutator(db);
  setDb(db);
  return db;
}

export function resetDb(): DB {
  const seeded = seedDb();
  setDb(seeded);
  return seeded;
}
