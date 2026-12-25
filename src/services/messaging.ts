import type { Conversation, Message, User } from '@/types';
import { getDb, updateDb } from '@/lib/db';
import { nowIso, uid } from '@/lib/utils';
import { createNotification } from './notifications';
import { generateSydiaReply } from '@/modules/bots/sydia';

export function listConversations(userId: string): Conversation[] {
  return getDb().conversations
    .filter((c) => c.participantIds.includes(userId))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function getConversation(id: string): Conversation | undefined {
  return getDb().conversations.find((c) => c.id === id);
}

export function getConversationMessages(conversationId: string): Message[] {
  return getDb().messages
    .filter((m) => m.conversationId === conversationId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export function getOtherParticipant(conversation: Conversation, userId: string): User | undefined {
  const otherId = conversation.participantIds.find((id) => id !== userId);
  if (!otherId) return undefined;
  return getDb().users.find((u) => u.id === otherId);
}

export function getOrCreateConversation(userA: string, userB: string): Conversation {
  const db = getDb();
  const existing = db.conversations.find(
    (c) => c.participantIds.length === 2 && c.participantIds.includes(userA) && c.participantIds.includes(userB)
  );
  if (existing) return existing;
  const other = db.users.find((u) => u.id === userB);
  const conv: Conversation = {
    id: uid('conv'),
    participantIds: [userA, userB],
    isBot: other?.kind === 'bot',
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };
  updateDb((d) => { d.conversations.push(conv); });
  return conv;
}

export function sendMessageInternal(conversationId: string, senderId: string, content: string, imageUrl?: string): Message {
  const msg: Message = {
    id: uid('msg'),
    conversationId,
    senderId,
    content: content.trim(),
    createdAt: nowIso(),
    imageUrl,
    readBy: [senderId],
  };
  updateDb((d) => {
    d.messages.push(msg);
    const conv = d.conversations.find((c) => c.id === conversationId);
    if (conv) conv.updatedAt = msg.createdAt;
  });
  return msg;
}

export function sendMessage(conversationId: string, senderId: string, content: string, imageUrl?: string): Message {
  const msg = sendMessageInternal(conversationId, senderId, content, imageUrl);
  const conv = getDb().conversations.find((c) => c.id === conversationId);
  if (!conv) return msg;
  const otherId = conv.participantIds.find((id) => id !== senderId);
  if (otherId) {
    const other = getDb().users.find((u) => u.id === otherId);
    if (other && other.kind !== 'bot') {
      createNotification({ userId: otherId, actorId: senderId, type: 'message', conversationId, message: 'te envió un mensaje' });
    }
    // Sydia bot reply
    if (otherId === 'u_sydia') {
      const sender = getDb().users.find((u) => u.id === senderId);
      const replyText = generateSydiaReply(content, sender?.name ?? 'amigo');
      // Simulate typing with a delayed message (stored with a small future offset so ordering is natural; UI shows typing indicator separately)
      setTimeout(() => {
        sendMessageInternal(conversationId, 'u_sydia', replyText);
        // trigger a storage event for other tabs/components by touching a known key
        window.dispatchEvent(new CustomEvent('vibe:messages-updated', { detail: { conversationId } }));
      }, 1200);
    }
  }
  return msg;
}

export function markConversationRead(conversationId: string, userId: string) {
  updateDb((d) => {
    d.messages.forEach((m) => {
      if (m.conversationId === conversationId && !m.readBy.includes(userId)) m.readBy.push(userId);
    });
  });
}

export function unreadMessagesCount(userId: string): number {
  const db = getDb();
  const convIds = db.conversations.filter((c) => c.participantIds.includes(userId)).map((c) => c.id);
  return db.messages.filter((m) => convIds.includes(m.conversationId) && m.senderId !== userId && !m.readBy.includes(userId)).length;
}
