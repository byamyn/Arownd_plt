import { getSupabaseClient } from "@/lib/supabase";

export type SocialPostVisibility = "public" | "private";

export type SocialPostMedia = {
  id: string;
  storage_path: string;
  media_kind: "image" | "video";
  mime_type: string;
  alt_text: string | null;
  position: number;
};

export type SocialPostReference = {
  id: string;
  reference_kind: "store" | "product" | "offer" | "brand";
  reference_id: string;
};

export type SocialFeedPost = {
  id: string;
  author_user_id: string;
  store_id: string | null;
  body: string | null;
  visibility: SocialPostVisibility;
  created_at: string;
  social_post_media: SocialPostMedia[];
  social_post_references: SocialPostReference[];
};

export type CreateSocialPostInput = {
  body: string;
  visibility?: SocialPostVisibility;
  storeId?: string | null;
};

export type SocialPostComment = {
  id: string;
  post_id: string;
  author_user_id: string;
  body: string;
  created_at: string;
};

const FEED_PAGE_SIZE = 20;
const MAX_POST_LENGTH = 5000;
const MAX_COMMENT_LENGTH = 2000;

async function requireCurrentUserId(): Promise<string> {
  const { data, error } = await getSupabaseClient().auth.getUser();
  if (error || !data.user) throw new Error("AUTHENTICATION_REQUIRED");
  return data.user.id;
}

function throwIfError(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

export async function fetchSocialFeed(input?: {
  offset?: number;
  limit?: number;
  signal?: AbortSignal;
}): Promise<SocialFeedPost[]> {
  const offset = Math.max(0, Math.floor(input?.offset ?? 0));
  const limit = Math.min(50, Math.max(1, Math.floor(input?.limit ?? FEED_PAGE_SIZE)));

  const { data, error } = await getSupabaseClient()
    .from("social_posts")
    .select(
      "id, author_user_id, store_id, body, visibility, created_at, social_post_media(id, storage_path, media_kind, mime_type, alt_text, position), social_post_references(id, reference_kind, reference_id)"
    )
    .eq("visibility", "public")
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(offset, offset + limit - 1)
    .abortSignal(input?.signal ?? new AbortController().signal);

  throwIfError(error);
  return (data ?? []) as unknown as SocialFeedPost[];
}

export async function createSocialPost(
  input: CreateSocialPostInput
): Promise<string> {
  const userId = await requireCurrentUserId();
  const body = input.body.trim();

  if (!body || body.length > MAX_POST_LENGTH) {
    throw new Error("INVALID_POST_CONTENT");
  }

  const { data, error } = await getSupabaseClient()
    .from("social_posts")
    .insert({
      author_user_id: userId,
      store_id: input.storeId ?? null,
      body,
      visibility: input.visibility ?? "public"
    })
    .select("id")
    .single();

  throwIfError(error);
  if (!data?.id) throw new Error("SOCIAL_POST_CREATE_FAILED");
  return data.id as string;
}

export async function fetchPostComments(
  postId: string,
  signal?: AbortSignal
): Promise<SocialPostComment[]> {
  const { data, error } = await getSupabaseClient()
    .from("social_post_comments")
    .select("id, post_id, author_user_id, body, created_at")
    .eq("post_id", postId)
    .order("created_at", { ascending: true })
    .limit(100)
    .abortSignal(signal ?? new AbortController().signal);

  throwIfError(error);
  return (data ?? []) as SocialPostComment[];
}

export async function addPostComment(
  postId: string,
  bodyInput: string
): Promise<SocialPostComment> {
  const userId = await requireCurrentUserId();
  const body = bodyInput.trim();

  if (!postId.trim() || !body || body.length > MAX_COMMENT_LENGTH) {
    throw new Error("INVALID_COMMENT");
  }

  const { data, error } = await getSupabaseClient()
    .from("social_post_comments")
    .insert({ post_id: postId, author_user_id: userId, body })
    .select("id, post_id, author_user_id, body, created_at")
    .single();

  throwIfError(error);
  if (!data) throw new Error("SOCIAL_COMMENT_CREATE_FAILED");
  return data as SocialPostComment;
}

export async function removePostComment(commentId: string): Promise<void> {
  const userId = await requireCurrentUserId();
  if (!commentId.trim()) throw new Error("INVALID_COMMENT_ID");

  const { error } = await getSupabaseClient()
    .from("social_post_comments")
    .delete()
    .eq("id", commentId)
    .eq("author_user_id", userId);

  throwIfError(error);
}

export async function fetchPostLikeCount(postId: string): Promise<number> {
  const { count, error } = await getSupabaseClient()
    .from("social_post_likes")
    .select("post_id", { count: "exact", head: true })
    .eq("post_id", postId);

  throwIfError(error);
  return count ?? 0;
}

export async function fetchPostCommentCount(postId: string): Promise<number> {
  const { count, error } = await getSupabaseClient()
    .from("social_post_comments")
    .select("id", { count: "exact", head: true })
    .eq("post_id", postId);

  throwIfError(error);
  return count ?? 0;
}

export async function hasLikedPost(postId: string): Promise<boolean> {
  const userId = await requireCurrentUserId();
  const { data, error } = await getSupabaseClient()
    .from("social_post_likes")
    .select("post_id")
    .eq("post_id", postId)
    .eq("user_id", userId)
    .maybeSingle();

  throwIfError(error);
  return Boolean(data);
}

export async function setPostLike(
  postId: string,
  liked: boolean
): Promise<void> {
  const userId = await requireCurrentUserId();
  if (!postId.trim()) throw new Error("INVALID_POST_ID");

  if (liked) {
    const { error } = await getSupabaseClient()
      .from("social_post_likes")
      .upsert({ post_id: postId, user_id: userId }, {
        onConflict: "post_id,user_id",
        ignoreDuplicates: true
      });
    throwIfError(error);
    return;
  }

  const { error } = await getSupabaseClient()
    .from("social_post_likes")
    .delete()
    .eq("post_id", postId)
    .eq("user_id", userId);

  throwIfError(error);
}
