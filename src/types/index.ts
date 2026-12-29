export type ID = string;

export type UserKind = 'person' | 'bot';

export interface User {
  id: ID;
  name: string;
  handle: string;
  email?: string;
  password?: string; // demo-only local auth
  bio: string;
  avatar: string;
  cover: string;
  location?: string;
  website?: string;
  joinedAt: string;
  kind: UserKind;
  botBadge?: string;
  verified?: boolean;
  isPrivate?: boolean;
  isAdult?: boolean;
  underReview?: boolean;
  pinnedPostId?: ID | null;
}

export interface Post {
  id: ID;
  authorId: ID;
  content: string;
  createdAt: string;
  editedAt?: string;
  media?: Media[];
  replyToPostId?: ID | null;
  quoteOfPostId?: ID | null;
  repostOfPostId?: ID | null;
  visibility: 'public' | 'followers';
  isSensitive?: boolean;
}

export interface Media {
  id: ID;
  type: 'image' | 'video';
  url: string;
  alt?: string;
}

export interface Comment {
  id: ID;
  postId: ID;
  authorId: ID;
  content: string;
  createdAt: string;
  replyToCommentId?: ID | null;
}

export interface Like {
  userId: ID;
  postId: ID;
  createdAt: string;
}

export interface Bookmark {
  userId: ID;
  postId: ID;
  createdAt: string;
}

export interface Repost {
  userId: ID;
  postId: ID;
  createdAt: string;
}

export interface Follow {
  followerId: ID;
  followingId: ID;
  createdAt: string;
  status: 'active' | 'pending';
}

export interface Conversation {
  id: ID;
  participantIds: ID[];
  isBot?: boolean;
  updatedAt: string;
  createdAt: string;
}

export interface Message {
  id: ID;
  conversationId: ID;
  senderId: ID;
  content: string;
  createdAt: string;
  imageUrl?: string;
  readBy: ID[];
}

export type NotificationType =
  | 'follow'
  | 'like'
  | 'comment'
  | 'repost'
  | 'mention'
  | 'message'
  | 'system';

export interface Notification {
  id: ID;
  userId: ID; // recipient
  actorId?: ID;
  type: NotificationType;
  postId?: ID;
  commentId?: ID;
  conversationId?: ID;
  message: string;
  createdAt: string;
  read: boolean;
}

export interface UserSettings {
  userId: ID;
  appearance: {
    theme: 'dark' | 'light';
    accent: string;
    fontSize: 'sm' | 'md' | 'lg';
  };
  notifications: {
    likes: boolean;
    comments: boolean;
    follows: boolean;
    reposts: boolean;
    mentions: boolean;
    messages: boolean;
  };
  privacy: {
    privateProfile: boolean;
    allowMessagesFrom: 'everyone' | 'following' | 'none';
    showActivity: boolean;
  };
  content: {
    sensitiveFilter: boolean;
    mutedWords: string[];
    isAdult?: boolean;
    underReview?: boolean;
  };
}

export interface Session {
  id: ID;
  userId: ID;
  device: string;
  createdAt: string;
  lastActiveAt: string;
  current: boolean;
}
