import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { Button, Icon, IconButton, Text as UiText, TextField } from "@/components/ui";
import { EmptyState, ErrorState, PageSkeleton } from "@/components/customer-ui";
import { createOfferComment, deleteOfferComment, fetchOfferComments, fetchOfferLikeState, toggleOfferLike } from "@/lib/offer-social";
import { getSupabaseClient } from "@/lib/supabase";
import { useLanguage } from "@/lib/i18n";
import { useAppTheme } from "@/lib/theme";

export const offerLikeQueryKey = (offerId: string, userId: string | null) => ["offer-likes", offerId, userId] as const;
export const offerCommentsQueryKey = (offerId: string) => ["offer-comments", offerId] as const;

export function OfferLikeButton({ offerId, compact = false }: { offerId: string; compact?: boolean }) {
  const theme = useAppTheme();
  const { language } = useLanguage();
  const queryClient = useQueryClient();
  const auth = useQuery({ queryKey: ["offer-social-auth"], queryFn: async () => { const { data, error } = await getSupabaseClient().auth.getUser(); if (error) throw error; return data.user; }, retry: false });
  const state = useQuery({
    queryKey: offerLikeQueryKey(offerId, auth.data?.id ?? null),
    queryFn: ({ signal }) => fetchOfferLikeState(offerId, signal),
    enabled: Boolean(offerId) && auth.isSuccess && Boolean(auth.data)
  });
  const mutation = useMutation({
    mutationFn: () => toggleOfferLike(offerId),
    onSuccess: (next) => queryClient.setQueryData(offerLikeQueryKey(offerId, auth.data?.id ?? null), next)
  });
  const liked = state.data?.is_liked ?? false;
  const label = language === "ar" ? (liked ? "إلغاء الإعجاب" : "إعجاب") : (liked ? "Unlike" : "Like");

  return (
    <View style={styles.likeAction}>
      <IconButton
        accessibilityLabel={label}
        disabled={auth.isPending || (Boolean(auth.data) && (state.isPending || state.isError)) || mutation.isPending}
        onPress={() => auth.data ? mutation.mutate() : router.push("/login")}
        size={compact ? 38 : 42}
        variant="surface"
        icon={<Icon name="heart" size={19} color={liked ? theme.colors.accent : theme.colors.foreground} fill={liked ? theme.colors.accent : "none"} />}
      />
      <UiText tone="muted" style={styles.count}>{auth.data ? (state.data?.like_count ?? 0) : ""}</UiText>
    </View>
  );
}

export function OfferCommentsPanel({ offerId }: { offerId: string }) {
  const theme = useAppTheme();
  const { language } = useLanguage();
  const queryClient = useQueryClient();
  const [body, setBody] = useState("");
  const auth = useQuery({ queryKey: ["offer-social-auth"], queryFn: async () => { const { data, error } = await getSupabaseClient().auth.getUser(); if (error) throw error; return data.user; }, retry: false });
  const comments = useQuery({
    queryKey: offerCommentsQueryKey(offerId),
    queryFn: ({ signal }) => fetchOfferComments(offerId, signal),
    enabled: Boolean(offerId) && auth.isSuccess && Boolean(auth.data)
  });
  const submit = useMutation({
    mutationFn: () => createOfferComment(offerId, body),
    onSuccess: async (created) => {
      setBody("");
      queryClient.setQueryData(
        offerCommentsQueryKey(offerId),
        (current: Awaited<ReturnType<typeof fetchOfferComments>> | undefined) => [created, ...(current ?? [])]
      );
      await queryClient.invalidateQueries({ queryKey: offerCommentsQueryKey(offerId) });
    }
  });
  const remove = useMutation({
    mutationFn: (commentId: string) => deleteOfferComment(commentId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: offerCommentsQueryKey(offerId) })
  });
  const title = language === "ar" ? "التعليقات" : "Comments";
  const placeholder = language === "ar" ? "اكتب تعليقك..." : "Write a comment...";
  const loginLabel = language === "ar" ? "سجّل الدخول لعرض التعليقات وإضافتها" : "Sign in to view and add comments";
  const sendLabel = language === "ar" ? "إرسال" : "Post";

  return (
    <View style={[styles.commentsPanel, { borderTopColor: theme.colors.divider }]}>
      <UiText weight="700" style={{ color: theme.colors.foreground }}>{title}{auth.data ? ` (${comments.data?.length ?? 0})` : ""}</UiText>
      {auth.isPending ? <PageSkeleton variant="list" rows={1} /> : auth.data ? <View style={styles.commentComposer}>
        <TextField
          value={body}
          onChangeText={setBody}
          multiline
          maxLength={2000}
          placeholder={placeholder}
          textAlign="auto"
          style={[styles.commentInput, { color: theme.colors.foreground, borderColor: theme.colors.border }]}
        />
        <Button
          label={submit.isPending ? (language === "ar" ? "جارٍ الإرسال…" : "Posting…") : sendLabel}
          size="sm"
          disabled={!body.trim() || submit.isPending}
          loading={submit.isPending}
          onPress={() => submit.mutate()}
        />
      </View> : <Button label={loginLabel} variant="outline" onPress={() => router.push("/login")} />}
      {submit.isError ? (
        <UiText tone="danger" style={styles.errorText}>
          {language === "ar" ? "تعذّر إرسال التعليق. تأكد من تسجيل الدخول وحاول مجددًا." : "Could not post comment. Sign in and try again."}
        </UiText>
      ) : null}
      {auth.data && comments.isPending ? <PageSkeleton variant="list" rows={2} /> : null}
      {auth.data && comments.isError ? (
        <ErrorState
          title={language === "ar" ? "تعذّر تحميل التعليقات" : "Could not load comments"}
          retryLabel={language === "ar" ? "إعادة المحاولة" : "Retry"}
          onRetry={() => void comments.refetch()}
        />
      ) : null}
      {auth.data && !comments.isPending && !comments.isError && !comments.data?.length ? (
        <EmptyState title={language === "ar" ? "لا توجد تعليقات بعد" : "No comments yet"} hint={language === "ar" ? "ابدأ النقاش حول هذا العرض." : "Start the conversation about this offer."} />
      ) : null}
      {comments.data?.map((comment) => (
        <View key={comment.id} style={[styles.comment, { borderBottomColor: theme.colors.divider }]}>
          <View style={[styles.commentAvatar, { backgroundColor: theme.colors.surfaceMuted }]}>
            <Icon name="user" size={16} color={theme.colors.muted} />
          </View>
          <View style={styles.commentContent}>
            <UiText weight="600" style={{ color: theme.colors.foreground }}>
              {language === "ar" ? "عضو في Arownd" : "Arownd member"}
            </UiText>
            <UiText style={{ color: theme.colors.foreground }}>{comment.body}</UiText>
            <UiText tone="muted" style={styles.commentDate}>
              {new Intl.DateTimeFormat(language === "ar" ? "ar-DZ" : "en", { dateStyle: "medium" }).format(new Date(comment.created_at))}
            </UiText>
            {comment.is_mine ? (
              <Button
                label={language === "ar" ? "حذف التعليق" : "Delete comment"}
                size="sm"
                variant="outline"
                disabled={remove.isPending}
                onPress={() => remove.mutate(comment.id)}
              />
            ) : null}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  likeAction: { flexDirection: "row", alignItems: "center", gap: 5 },
  count: { fontSize: 12, minWidth: 12, textAlign: "center" },
  commentsPanel: { borderTopWidth: 1, paddingTop: 14, gap: 12 },
  commentComposer: { gap: 8 },
  commentInput: { minHeight: 76, borderWidth: 1, borderRadius: 12, padding: 10, textAlignVertical: "top" },
  errorText: { fontSize: 12 },
  comment: { flexDirection: "row", gap: 10, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  commentAvatar: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  commentContent: { flex: 1, gap: 4 },
  commentDate: { fontSize: 11 }
});
