import { z } from "zod";

import { getSupabaseClient } from "@/lib/supabase";

const LikeStateSchema = z.object({
  is_liked: z.boolean(),
  like_count: z.coerce.number().int().nonnegative()
});

const CommentSchema = z.object({
  id: z.string().uuid(),
  body: z.string(),
  created_at: z.string(),
  is_mine: z.boolean()
});

export type OfferComment = z.infer<typeof CommentSchema>;
export type OfferLikeState = z.infer<typeof LikeStateSchema>;

function firstRpcRow<T>(data: T | T[] | null): T {
  const row = Array.isArray(data) ? data[0] : data;
  if (row === null || row === undefined) throw new Error("social_response_empty");
  return row as T;
}

export async function fetchOfferLikeState(offerId: string, signal?: AbortSignal): Promise<OfferLikeState> {
  let request = getSupabaseClient().rpc("get_offer_like_state", { _offer_id: offerId });
  if (signal) request = request.abortSignal(signal);
  const { data, error } = await request;
  if (error) throw error;
  return LikeStateSchema.parse(firstRpcRow(data as unknown as Record<string, unknown> | Record<string, unknown>[]));
}

export async function toggleOfferLike(offerId: string): Promise<OfferLikeState> {
  const { data, error } = await getSupabaseClient().rpc("toggle_offer_like", { _offer_id: offerId });
  if (error) throw error;
  return LikeStateSchema.parse(firstRpcRow(data as unknown as Record<string, unknown> | Record<string, unknown>[]));
}

export async function fetchOfferComments(offerId: string, signal?: AbortSignal): Promise<OfferComment[]> {
  let request = getSupabaseClient().rpc("get_offer_comments", { _offer_id: offerId });
  if (signal) request = request.abortSignal(signal);
  const { data, error } = await request;
  if (error) throw error;
  return CommentSchema.array().parse(data as unknown);
}

export async function createOfferComment(offerId: string, body: string): Promise<OfferComment> {
  const normalized = body.trim();
  if (normalized.length < 1 || normalized.length > 2000) throw new Error("invalid_comment");
  const { data, error } = await getSupabaseClient().rpc("create_offer_comment", {
    _offer_id: offerId,
    _body: normalized
  });
  if (error) throw error;
  return CommentSchema.parse(firstRpcRow(data as unknown as Record<string, unknown> | Record<string, unknown>[]));
}

export async function deleteOfferComment(commentId: string): Promise<void> {
  const { error } = await getSupabaseClient().rpc("delete_offer_comment", {
    _comment_id: commentId
  });
  if (error) throw error;
}
