import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  TextInput,
  View
} from "react-native";

import { Button, Caption, Icon, Text as UiText } from "@/components/ui";
import {
  addPostComment,
  createSocialPost,
  fetchPostCommentCount,
  fetchPostComments,
  fetchPostLikeCount,
  fetchSocialFeed,
  hasLikedPost,
  removePostComment,
  setPostLike,
  type SocialFeedPost
} from "@/lib/social-posts";
import { useLanguage } from "@/lib/i18n";
import { designTokens, useAppTheme } from "@/lib/theme";

const FEED_QUERY_KEY = ["social-feed", "public"] as const;

export function SocialFeedSection() {
  const theme = useAppTheme();
  const { language } = useLanguage();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState("");
  const [submitError, setSubmitError] = useState(false);

  const feed = useQuery({
    queryKey: FEED_QUERY_KEY,
    queryFn: ({ signal }) => fetchSocialFeed({ signal, limit: 20 }),
    staleTime: 30_000,
    retry: 1
  });

  const createMutation = useMutation({
    mutationFn: () => createSocialPost({ body: draft, visibility: "public" }),
    onSuccess: async () => {
      setDraft("");
      setSubmitError(false);
      await queryClient.invalidateQueries({ queryKey: FEED_QUERY_KEY });
    },
    onError: () => setSubmitError(true)
  });

  // The app may be deployed before the review-only schema draft is approved.
  // In that case, keep the existing catalog feed usable and do not expose a
  // non-functional composer to customers.
  if (feed.isError) return null;

  return (
    <View style={styles.section}>
      <View style={styles.sectionTitle}>
        <View style={styles.titleCopy}>
          <UiText weight="800" style={styles.title}>
            {language === "ar" ? "منشورات المجتمع" : "Community posts"}
          </UiText>
          <Caption>
            {language === "ar"
              ? "أفكار وتحديثات من الأشخاص والمتاجر."
              : "Ideas and updates from people and stores."}
          </Caption>
        </View>
        {feed.isFetching ? <ActivityIndicator size="small" color={theme.colors.accent} /> : null}
      </View>

      <View style={[styles.composer, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
        <TextInput
          value={draft}
          onChangeText={(value) => {
            setDraft(value);
            setSubmitError(false);
          }}
          placeholder={language === "ar" ? "شارك شيئًا مع مجتمع Arownd..." : "Share something with Arownd..."}
          placeholderTextColor={theme.colors.placeholder}
          multiline
          maxLength={5000}
          textAlignVertical="top"
          accessibilityLabel={language === "ar" ? "اكتب منشورًا" : "Write a post"}
          style={[
            styles.composerInput,
            {
              color: theme.colors.foreground,
              fontFamily: language === "ar" ? theme.fontFamilies.arabic : theme.fontFamilies.latin
            }
          ]}
        />
        <View style={styles.composerFooter}>
          <Caption>{draft.length}/5000</Caption>
          <Button
            label={language === "ar" ? "نشر" : "Post"}
            onPress={() => createMutation.mutate()}
            disabled={!draft.trim() || createMutation.isPending}
            loading={createMutation.isPending}
            size="sm"
          />
        </View>
        {submitError ? (
          <Caption tone="danger">
            {language === "ar"
              ? "تعذر نشر المحتوى. تحقق من اتصالك وصلاحيات حسابك."
              : "Could not publish. Check your connection and account permissions."}
          </Caption>
        ) : null}
      </View>

      {feed.isPending ? (
        <View style={styles.loading}>
          <ActivityIndicator color={theme.colors.accent} />
        </View>
      ) : feed.data?.length ? (
        <View style={styles.posts}>
          {feed.data.map((post) => (
            <SocialPostCard key={post.id} post={post} />
          ))}
        </View>
      ) : (
        <View style={[styles.empty, { backgroundColor: theme.colors.surfaceSecondary }]}>
          <Icon name="message-circle" size={22} color={theme.colors.muted} accessibilityHidden />
          <UiText weight="600">
            {language === "ar" ? "لا توجد منشورات بعد" : "No posts yet"}
          </UiText>
          <Caption>
            {language === "ar" ? "كن أول من يشارك شيئًا مع المجتمع." : "Be the first to share with the community."}
          </Caption>
        </View>
      )}
    </View>
  );
}

function SocialPostCard({ post }: { post: SocialFeedPost }) {
  const theme = useAppTheme();
  const { language } = useLanguage();
  const queryClient = useQueryClient();
  const [commentOpen, setCommentOpen] = useState(false);
  const [commentDraft, setCommentDraft] = useState("");
  const [actionError, setActionError] = useState(false);

  const likes = useQuery({
    queryKey: ["social-post-likes", post.id],
    queryFn: () => fetchPostLikeCount(post.id),
    staleTime: 15_000
  });
  const liked = useQuery({
    queryKey: ["social-post-liked", post.id],
    queryFn: () => hasLikedPost(post.id),
    staleTime: 15_000
  });
  const commentsCount = useQuery({
    queryKey: ["social-post-comment-count", post.id],
    queryFn: () => fetchPostCommentCount(post.id),
    staleTime: 15_000
  });
  const comments = useQuery({
    queryKey: ["social-post-comments", post.id],
    queryFn: () => fetchPostComments(post.id),
    enabled: commentOpen,
    staleTime: 10_000
  });

  const likeMutation = useMutation({
    mutationFn: () => setPostLike(post.id, !liked.data),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["social-post-likes", post.id] }),
        queryClient.invalidateQueries({ queryKey: ["social-post-liked", post.id] })
      ]);
      setActionError(false);
    },
    onError: () => setActionError(true)
  });

  const commentMutation = useMutation({
    mutationFn: () => addPostComment(post.id, commentDraft),
    onSuccess: async () => {
      setCommentDraft("");
      setActionError(false);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["social-post-comments", post.id] }),
        queryClient.invalidateQueries({ queryKey: ["social-post-comment-count", post.id] })
      ]);
    },
    onError: () => setActionError(true)
  });

  const deleteCommentMutation = useMutation({
    mutationFn: (commentId: string) => removePostComment(commentId),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["social-post-comments", post.id] }),
        queryClient.invalidateQueries({ queryKey: ["social-post-comment-count", post.id] })
      ]);
    },
    onError: () => setActionError(true)
  });

  return (
    <View style={[styles.postCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
      <View style={styles.postHeader}>
        <View style={[styles.authorAvatar, { backgroundColor: theme.colors.surfaceSecondary }]}>
          <Icon name={post.store_id ? "store" : "user"} size={19} color={theme.colors.muted} accessibilityHidden />
        </View>
        <View style={styles.authorInfo}>
          <UiText weight="700">
            {post.store_id
              ? (language === "ar" ? "متجر على Arownd" : "Arownd store")
              : (language === "ar" ? "عضو في Arownd" : "Arownd member")}
          </UiText>
          <Caption>{new Date(post.created_at).toLocaleDateString(language === "ar" ? "ar-DZ" : "en")}</Caption>
        </View>
      </View>

      {post.body ? (
        <UiText style={styles.postBody}>{post.body}</UiText>
      ) : null}

      <View style={[styles.postActions, { borderTopColor: theme.colors.border }]}>
        <Pressable
          onPress={() => likeMutation.mutate()}
          disabled={likeMutation.isPending}
          accessibilityRole="button"
          accessibilityLabel={language === "ar" ? "إعجاب بالمنشور" : "Like post"}
          style={styles.actionButton}
        >
          <Icon
            name="heart"
            size={19}
            color={liked.data ? theme.colors.danger : theme.colors.muted}
            fill={liked.data ? theme.colors.danger : "none"}
            accessibilityHidden
          />
          <Caption>{likes.data ?? 0}</Caption>
        </Pressable>
        <Pressable
          onPress={() => setCommentOpen((value) => !value)}
          accessibilityRole="button"
          accessibilityLabel={language === "ar" ? "عرض التعليقات" : "Show comments"}
          style={styles.actionButton}
        >
          <Icon name="message-circle" size={19} color={theme.colors.muted} accessibilityHidden />
          <Caption>{commentsCount.data ?? 0}</Caption>
        </Pressable>
      </View>

      {commentOpen ? (
        <View style={[styles.commentsArea, { borderTopColor: theme.colors.border }]}>
          {comments.isPending ? <ActivityIndicator color={theme.colors.accent} /> : null}
          {comments.data?.map((comment) => (
            <View key={comment.id} style={styles.commentRow}>
              <View style={styles.commentCopy}>
                <UiText weight="600" style={styles.commentAuthor}>
                  {language === "ar" ? "عضو" : "Member"}
                </UiText>
                <UiText>{comment.body}</UiText>
              </View>
              <Pressable
                onPress={() => deleteCommentMutation.mutate(comment.id)}
                accessibilityRole="button"
                accessibilityLabel={language === "ar" ? "حذف تعليقي" : "Delete my comment"}
                hitSlop={8}
              >
                <Icon name="trash-2" size={16} color={theme.colors.muted} accessibilityHidden />
              </Pressable>
            </View>
          ))}
          <View style={styles.commentComposer}>
            <TextInput
              value={commentDraft}
              onChangeText={setCommentDraft}
              placeholder={language === "ar" ? "اكتب تعليقًا..." : "Write a comment..."}
              placeholderTextColor={theme.colors.placeholder}
              maxLength={2000}
              accessibilityLabel={language === "ar" ? "اكتب تعليقًا" : "Write a comment"}
              style={[
                styles.commentInput,
                { color: theme.colors.foreground, borderColor: theme.colors.border }
              ]}
            />
            <Pressable
              onPress={() => commentMutation.mutate()}
              disabled={!commentDraft.trim() || commentMutation.isPending}
              accessibilityRole="button"
              accessibilityLabel={language === "ar" ? "إرسال التعليق" : "Send comment"}
              style={styles.sendButton}
            >
              <Icon name="send" size={19} color={commentDraft.trim() ? theme.colors.accent : theme.colors.muted} accessibilityHidden />
            </Pressable>
          </View>
        </View>
      ) : null}

      {actionError ? (
        <Caption tone="danger" style={styles.actionError}>
          {language === "ar" ? "تعذر تنفيذ العملية. قد تحتاج إلى تسجيل الدخول." : "Action failed. You may need to sign in."}
        </Caption>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: designTokens.spacing.md, paddingBottom: designTokens.spacing.sm },
  sectionTitle: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  titleCopy: { flex: 1, gap: 3 },
  title: { fontSize: 18 },
  composer: {
    borderWidth: 1,
    borderRadius: designTokens.radius.lg,
    padding: designTokens.spacing.md,
    gap: designTokens.spacing.sm
  },
  composerInput: { minHeight: 64, maxHeight: 140, fontSize: 14, textAlign: "auto" },
  composerFooter: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  loading: { padding: designTokens.spacing.lg, alignItems: "center" },
  posts: { gap: designTokens.spacing.md },
  empty: { padding: designTokens.spacing.lg, borderRadius: designTokens.radius.lg, alignItems: "center", gap: designTokens.spacing.xs },
  postCard: { borderWidth: 1, borderRadius: designTokens.radius.lg, overflow: "hidden" },
  postHeader: { flexDirection: "row", alignItems: "center", padding: designTokens.spacing.md, gap: designTokens.spacing.sm },
  authorAvatar: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  authorInfo: { flex: 1, gap: 2 },
  postBody: { paddingHorizontal: designTokens.spacing.md, paddingBottom: designTokens.spacing.md, lineHeight: 23 },
  postActions: { flexDirection: "row", alignItems: "center", gap: designTokens.spacing.xl, borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: designTokens.spacing.md, paddingVertical: designTokens.spacing.sm },
  actionButton: { minHeight: 34, flexDirection: "row", alignItems: "center", gap: designTokens.spacing.xs },
  commentsArea: { borderTopWidth: StyleSheet.hairlineWidth, padding: designTokens.spacing.md, gap: designTokens.spacing.md },
  commentRow: { flexDirection: "row", alignItems: "flex-start", gap: designTokens.spacing.sm },
  commentCopy: { flex: 1, gap: 3 },
  commentAuthor: { fontSize: 12 },
  commentComposer: { flexDirection: "row", alignItems: "center", gap: designTokens.spacing.sm },
  commentInput: { flex: 1, minHeight: 42, borderWidth: 1, borderRadius: designTokens.radius.lg, paddingHorizontal: designTokens.spacing.md, fontSize: 13 },
  sendButton: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  actionError: { paddingHorizontal: designTokens.spacing.md, paddingBottom: designTokens.spacing.sm }
});
