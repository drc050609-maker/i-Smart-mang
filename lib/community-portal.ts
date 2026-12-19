import type { SupabaseClient } from "@supabase/supabase-js";

import { ALLOWED_IMAGE_MIME_TYPES, sortEventMedia } from "@/lib/event-media";
import type { Database } from "@/types/database.types";

export const COMMUNITY_MEDIA_BUCKET = "community-media";

export const ALLOWED_COMMUNITY_IMAGE_MIME_TYPES = ALLOWED_IMAGE_MIME_TYPES;

export const MAX_COMMUNITY_PHOTO_BYTES = 10 * 1024 * 1024;
export const MAX_COMMUNITY_PHOTOS = 5;
export const MAX_COMMUNITY_PARENT_NAME = 120;
export const MAX_COMMUNITY_STUDENT_NAMES = 240;
export const MAX_COMMUNITY_EVENT_TITLE = 160;
export const COMMUNITY_SIGNED_URL_SECONDS = 60 * 60;

const EXTENSION_MIME_TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
};

export type CommunityPostStatus = "pending" | "approved" | "rejected";

export type CommunityPhoto = {
  id: number;
  post_id: number;
  storage_path: string;
  mime_type: string | null;
  sort_order: number;
  photo_url: string;
};

export type CommunityPost = {
  id: number;
  parent_name: string;
  student_names: string;
  event_title: string;
  status: CommunityPostStatus;
  created_at: string;
  photos: CommunityPhoto[];
};

export type CommunityMediaRow = {
  id: number;
  post_id: number;
  storage_path: string;
  mime_type: string | null;
  sort_order: number;
};

export type CommunityPostRow = {
  id: number;
  parent_name: string;
  student_names: string;
  event_title: string;
  status: string;
  created_at: string;
  community_post_media: CommunityMediaRow | CommunityMediaRow[] | null;
};

export function listOrEmpty<T>(value: T | T[] | null | undefined): T[] {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

export function isCommunityStatus(value: string): value is CommunityPostStatus {
  return value === "pending" || value === "approved" || value === "rejected";
}

export function sortCommunityPhotos<T extends { sort_order: number; id: number }>(
  photos: T[],
) {
  return sortEventMedia(photos);
}

export function mimeTypeFromFileName(fileName: string) {
  const extension = fileName.split(".").pop()?.toLowerCase() ?? "";
  return EXTENSION_MIME_TYPES[extension] ?? null;
}

export function resolveCommunityImageMimeType(file: File) {
  if (
    (ALLOWED_COMMUNITY_IMAGE_MIME_TYPES as readonly string[]).includes(file.type)
  ) {
    return file.type;
  }

  return mimeTypeFromFileName(file.name);
}

export function isAllowedCommunityImage(file: File) {
  return resolveCommunityImageMimeType(file) != null;
}

export function friendlyCommunityError(message: string | null | undefined) {
  const text = message?.trim() ?? "";
  const lower = text.toLowerCase();

  if (
    !text ||
    lower.includes("fetch failed") ||
    lower.includes("network") ||
    lower.includes("jwt") ||
    lower.includes("invalid api")
  ) {
    return "The community portal is temporarily unavailable. Please contact the school.";
  }

  if (
    lower.includes("community_posts") ||
    lower.includes("community_post_media") ||
    lower.includes("community-media") ||
    lower.includes("schema cache") ||
    lower.includes("does not exist") ||
    lower.includes("bucket not found")
  ) {
    return "The community portal is not set up yet. Please contact the school.";
  }

  return text;
}

export async function signCommunityPhotoUrls(
  supabase: SupabaseClient<Database>,
  storagePaths: string[],
) {
  const signedUrls = new Map<string, string>();

  if (storagePaths.length === 0) {
    return signedUrls;
  }

  const { data, error } = await supabase.storage
    .from(COMMUNITY_MEDIA_BUCKET)
    .createSignedUrls(storagePaths, COMMUNITY_SIGNED_URL_SECONDS);

  if (error || !data) {
    return signedUrls;
  }

  for (const item of data) {
    if (item.path && item.signedUrl) {
      signedUrls.set(item.path, item.signedUrl);
    }
  }

  return signedUrls;
}

export async function mapCommunityPosts(
  supabase: SupabaseClient<Database>,
  rows: CommunityPostRow[] | null,
): Promise<CommunityPost[]> {
  const posts = rows ?? [];
  const storagePaths = posts.flatMap((post) =>
    listOrEmpty(post.community_post_media).map((item) => item.storage_path),
  );
  const signedUrls = await signCommunityPhotoUrls(supabase, storagePaths);

  return posts.map((post) => ({
    id: post.id,
    parent_name: post.parent_name,
    student_names: post.student_names,
    event_title: post.event_title,
    status: isCommunityStatus(post.status) ? post.status : "pending",
    created_at: post.created_at,
    photos: sortCommunityPhotos(listOrEmpty(post.community_post_media)).map(
      (item) => ({
        id: item.id,
        post_id: item.post_id,
        storage_path: item.storage_path,
        mime_type: item.mime_type,
        sort_order: item.sort_order,
        photo_url: signedUrls.get(item.storage_path) ?? "",
      }),
    ),
  }));
}

export const COMMUNITY_POST_SELECT = `
  id,
  parent_name,
  student_names,
  event_title,
  status,
  created_at,
  community_post_media (
    id,
    post_id,
    storage_path,
    mime_type,
    sort_order
  )
`;
