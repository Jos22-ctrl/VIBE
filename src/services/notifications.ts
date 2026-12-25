import type { Notification, NotificationType } from '@/types';
import { getDb, updateDb } from '@/lib/db';
import { nowIso, uid } from '@/lib/utils';

export function createNotification(input: {
  userId: string;
  actorId?: string;
  type: NotificationType;
  postId?: string;
  commentId?: string;
  conversationId?: string;
  message: string;
}) {
  const n: Notification = {
    id: uid('n'),
    userId: input.userId,
    actorId: input.actorId,
    type: input.type,
    postId: input.postId,
    commentId: input.commentId,
    conversationId: input.conversationId,
    message: input.message,
    createdAt: nowIso(),
    read: false,
  };
  updateDb((d) => { d.notifications.unshift(n); });
  return n;
}

export function listNotifications(userId: string): Notification[] {
  return getDb().notifications
    .filter((n) => n.userId === userId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function markNotificationRead(userId: string, id: string) {
  updateDb((d) => {
    const n = d.notifications.find((x) => x.id === id && x.userId === userId);
    if (n) n.read = true;
  });
}

export function markAllNotificationsRead(userId: string) {
  updateDb((d) => { d.notifications.forEach((n) => { if (n.userId === userId) n.read = true; }); });
}

export function unreadNotificationsCount(userId: string): number {
  return getDb().notifications.filter((n) => n.userId === userId && !n.read).length;
}
