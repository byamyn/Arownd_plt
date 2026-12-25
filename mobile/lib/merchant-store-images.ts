import type { ImagePickerAsset } from "expo-image-picker";

import { getAllowedStoreMediaHostname } from "@/lib/merchant-store-settings-state";
import { getSupabaseClient } from "@/lib/supabase";

export const STORE_IMAGE_MAX_BYTES = 8 * 1024 * 1024;

const MIME_EXTENSIONS: Readonly<Record<string, string>> = {
  "image/jpeg": "jpg", "image/jpg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic", "image/heif": "heif"
};

type StoreImageMetadata = Pick<ImagePickerAsset, "mimeType" | "fileName" | "fileSize">;

function normalizeMimeType(mimeType: string | null | undefined): string | null {
  const base = mimeType?.split(";")[0]?.trim().toLowerCase();
  if (!base) return null;
  return base === "image/jpg" ? "image/jpeg" : base;
}

function getStoreImageExtension(asset: StoreImageMetadata): string | null {
  const mime = normalizeMimeType(asset.mimeType);
  if (mime) return MIME_EXTENSIONS[mime] ?? null;
  const extension = asset.fileName?.split(".").pop()?.trim().toLowerCase();
  if (!extension) return null;
  const extensions: Readonly<Record<string, string>> = { jpeg: "jpg", jpg: "jpg", png: "png", webp: "webp", heic: "heic", heif: "heif" };
  return extensions[extension] ?? null;
}

export function validateStoreImageAsset(asset: StoreImageMetadata): boolean {
  const extension = getStoreImageExtension(asset);
  return Boolean(extension) && (asset.fileSize === null || asset.fileSize === undefined ||
    (Number.isFinite(asset.fileSize) && asset.fileSize > 0 && asset.fileSize <= STORE_IMAGE_MAX_BYTES));
}

/** Extracts public or signed object paths restricted to this user's stores folder. */
export function getStoreImageStoragePath(imageUrl: string, userId: string): string | null {
  if (!userId.trim()) return null;
  try {
    const url = new URL(imageUrl);
    if (url.protocol !== "https:" || url.hostname !== getAllowedStoreMediaHostname() ||
      url.username !== "" || url.password !== "" || url.hash !== "") return null;
    const markers = [
      "/storage/v1/object/public/store-media/",
      "/storage/v1/object/sign/store-media/"
    ];
    const rawPath = imageUrl.match(/^https:\/\/[^/?#]+([^?#]*)/i)?.[1];
    if (!rawPath) return null;
    const marker = markers.find((item) => rawPath.startsWith(item));
    if (!marker) return null;
    const storagePath = decodeURIComponent(rawPath.slice(marker.length));
    const segments = storagePath.split("/");
    if (!storagePath.startsWith(userId + "/stores/") || segments.length !== 3 ||
      segments.some((segment) => !segment || segment === "." || segment === "..")) return null;
    return storagePath;
  } catch {
    return null;
  }
}

export async function uploadMerchantStoreImage(
  storeId: string,
  asset: ImagePickerAsset,
  kind: "logo" | "cover"
): Promise<{ url: string; cleanupPending: boolean }> {
  const client = getSupabaseClient();
  const { data: auth, error: authError } = await client.auth.getUser();
  if (authError) throw authError;
  if (!auth.user) throw new Error("not_authenticated");

  const { data: store, error: storeError } = await client.from("stores")
    .select("id, logo_url, cover_url")
    .eq("id", storeId)
    .eq("owner_id", auth.user.id)
    .maybeSingle();
  if (storeError) throw storeError;
  if (!store) throw new Error("merchant_store_not_found");
  const oldUrl = kind === "logo" ? store.logo_url : store.cover_url;
  if (!validateStoreImageAsset(asset)) throw new Error("invalid_store_image");

  const extension = getStoreImageExtension(asset);
  if (!extension) throw new Error("invalid_store_image");
  const response = await fetch(asset.uri);
  if (!response.ok) throw new Error("store_image_read_failed");
  const body = await response.arrayBuffer();
  if (body.byteLength === 0 || body.byteLength > STORE_IMAGE_MAX_BYTES) throw new Error("invalid_store_image_size");

  const path = auth.user.id + "/stores/" + kind + "-" + Date.now().toString(36) + "-" +
    Math.random().toString(36).slice(2, 10) + "." + extension;
  const contentType = normalizeMimeType(asset.mimeType) ?? (extension === "jpg" ? "image/jpeg" : "image/" + extension);
  const { error: uploadError } = await client.storage.from("store-media").upload(path, body, {
    contentType, cacheControl: "3600", upsert: false
  });
  if (uploadError) throw uploadError;

  const { data: publicData } = client.storage.from("store-media").getPublicUrl(path);
  const publicUrl = publicData.publicUrl;
  const column = kind === "logo" ? "logo_url" : "cover_url";
  const { data: updated, error: updateError } = await client.from("stores")
    .update({ [column]: publicUrl })
    .eq("id", storeId)
    .eq("owner_id", auth.user.id)
    .select("id")
    .maybeSingle();

  if (updateError || !updated) {
    const { error: cleanupError } = await client.storage.from("store-media").remove([path]);
    if (cleanupError) throw new Error("store_image_upload_cleanup_required", { cause: updateError ?? cleanupError });
    if (updateError) throw updateError;
    throw new Error("merchant_store_not_updated");
  }

  let cleanupPending = false;
  if (oldUrl) {
    const oldPath = getStoreImageStoragePath(oldUrl, auth.user.id);
    if (!oldPath) {
      cleanupPending = true;
    } else {
      const { data: currentStore, error: referenceError } = await client.from("stores")
        .select("logo_url, cover_url")
        .eq("id", storeId)
        .eq("owner_id", auth.user.id)
        .maybeSingle();

      if (referenceError || !currentStore) {
        cleanupPending = true;
      } else {
        const stillReferenced = [currentStore.logo_url, currentStore.cover_url]
          .some((url) => url !== null && getStoreImageStoragePath(url, auth.user.id) === oldPath);
        if (!stillReferenced) {
          const { error: cleanupError } = await client.storage.from("store-media").remove([oldPath]);
          cleanupPending = !!cleanupError;
        }
      }
    }
  }
  return { url: publicUrl, cleanupPending };
}
