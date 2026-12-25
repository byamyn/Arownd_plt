export type SocialPostVisibility = "public" | "followers" | "private";

export type SocialEntityReference =
  | { kind: "store"; id: string }
  | { kind: "product"; id: string }
  | { kind: "offer"; id: string }
  | { kind: "brand"; id: string };

export type SocialMediaKind = "image" | "video";

export type SocialMediaDraft = {
  kind: SocialMediaKind;
  storagePath: string;
  mimeType: string;
  altText?: string;
};

export type SocialPostDraft = {
  body: string;
  visibility: SocialPostVisibility;
  media: SocialMediaDraft[];
  references: SocialEntityReference[];
};

export type SocialPostInsert = {
  body: string | null;
  visibility: SocialPostVisibility;
  references: SocialEntityReference[];
  media: SocialMediaDraft[];
};

export type SocialPostDraftError =
  | "POST_CONTENT_REQUIRED"
  | "POST_MEDIA_PATH_REQUIRED"
  | "POST_MEDIA_MIME_MISMATCH"
  | "POST_MEDIA_TYPE_UNSUPPORTED"
  | "POST_REFERENCE_ID_REQUIRED";

const IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
  "image/avif"
]);

const VIDEO_MIME_TYPES = new Set([
  "video/mp4",
  "video/quicktime",
  "video/webm"
]);

function isSupportedMedia(media: SocialMediaDraft): boolean {
  if (media.kind === "image") return IMAGE_MIME_TYPES.has(media.mimeType.toLowerCase());
  if (media.kind === "video") return VIDEO_MIME_TYPES.has(media.mimeType.toLowerCase());
  return false;
}

export function validateSocialPostDraft(
  draft: SocialPostDraft
): SocialPostDraftError | null {
  const body = draft.body.trim();

  if (!body && draft.media.length === 0) return "POST_CONTENT_REQUIRED";

  for (const media of draft.media) {
    if (!media.storagePath.trim()) return "POST_MEDIA_PATH_REQUIRED";
    const mimeType = media.mimeType.toLowerCase();
    const isImageMime = mimeType.startsWith("image/");
    const isVideoMime = mimeType.startsWith("video/");
    if (!isImageMime && !isVideoMime) return "POST_MEDIA_TYPE_UNSUPPORTED";
    if ((media.kind === "image" && !isImageMime) || (media.kind === "video" && !isVideoMime)) {
      return "POST_MEDIA_MIME_MISMATCH";
    }
    if (!isSupportedMedia(media)) return "POST_MEDIA_TYPE_UNSUPPORTED";
  }

  if (draft.references.some((reference) => !reference.id.trim())) {
    return "POST_REFERENCE_ID_REQUIRED";
  }

  return null;
}

/**
 * Builds the client insert payload without an author/user id.
 * The database must derive the author from auth.uid(), never from client input.
 */
export function toSocialPostInsert(draft: SocialPostDraft): SocialPostInsert {
  const error = validateSocialPostDraft(draft);
  if (error) throw new Error(error);

  const references = Array.from(
    new Map(
      draft.references.map((reference) => [
        `${reference.kind}:${reference.id.trim()}`,
        { ...reference, id: reference.id.trim() }
      ])
    ).values()
  );

  return {
    body: draft.body.trim() || null,
    visibility: draft.visibility,
    media: draft.media.map((item) => {
      const altText = item.altText?.trim();
      return {
        kind: item.kind,
        storagePath: item.storagePath.trim(),
        mimeType: item.mimeType.toLowerCase(),
        ...(altText ? { altText } : {})
      };
    }),
    references
  };
}
