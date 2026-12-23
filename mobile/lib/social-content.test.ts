import { describe, expect, it } from "vitest";

import {
  toSocialPostInsert,
  validateSocialPostDraft,
  type SocialPostDraft
} from "./social-content";

const emptyDraft: SocialPostDraft = {
  body: "",
  visibility: "public",
  media: [],
  references: []
};

describe("validateSocialPostDraft", () => {
  it("requires text or media", () => {
    expect(validateSocialPostDraft(emptyDraft)).toBe("POST_CONTENT_REQUIRED");
  });

  it("accepts a text-only post", () => {
    expect(validateSocialPostDraft({ ...emptyDraft, body: "Hello Arownd" })).toBeNull();
  });

  it("accepts a media-only post with a supported image", () => {
    expect(validateSocialPostDraft({
      ...emptyDraft,
      media: [{ kind: "image", storagePath: "posts/user/image.webp", mimeType: "image/webp" }]
    })).toBeNull();
  });

  it("requires a storage path for each media item", () => {
    expect(validateSocialPostDraft({
      ...emptyDraft,
      media: [{ kind: "image", storagePath: "  ", mimeType: "image/jpeg" }]
    })).toBe("POST_MEDIA_PATH_REQUIRED");
  });

  it("rejects unsupported media MIME types", () => {
    expect(validateSocialPostDraft({
      ...emptyDraft,
      media: [{ kind: "video", storagePath: "posts/user/video.exe", mimeType: "application/octet-stream" }]
    })).toBe("POST_MEDIA_TYPE_UNSUPPORTED");
  });

  it("rejects a media MIME type that conflicts with its declared kind", () => {
    expect(validateSocialPostDraft({
      ...emptyDraft,
      media: [{ kind: "image", storagePath: "posts/user/file.mp4", mimeType: "video/mp4" }]
    })).toBe("POST_MEDIA_MIME_MISMATCH");
  });

  it("requires valid ids for commerce references", () => {
    expect(validateSocialPostDraft({
      ...emptyDraft,
      body: "A new collection",
      references: [{ kind: "store", id: " " }]
    })).toBe("POST_REFERENCE_ID_REQUIRED");
  });
});

describe("toSocialPostInsert", () => {
  it("trims text and media metadata, de-duplicates references, and never adds an author id", () => {
    const insert = toSocialPostInsert({
      body: "  New collection  ",
      visibility: "followers",
      media: [{
        kind: "image",
        storagePath: " posts/user/cover.webp ",
        mimeType: "IMAGE/WEBP",
        altText: "  Collection cover  "
      }],
      references: [
        { kind: "store", id: "store-1" },
        { kind: "store", id: "store-1" },
        { kind: "product", id: "product-1" }
      ]
    });

    expect(insert.body).toBe("New collection");
    expect(insert.visibility).toBe("followers");
    expect(insert.media[0]).toEqual({
      kind: "image",
      storagePath: "posts/user/cover.webp",
      mimeType: "image/webp",
      altText: "Collection cover"
    });
    expect(insert.references).toHaveLength(2);
    expect(insert).not.toHaveProperty("user_id");
    expect(insert).not.toHaveProperty("author_id");
  });

  it("rejects empty drafts before building an insert payload", () => {
    expect(() => toSocialPostInsert(emptyDraft)).toThrow("POST_CONTENT_REQUIRED");
  });
});
