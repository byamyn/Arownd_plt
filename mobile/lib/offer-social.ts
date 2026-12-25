import { z } from "zod";
import { getSupabaseClient } from "@/lib/supabase";

const LikeStateSchema = z.object({
  is_liked: z.boolean(),
  like_count: z.coerce.number().int().nonnegative()
});

const CommentSchema = z.object({
  id: z.string().uuid(),
  offer_id: z.string().uuid(),
  user_id: z.string().uuid(),
  body: z.string(),
  created_at: z.string()
});

export type OfferComment = z.infer<typeof CommentSchema>;
export type OfferLikeState = z.infer<typeof LikeStateSchema>;

export async function fetchOfferLikeState(offerId: string, signal?: AbortSignal): Promise<OfferLikeState> {
  const client = getSupabaseClient();
  const { data: auth, error: authError } = await client.auth.getUser();
  if (authError) throw authError;

  let countRequest = client.from("offer_likes").select("user_id", { count: "exact", head: true }).eq("offer_id", offerId);
  if (signal) countRequest = countRequest.abortSignal(signal);
  const { count, error: countError } = await countRequest;
  if (countError) throw countError;

  if (!auth.user) return { is_liked: false, like_count: count ?? 0 };

  let mineRequest = client.from("offer_likes").select("user_id").eq("offer_id", offerId).eq("user_id", auth.user.id).maybeSingle();
  if (signal) mineRequest = mineRequest.abortSignal(signal);
  const { data, error } = await mineRequest;
  if (error) throw error;
  return { is_liked: Boolean(data), like_count: count ?? 0 };
}

export async function toggleOfferLike(offerId: string): Promise<OfferLikeState> {
  const { data: auth, error: authError } = await getSupabaseClient().auth.getUser();
  if (authError) throw authError;
  if (!auth.user) throw new Error("not_authenticated");
  const { data, error } = await getSupabaseClient().rpc("toggle_offer_like", { _offer_id: offerId });
  if (error) throw error;
  const rows = Array.isArray(data) ? data : [data];
  return LikeStateSchema.parse(rows[0]);
}

export async function fetchOfferComments(offerId: string, signal?: AbortSignal): Promise<OfferComment[]> {
  let request = getSupabaseClient()
    .from("offer_comments")
    .select("id, offer_id, user_id, body, created_at")
    .eq("offer_id", offerId)
    .eq("status", "published")
    .order("created_at", { ascending: false })
    .limit(100);
  if (signal) request = request.abortSignal(signal);
  const { data, error } = await request;
  if (error) throw error;
  return CommentSchema.array().parse(data as unknown);
}

export async function createOfferComment(offerId: string, body: string): Promise<OfferComment> {
  const normalized = body.trim();
  if (normalized.length < 1 || normalized.length > 2000) throw new Error("invalid_comment");
  const client = getSupabaseClient();
  const { data: auth, error: authError } = await client.auth.getUser();
  if (authError) throw authError;
  if (!auth.user) throw new Error("not_authenticated");
  const { data, error } = await client.from("offer_comments")
    .insert({ offer_id: offerId, user_id: auth.user.id, body: normalized })
    .select("id, offer_id, user_id, body, created_at")
    .single();
  if (error) throw error;
  return CommentSchema.parse(data as unknown);
}
