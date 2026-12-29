import type { Post, Comment, Media } from '@/types';
import { getDb, updateDb } from '@/lib/db';
import { emitRefresh } from '@/hooks/useAppData';
import { nowIso, uid } from '@/lib/utils';
import { hasSupabase, requireSupabase } from '@/lib/supabase';
import { uploadMedia } from '@/lib/storage';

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
    isSensitive: !!r.is_sensitive,
  };
}
function rowToComment(r: any): Comment {
  return { id: r.id, postId: r.post_id, authorId: r.author_id, content: r.content || '', createdAt: r.created_at, replyToCommentId: r.reply_to_comment_id ?? null };
}

export async function listPosts(): Promise<Post[]> {
  if (!hasSupabase()) return getDb().posts.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const sb = requireSupabase();
  const { data, error } = await sb.from('posts').select('id,author_id,content,created_at,edited_at,media,reply_to_post_id,quote_of_post_id,repost_of_post_id,visibility,is_sensitive').order('created_at', { ascending: false }).limit(200);
  if (error) throw error;
  return (data || []).map(rowToPost);
}

export async function getPost(id: string): Promise<Post | null> {
  if (!hasSupabase()) return getDb().posts.find((p) => p.id === id) ?? null;
  const sb = requireSupabase();
  const { data, error } = await sb.from('posts').select('id,author_id,content,created_at,edited_at,media,reply_to_post_id,quote_of_post_id,repost_of_post_id,visibility,is_sensitive').eq('id', id).maybeSingle();
  if (error) throw error;
  return data ? rowToPost(data) : null;
}

export async function getComments(postId: string): Promise<Comment[]> {
  if (!hasSupabase()) return getDb().comments.filter((c) => c.postId === postId).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const sb = requireSupabase();
  const { data, error } = await sb.from('comments').select('id,post_id,author_id,content,created_at,reply_to_comment_id').eq('post_id', postId).order('created_at', { ascending: true });
  if (error) throw error;
  return (data || []).map(rowToComment);
}

export type PostStats = { likes: number; comments: number; reposts: number; bookmarks: number; liked: boolean; reposted: boolean; bookmarked: boolean };
const emptyStats = (): PostStats => ({ likes: 0, comments: 0, reposts: 0, bookmarks: 0, liked: false, reposted: false, bookmarked: false });

export async function getPostStats(postId: string, currentUserId?: string): Promise<PostStats> {
  const map = await getPostStatsForPosts([postId], currentUserId);
  return map[postId] || emptyStats();
}

export async function getPostStatsForPosts(postIds: string[], currentUserId?: string): Promise<Record<string, PostStats>> {
  const out: Record<string, PostStats> = {};
  for (const id of postIds) out[id] = emptyStats();
  if (postIds.length === 0) return out;
  if (!hasSupabase()) {
    const db = getDb();
    for (const postId of postIds) {
      const likes = db.likes.filter((l) => l.postId === postId);
      const comments = db.comments.filter((c) => c.postId === postId);
      const reposts = db.reposts.filter((r) => r.postId === postId);
      const bookmarks = db.bookmarks.filter((b) => b.postId === postId);
      out[postId] = {
        likes: likes.length, comments: comments.length, reposts: reposts.length, bookmarks: bookmarks.length,
        liked: !!currentUserId && likes.some((l) => l.userId === currentUserId),
        reposted: !!currentUserId && reposts.some((r) => r.userId === currentUserId),
        bookmarked: !!currentUserId && bookmarks.some((b) => b.userId === currentUserId),
      };
    }
    return out;
  }
  const sb = requireSupabase();
  const { data, error } = await sb.rpc('get_post_stats', { post_ids: postIds });
  if (error) {
    const m = (error.message || '').toLowerCase();
    const missing = error.code === 'PGRST202' || (m.includes('function') && m.includes('get_post_stats') && m.includes('does not exist'));
    if (!missing) throw error;
    // Fallback for projects that haven't applied security_fixes.sql yet.
    const [likesRes, commentsRes, repostsRes, bookmarksRes, myLikes, myReposts, myBookmarks] = await Promise.all([
      sb.from('likes').select('post_id').in('post_id', postIds),
      sb.from('comments').select('post_id').in('post_id', postIds),
      sb.from('reposts').select('post_id').in('post_id', postIds),
      currentUserId ? sb.from('bookmarks').select('post_id').eq('user_id', currentUserId).in('post_id', postIds) : Promise.resolve({ data: [], error: null } as any),
      currentUserId ? sb.from('likes').select('post_id').eq('user_id', currentUserId).in('post_id', postIds) : Promise.resolve({ data: [], error: null } as any),
      currentUserId ? sb.from('reposts').select('post_id').eq('user_id', currentUserId).in('post_id', postIds) : Promise.resolve({ data: [], error: null } as any),
      currentUserId ? sb.from('bookmarks').select('post_id').eq('user_id', currentUserId).in('post_id', postIds) : Promise.resolve({ data: [], error: null } as any),
    ]);
    for (const r of [likesRes, commentsRes, repostsRes, bookmarksRes, myLikes, myReposts, myBookmarks]) { if ((r as any).error) throw (r as any).error; }
    const count = (rows: any[], key = 'post_id') => { const m = new Map<string, number>(); for (const row of rows || []) m.set(row[key], (m.get(row[key]) || 0) + 1); return m; };
    const likes = count((likesRes.data || []) as any[]); const comments = count((commentsRes.data || []) as any[]); const reposts = count((repostsRes.data || []) as any[]);
    const bookmarks = count((bookmarksRes.data || []) as any[]);
    const likedSet = new Set(((myLikes.data || []) as any[]).map((r: any) => r.post_id));
    const repostedSet = new Set(((myReposts.data || []) as any[]).map((r: any) => r.post_id));
    const bookmarkedSet = new Set(((myBookmarks.data || []) as any[]).map((r: any) => r.post_id));
    for (const id of postIds) out[id] = { likes: likes.get(id) || 0, comments: comments.get(id) || 0, reposts: reposts.get(id) || 0, bookmarks: bookmarks.get(id) || 0, liked: likedSet.has(id), reposted: repostedSet.has(id), bookmarked: bookmarkedSet.has(id) };
    return out;
  }
  for (const row of (data || []) as any[]) {
    out[row.post_id] = {
      likes: row.likes_count || 0,
      comments: row.comments_count || 0,
      reposts: row.reposts_count || 0,
      bookmarks: row.bookmarks_count || 0,
      liked: !!row.liked,
      reposted: !!row.reposted,
      bookmarked: !!row.bookmarked,
    };
  }
  return out;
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

export async function createPost(authorId: string, content: string, media: Media[] = [], extra?: Partial<Pick<Post, 'replyToPostId' | 'quoteOfPostId' | 'repostOfPostId' | 'visibility' | 'isSensitive'>>) {
  const clean = content.trim();
  if (!clean && media.length === 0) throw new Error('La publicación está vacía.');
  if (!hasSupabase()) {
    const post: Post = { id: uid('p'), authorId, content: clean, createdAt: nowIso(), media, visibility: extra?.visibility || 'public', replyToPostId: extra?.replyToPostId ?? null, quoteOfPostId: extra?.quoteOfPostId ?? null, repostOfPostId: extra?.repostOfPostId ?? null, isSensitive: !!extra?.isSensitive };
    updateDb((d) => { d.posts.unshift(post); });
    emitRefresh();
    return post;
  }
  const sb = requireSupabase();
  const payload = { author_id: authorId, content: clean, media, reply_to_post_id: extra?.replyToPostId ?? null, quote_of_post_id: extra?.quoteOfPostId ?? null, repost_of_post_id: extra?.repostOfPostId ?? null, visibility: extra?.visibility || 'public', is_sensitive: !!extra?.isSensitive };
  const { data, error } = await sb.from('posts').insert(payload).select('id,author_id,content,created_at,edited_at,media,reply_to_post_id,quote_of_post_id,repost_of_post_id,visibility,is_sensitive').single();
  if (error) throw error;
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
  const { data: posts, error: pErr } = await sb.from('posts').select('id,author_id,content,created_at,edited_at,media,reply_to_post_id,quote_of_post_id,repost_of_post_id,visibility,is_sensitive').in('id', ids);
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
  const { data, error } = await sb.from('comments').insert({ post_id: postId, author_id: authorId, content: clean, reply_to_comment_id: replyToCommentId }).select('id,post_id,author_id,content,created_at,reply_to_comment_id').single();
  if (error) throw error;
  emitRefresh();
  return rowToComment(data);
}

