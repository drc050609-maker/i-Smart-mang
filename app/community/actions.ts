"use server";

import { revalidatePath } from "next/cache";

import {
  COMMUNITY_MEDIA_BUCKET,
  friendlyCommunityError,
  MAX_COMMUNITY_EVENT_TITLE,
  MAX_COMMUNITY_PARENT_NAME,
  MAX_COMMUNITY_PHOTO_BYTES,
  MAX_COMMUNITY_PHOTOS,
  MAX_COMMUNITY_STUDENT_NAMES,
  resolveCommunityImageMimeType,
} from "@/lib/community-portal";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

export type CommunitySubmitState = {
  error?: string;
  success?: boolean;
};

function getServiceClient() {
  try {
    return { supabase: createSupabaseServiceClient() };
  } catch {
    return {
      error:
        "The community portal is temporarily unavailable. Please contact the school.",
    };
  }
}

function sanitizeFileName(fileName: string) {
  return fileName.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
}

function parseRequiredText(
  value: FormDataEntryValue | null,
  maxLength: number,
) {
  const text = value?.toString().trim() ?? "";
  if (!text || text.length > maxLength) {
    return null;
  }
  return text;
}

function parsePhotoFiles(formData: FormData) {
  return formData
    .getAll("photos")
    .filter((value): value is File => value instanceof File && value.size > 0);
}

export async function submitCommunityPost(
  _prevState: CommunitySubmitState,
  formData: FormData,
): Promise<CommunitySubmitState> {
  const honeypot = formData.get("company")?.toString().trim();
  if (honeypot) {
    return { success: true };
  }

  const parentName = parseRequiredText(
    formData.get("parentName"),
    MAX_COMMUNITY_PARENT_NAME,
  );
  const studentNames = parseRequiredText(
    formData.get("studentNames"),
    MAX_COMMUNITY_STUDENT_NAMES,
  );
  const eventTitle = parseRequiredText(
    formData.get("eventTitle"),
    MAX_COMMUNITY_EVENT_TITLE,
  );
  const files = parsePhotoFiles(formData);

  if (!parentName) {
    return { error: "Please enter the parent’s name." };
  }

  if (!studentNames) {
    return { error: "Please enter the student name or names." };
  }

  if (!eventTitle) {
    return { error: "Please enter the event title." };
  }

  if (files.length === 0) {
    return { error: "Please upload at least one picture from the event." };
  }

  if (files.length > MAX_COMMUNITY_PHOTOS) {
    return {
      error: `You can upload up to ${String(MAX_COMMUNITY_PHOTOS)} pictures.`,
    };
  }

  for (const file of files) {
    if (file.size > MAX_COMMUNITY_PHOTO_BYTES) {
      return { error: `${file.name} is too large. Max size is 10 MB.` };
    }

    if (!resolveCommunityImageMimeType(file)) {
      return {
        error: `${file.name} is not a supported picture. Use JPG, PNG, WEBP, or GIF.`,
      };
    }
  }

  try {
    const client = getServiceClient();
    if ("error" in client) {
      return { error: client.error };
    }

    const { data: postRow, error: postError } = await client.supabase
      .from("community_posts")
      .insert({
        parent_name: parentName,
        student_names: studentNames,
        event_title: eventTitle,
        status: "pending",
      })
      .select("id")
      .single();

    if (postError || !postRow) {
      return {
        error: friendlyCommunityError(
          postError?.message ??
            "Could not save this post. Please try again in a moment.",
        ),
      };
    }

    const mediaRows: {
      post_id: number;
      storage_path: string;
      mime_type: string;
      sort_order: number;
    }[] = [];

    for (const [index, file] of files.entries()) {
      const mimeType = resolveCommunityImageMimeType(file);
      if (!mimeType) {
        await client.supabase.from("community_posts").delete().eq("id", postRow.id);
        return {
          error: `${file.name} is not a supported picture. Use JPG, PNG, WEBP, or GIF.`,
        };
      }

      const storagePath = `${postRow.id}/${crypto.randomUUID()}-${sanitizeFileName(file.name)}`;
      const fileBuffer = Buffer.from(await file.arrayBuffer());

      const { error: uploadError } = await client.supabase.storage
        .from(COMMUNITY_MEDIA_BUCKET)
        .upload(storagePath, fileBuffer, {
          contentType: mimeType,
          upsert: false,
        });

      if (uploadError) {
        await client.supabase.storage
          .from(COMMUNITY_MEDIA_BUCKET)
          .remove(mediaRows.map((row) => row.storage_path));
        await client.supabase
          .from("community_posts")
          .delete()
          .eq("id", postRow.id);
        return { error: friendlyCommunityError(uploadError.message) };
      }

      mediaRows.push({
        post_id: postRow.id,
        storage_path: storagePath,
        mime_type: mimeType,
        sort_order: index,
      });
    }

    const { error: mediaError } = await client.supabase
      .from("community_post_media")
      .insert(mediaRows);

    if (mediaError) {
      await client.supabase.storage
        .from(COMMUNITY_MEDIA_BUCKET)
        .remove(mediaRows.map((row) => row.storage_path));
      await client.supabase.from("community_posts").delete().eq("id", postRow.id);
      return { error: friendlyCommunityError(mediaError.message) };
    }

    revalidatePath("/community");
    revalidatePath("/community-posts");
    return { success: true };
  } catch (error) {
    return {
      error: friendlyCommunityError(
        error instanceof Error ? error.message : null,
      ),
    };
  }
}
