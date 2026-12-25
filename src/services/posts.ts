import type { Post, Comment, Media } from '@/types';
import { getDb, updateDb } from '@/lib/db';
import { nowIso, parseMentions, uid } from '@/lib/utils';
import { createNotification } from './notifications';
import { generateSydiaReply } from '@/modules/bots/sydia';

export function listPosts(): Post[] {
  return getDb().posts.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function getPost(id: string): Post | undefined {
  return getDb().posts.find((p) => p.id === id);
}

export function getComments(postId: string): Comment[] {
  return getDb().comments.filter((c) => c.postId === postId).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export function createPost(authorId: string, content: string, media: Media[] = [], extra?: Partial<Post>): Post {
  const post: Post = {
    id: uid('p'),
    authorId,
    content: content.trim(),
    createdAt: nowIso(),
    media,
    visibility: 'public',
    ...extra,
  };
  updateDb((d) => {
    d.posts.unshift(post);
  });
  // mentions
  const mentions = parseMentions(content);
  if (mentions.length) {
    const db = getDb();
    for (const handle of mentions) {
      const target = db.users.find((u) => u.handle.toLowerCase() === handle.toLowerCase());
      if (target && target.id !== authorId) {
        createNotification({ userId: target.id, actorId: authorId, type: 'mention', postId: post.id, message: 'te mencionó en una publicación' });
        // Sydia auto-reply in posts
        if (target.id === 'u_sydia') {
          handleSydiaMention(authorId, post);
        }
      }
    }
  }
  return post;
}

export function editPost(postId: string, userId: string, content: string): { ok: true } | { ok: false; error: string } {
  const db = getDb();
  const post = db.posts.find((p) => p.id === postId);
  if (!post) return { ok: false, error: 'Publicación no encontrada.' };
  if (post.authorId !== userId) return { ok: false, error: 'No puedes editar esta publicación.' };
  updateDb((d) => {
    const p = d.posts.find((x) => x.id === postId);
    if (p) { p.content = content.trim(); p.editedAt = nowIso(); }
  });
  return { ok: true };
}

export function deletePost(postId: string, userId: string): { ok: true } | { ok: false; error: string } {
  const db = getDb();
  const post = db.posts.find((p) => p.id === postId);
  if (!post) return { ok: false, error: 'Publicación no encontrada.' };
  if (post.authorId !== userId) return { ok: false, error: 'No puedes eliminar esta publicación.' };
  updateDb((d) => {
    d.posts = d.posts.filter((p) => p.id !== postId && p.quoteOfPostId !== postId && p.repostOfPostId !== postId);
    d.comments = d.comments.filter((c) => c.postId !== postId);
    d.likes = d.likes.filter((l) => l.postId !== postId);
    d.bookmarks = d.bookmarks.filter((b) => b.postId !== postId);
    d.reposts = d.reposts.filter((r) => r.postId !== postId);
    d.notifications = d.notifications.filter((n) => n.postId !== postId);
  });
  return { ok: true };
}

export function toggleLike(userId: string, postId: string) {
  const db = getDb();
  const exists = db.likes.find((l) => l.userId === userId && l.postId === postId);
  if (exists) {
    updateDb((d) => { d.likes = d.likes.filter((l) => !(l.userId === userId && l.postId === postId)); });
    return { liked: false };
  }
  updateDb((d) => { d.likes.push({ userId, postId, createdAt: nowIso() }); });
  const post = db.posts.find((p) => p.id === postId);
  if (post && post.authorId !== userId) createNotification({ userId: post.authorId, actorId: userId, type: 'like', postId, message: 'le dio me gusta a tu publicación' });
  return { liked: true };
}

export function toggleBookmark(userId: string, postId: string) {
  const db = getDb();
  const exists = db.bookmarks.find((b) => b.userId === userId && b.postId === postId);
  if (exists) {
    updateDb((d) => { d.bookmarks = d.bookmarks.filter((b) => !(b.userId === userId && b.postId === postId)); });
    return { bookmarked: false };
  }
  updateDb((d) => { d.bookmarks.push({ userId, postId, createdAt: nowIso() }); });
  return { bookmarked: true };
}

export function toggleRepost(userId: string, postId: string) {
  const db = getDb();
  const exists = db.reposts.find((r) => r.userId === userId && r.postId === postId);
  if (exists) {
    updateDb((d) => { d.reposts = d.reposts.filter((r) => !(r.userId === userId && r.postId === postId)); });
    return { reposted: false };
  }
  updateDb((d) => { d.reposts.push({ userId, postId, createdAt: nowIso() }); });
  const post = db.posts.find((p) => p.id === postId);
  if (post && post.authorId !== userId) createNotification({ userId: post.authorId, actorId: userId, type: 'repost', postId, message: 'reposteó tu publicación' });
  return { reposted: true };
}

export function addComment(postId: string, authorId: string, content: string, replyToCommentId?: string | null): Comment {
  const comment: Comment = { id: uid('c'), postId, authorId, content: content.trim(), createdAt: nowIso(), replyToCommentId: replyToCommentId ?? null };
  updateDb((d) => { d.comments.push(comment); });
  const post = getDb().posts.find((p) => p.id === postId);
  if (post && post.authorId !== authorId) createNotification({ userId: post.authorId, actorId: authorId, type: 'comment', postId, commentId: comment.id, message: 'comentó tu publicación' });
  // mention handling in comments
  for (const handle of parseMentions(content)) {
    const target = getDb().users.find((u) => u.handle.toLowerCase() === handle.toLowerCase());
    if (target && target.id !== authorId) {
      createNotification({ userId: target.id, actorId: authorId, type: 'mention', postId, commentId: comment.id, message: 'te mencionó en un comentario' });
      if (target.id === 'u_sydia') {
        // reply as comment from Sydia
        const author = getDb().users.find((u) => u.id === authorId);
        const reply = generateSydiaReply(content, author?.name ?? 'alguien');
        updateDb((d) => { d.comments.push({ id: uid('c'), postId, authorId: 'u_sydia', content: reply, createdAt: nowIso(), replyToCommentId: comment.id }); });
      }
    }
  }
  return comment;
}

function handleSydiaMention(authorId: string, post: Post) {
  const author = getDb().users.find((u) => u.id === authorId);
  // create a reply post from Sydia
  const reply = generateSydiaReply(post.content, author?.name ?? 'alguien');
  // slight delay simulated by just creating it; UI can show typing separately for DMs
  updateDb((d) => {
    const replyPost: Post = {
      id: uid('p'),
      authorId: 'u_sydia',
      content: reply,
      createdAt: new Date(Date.now() + 1500).toISOString(),
      replyToPostId: post.id,
      visibility: 'public',
    };
    d.posts.unshift(replyPost);
  });
  createNotification({ userId: authorId, actorId: 'u_sydia', type: 'comment', postId: post.id, message: 'respondió a tu mención' });
}

export function getPostStats(postId: string, viewerId?: string | null) {
  const db = getDb();
  const likes = db.likes.filter((l) => l.postId === postId).length;
  const comments = db.comments.filter((c) => c.postId === postId).length;
  const reposts = db.reposts.filter((r) => r.postId === postId).length;
  const liked = !!viewerId && db.likes.some((l) => l.postId === postId && l.userId === viewerId);
  const bookmarked = !!viewerId && db.bookmarks.some((b) => b.postId === postId && b.userId === viewerId);
  const reposted = !!viewerId && db.reposts.some((r) => r.postId === postId && r.userId === viewerId);
  return { likes, comments, reposts, liked, bookmarked, reposted };
}
