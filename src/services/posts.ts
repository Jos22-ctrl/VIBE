import type { Post, Comment, Media } from '@/types';
import { getDb, updateDb } from '@/lib/db';
import { emitRefresh } from '@/hooks/useAppData';
import { nowIso, parseMentions, uid } from '@/lib/utils';
import { hasSupabase, requireSupabase } from '@/lib/supabase';
import { uploadMedia } from '@/lib/storage';

const SYDIA_ID = '00000000-0000-0000-0000-000000000001';

function rowToPost(r: any): Post {
  return {
    id: r.id,
    authorId: r.author_id,
    content: r.content || '',
    createdAt: r.created_at,
    editedAt: r.edited_at || undefined,
    media: Array.isArray(r.media) ? r.media : [],
    replyToPostId: r.reply_to_post_id ?? null,
    quoteOfPostId: r.quote_of_post_id ?? null,
    repostOfPostId: r.repost_of_post_id ?? null,
    visibility: r.visibility || 'public',
  };
}
function rowToComment(r: any): Comment {
  return {
    id: r.id,
    postId: r.post_id,
    authorId: r.author_id,
    content: r.content || '',
    createdAt: r.created_at,
    replyToCommentId: r.reply_to_comment_id ?? null,
  };
}

export async function listPosts(): Promise<Post[]> {
  if (!hasSupabase()) return getDb().posts.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const sb = requireSupabase();
  const { data, error } = await sb.from('posts').select('*').order('created_at', { ascending: false }).limit(200);
  if (error) throw error;
  return (data || []).map(rowToPost);
}

export async function getPost(id: string): Promise<Post | null> {
  if (!hasSupabase()) return getDb().posts.find((p) => p.id === id) ?? null;
  const sb = requireSupabase();
  const { data, error } = await sb.from('posts').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return data ? rowToPost(data) : null;
}

export async function getComments(postId: string): Promise<Comment[]> {
  if (!hasSupabase()) return getDb().comments.filter((c) => c.postId === postId).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const sb = requireSupabase();
  const { data, error } = await sb.from('comments').select('*').eq('post_id', postId).order('created_at', { ascending: true });
  if (error) throw error;
  return (data || []).map(rowToComment);
}

export async function getPostStats(postId: string, currentUserId?: string) {
  if (!hasSupabase()) {
    const db = getDb();
    const likes = db.likes.filter((l) => l.postId === postId);
    const comments = db.comments.filter((c) => c.postId === postId);
    const reposts = db.reposts.filter((r) => r.postId === postId);
    const bookmarks = db.bookmarks.filter((b) => b.postId === postId);
    return {
      likes: likes.length,
      comments: comments.length,
      reposts: reposts.length,
      bookmarks: bookmarks.length,
      liked: !!currentUserId && likes.some((l) => l.userId === currentUserId),
      reposted: !!currentUserId && reposts.some((r) => r.userId === currentUserId),
      bookmarked: !!currentUserId && bookmarks.some((b) => b.userId === currentUserId),
    };
  }
  const sb = requireSupabase();
  const [likesR, commentsR, repostsR, bookmarksR, myLike, myRepost, myBookmark] = await Promise.all([
    sb.from('likes').select('*', { count: 'exact', head: true }).eq('post_id', postId),
    sb.from('comments').select('*', { count: 'exact', head: true }).eq('post_id', postId),
    sb.from('reposts').select('*', { count: 'exact', head: true }).eq('post_id', postId),
    sb.from('bookmarks').select('*', { count: 'exact', head: true }).eq('post_id', postId),
    currentUserId ? sb.from('likes').select('post_id').eq('post_id', postId).eq('user_id', currentUserId).maybeSingle() : Promise.resolve({ data: null, error: null } as any),
    currentUserId ? sb.from('reposts').select('post_id').eq('post_id', postId).eq('user_id', currentUserId).maybeSingle() : Promise.resolve({ data: null, error: null } as any),
    currentUserId ? sb.from('bookmarks').select('post_id').eq('post_id', postId).eq('user_id', currentUserId).maybeSingle() : Promise.resolve({ data: null, error: null } as any),
  ]);
  for (const r of [likesR, commentsR, repostsR, bookmarksR, myLike, myRepost, myBookmark]) if (r.error) throw r.error;
  return {
    likes: likesR.count || 0,
    comments: commentsR.count || 0,
    reposts: repostsR.count || 0,
    bookmarks: bookmarksR.count || 0,
    liked: !!myLike.data,
    reposted: !!myRepost.data,
    bookmarked: !!myBookmark.data,
  };
}

export async function uploadPostMedia(files: File[], userId: string): Promise<Media[]> {
  if (!hasSupabase()) {
    const out: Media[] = [];
    for (const file of files) {
      const { fileToDataUrl } = await import('@/lib/utils');
      out.push({ id: uid('m'), type: file.type.startsWith('video/') ? 'video' : 'image', url: await fileToDataUrl(file), alt: file.name });
    }
    return out;
  }
  const out: Media[] = [];
  for (const file of files) {
    const url = await uploadMedia(file, userId, 'posts');
    out.push({ id: uid('m'), type: file.type.startsWith('video/') ? 'video' : 'image', url, alt: file.name });
  }
  return out;
}

async function notifyMentions(actorId: string, content: string, postId?: string) {
  if (!hasSupabase()) return;
  const sb = requireSupabase();
  const mentions = parseMentions(content).map((m) => m.toLowerCase());
  if (!mentions.length) return;
  const { data: users, error } = await sb.from('profiles').select('id,handle').in('handle', mentions);
  if (error) { console.error(error); return; }
  for (const u of users || []) {
    if (u.id === actorId) continue;
    const { error: nErr } = await sb.from('notifications').insert({ user_id: u.id, actor_id: actorId, type: 'mention', post_id: postId || null, message: 'te mencionó en una publicación.' });
    if (nErr) console.error(nErr);
  }
}

export async function createPost(authorId: string, content: string, media: Media[] = [], extra?: Partial<Pick<Post, 'replyToPostId' | 'quoteOfPostId' | 'repostOfPostId' | 'visibility'>>) {
  const clean = content.trim();
  if (!clean && media.length === 0) throw new Error('La publicación está vacía.');
  if (!hasSupabase()) {
    const post: Post = {
      id: uid('p'), authorId, content: clean, createdAt: nowIso(), media, visibility: extra?.visibility || 'public',
      replyToPostId: extra?.replyToPostId ?? null, quoteOfPostId: extra?.quoteOfPostId ?? null, repostOfPostId: extra?.repostOfPostId ?? null,
    };
    updateDb((d) => { d.posts.unshift(post); });
    emitRefresh();
    return post;
  }
  const sb = requireSupabase();
  const payload = {
    author_id: authorId,
    content: clean,
    media,
    reply_to_post_id: extra?.replyToPostId ?? null,
    quote_of_post_id: extra?.quoteOfPostId ?? null,
    repost_of_post_id: extra?.repostOfPostId ?? null,
    visibility: extra?.visibility || 'public',
  };
  const { data, error } = await sb.from('posts').insert(payload).select('*').single();
  if (error) throw error;
  await notifyMentions(authorId, clean, data.id);
  // Sydia auto-replies on server in phase1_additions note? not implemented as DB function here.
  // Keep client-side NO bot posting. Server-side bot automation should be added via SQL/edge function separately.
  emitRefresh();
  return rowToPost(data);
}

export async function deletePost(postId: string, userId: string) {
  if (!hasSupabase()) { updateDb((d) => { d.posts = d.posts.filter((p) => !(p.id === postId && p.authorId === userId)); }); emitRefresh(); return; }
  const sb = requireSupabase();
  const { error } = await sb.from('posts').delete().eq('id', postId).eq('author_id', userId);
  if (error) throw error;
  emitRefresh();
}

export async function editPost(postId: string, userId: string, content: string) {
  const clean = content.trim();
  if (!clean) throw new Error('La publicación no puede quedar vacía.');
  if (!hasSupabase()) { updateDb((d) => { const p = d.posts.find((x) => x.id === postId && x.authorId === userId); if (p) { p.content = clean; p.editedAt = nowIso(); } }); emitRefresh(); return; }
  const sb = requireSupabase();
  const { error } = await sb.from('posts').update({ content: clean, edited_at: nowIso() }).eq('id', postId).eq('author_id', userId);
  if (error) throw error;
  emitRefresh();
}

async function toggle(table: 'likes' | 'bookmarks' | 'reposts', userId: string, postId: string) {
  const sb = requireSupabase();
  const { data: exists, error: exErr } = await sb.from(table).select('post_id').eq('post_id', postId).eq('user_id', userId).maybeSingle();
  if (exErr) throw exErr;
  if (exists) {
    const { error } = await sb.from(table).delete().eq('post_id', postId).eq('user_id', userId);
    if (error) throw error;
    return false;
  } else {
    const { error } = await sb.from(table).insert({ post_id: postId, user_id: userId });
    if (error) throw error;
    return true;
  }
}

export async function toggleLike(userId: string, postId: string) {
  if (!hasSupabase()) {
    const db = getDb(); const exists = db.likes.find((l) => l.userId === userId && l.postId === postId);
    updateDb((d) => { if (exists) d.likes = d.likes.filter((l) => !(l.userId === userId && l.postId === postId)); else d.likes.push({ userId, postId, createdAt: nowIso() }); });
    emitRefresh(); return !exists;
  }
  const added = await toggle('likes', userId, postId);
  if (added) {
    const sb = requireSupabase();
    const { data: post } = await sb.from('posts').select('author_id').eq('id', postId).maybeSingle();
    if (post && post.author_id !== userId) {
      await sb.from('notifications').insert({ user_id: post.author_id, actor_id: userId, type: 'like', post_id: postId, message: 'le dio me gusta a tu publicación.' });
    }
  }
  emitRefresh(); return added;
}

export async function toggleBookmark(userId: string, postId: string) {
  if (!hasSupabase()) {
    const db = getDb(); const exists = db.bookmarks.find((b) => b.userId === userId && b.postId === postId);
    updateDb((d) => { if (exists) d.bookmarks = d.bookmarks.filter((b) => !(b.userId === userId && b.postId === postId)); else d.bookmarks.push({ userId, postId, createdAt: nowIso() }); });
    emitRefresh(); return !exists;
  }
  const added = await toggle('bookmarks', userId, postId); emitRefresh(); return added;
}

export async function toggleRepost(userId: string, postId: string) {
  if (!hasSupabase()) {
    const db = getDb(); const exists = db.reposts.find((r) => r.userId === userId && r.postId === postId);
    updateDb((d) => { if (exists) d.reposts = d.reposts.filter((r) => !(r.userId === userId && r.postId === postId)); else d.reposts.push({ userId, postId, createdAt: nowIso() }); });
    emitRefresh(); return !exists;
  }
  const added = await toggle('reposts', userId, postId);
  if (added) {
    const sb = requireSupabase();
    const { data: post } = await sb.from('posts').select('author_id').eq('id', postId).maybeSingle();
    if (post && post.author_id !== userId) {
      await sb.from('notifications').insert({ user_id: post.author_id, actor_id: userId, type: 'repost', post_id: postId, message: 'republicó tu publicación.' });
    }
  }
  emitRefresh(); return added;
}

export async function listBookmarkedPosts(userId: string): Promise<Post[]> {
  if (!hasSupabase()) {
    const db = getDb();
    const ids = new Set(db.bookmarks.filter((b) => b.userId === userId).map((b) => b.postId));
    return db.posts.filter((p) => ids.has(p.id)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
  const sb = requireSupabase();
  const { data: bms, error } = await sb.from('bookmarks').select('post_id,created_at').eq('user_id', userId).order('created_at', { ascending: false });
  if (error) throw error;
  const ids = (bms || []).map((b: any) => b.post_id);
  if (ids.length === 0) return [];
  const { data: posts, error: pErr } = await sb.from('posts').select('*').in('id', ids);
  if (pErr) throw pErr;
  const map = new Map((posts || []).map((p: any) => [p.id, rowToPost(p)]));
  return ids.map((id) => map.get(id)).filter(Boolean) as Post[];
}

export async function addComment(postId: string, authorId: string, content: string, replyToCommentId: string | null = null) {
  const clean = content.trim();
  if (!clean) throw new Error('El comentario está vacío.');
  if (!hasSupabase()) {
    const c: Comment = { id: uid('cmt'), postId, authorId, content: clean, createdAt: nowIso(), replyToCommentId };
    updateDb((d) => { d.comments.push(c); });
    emitRefresh(); return c;
  }
  const sb = requireSupabase();
  const { data, error } = await sb.from('comments').insert({ post_id: postId, author_id: authorId, content: clean, reply_to_comment_id: replyToCommentId }).select('*').single();
  if (error) throw error;
  const { data: post } = await sb.from('posts').select('author_id').eq('id', postId).maybeSingle();
  if (post && post.author_id !== authorId) {
    await sb.from('notifications').insert({ user_id: post.author_id, actor_id: authorId, type: 'comment', post_id: postId, comment_id: data.id, message: 'comentó tu publicación.' });
  }
  await notifyMentions(authorId, clean, postId);
  emitRefresh();
  return rowToComment(data);
}
