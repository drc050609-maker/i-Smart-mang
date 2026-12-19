import {
  ALLOWED_IMAGE_MIME_TYPES,
  sortEventMedia,
} from "@/lib/event-media";

export const COMMUNITY_MEDIA_BUCKET = "community-media";

export const ALLOWED_COMMUNITY_IMAGE_MIME_TYPES = ALLOWED_IMAGE_MIME_TYPES;

export const MAX_COMMUNITY_PHOTO_BYTES = 10 * 1024 * 1024;
export const MAX_COMMUNITY_PHOTOS = 5;
export const MAX_COMMUNITY_PARENT_NAME = 120;
export const MAX_COMMUNITY_STUDENT_NAMES = 240;
export const MAX_COMMUNITY_EVENT_TITLE = 160;

export type CommunityPostStatus = "pending" | "approved" | "rejected";

export type CommunityPhoto = {
  id: number;
  post_id: number;
  storage_path: string;
  mime_type: string | null;
  sort_order: number;
  public_url: string;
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

export function getCommunityMediaPublicUrl(storagePath: string) {
  const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!baseUrl) {
    return storagePath;
  }

  return `${baseUrl}/storage/v1/object/public/${COMMUNITY_MEDIA_BUCKET}/${storagePath}`;
}

export function sortCommunityPhotos<T extends { sort_order: number; id: number }>(
  photos: T[],
) {
  return sortEventMedia(photos);
}

export function isAllowedCommunityImage(mimeType: string) {
  return (ALLOWED_COMMUNITY_IMAGE_MIME_TYPES as readonly string[]).includes(
    mimeType,
  );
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
    lower.includes("schema cache") ||
    lower.includes("does not exist")
  ) {
    return "The community portal is not set up yet. Please contact the school.";
  }

  return text;
}
