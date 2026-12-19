"use server";

import { createHmac, timingSafeEqual } from "node:crypto";

import { revalidatePath } from "next/cache";

import {
  ALLOWED_COMMUNITY_IMAGE_MIME_TYPES,
  COMMUNITY_MEDIA_BUCKET,
  friendlyCommunityError,
  MAX_COMMUNITY_EVENT_TITLE,
  MAX_COMMUNITY_PARENT_NAME,
  MAX_COMMUNITY_PHOTO_BYTES,
  MAX_COMMUNITY_PHOTOS,
  MAX_COMMUNITY_STUDENT_NAMES,
  mimeTypeFromFileName,
} from "@/lib/community-portal";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

export type CommunitySubmitState = {
  error?: string;
  success?: boolean;
};

export type CommunityUploadFile = {
  name: string;
  type: string;
  size: number;
};

export type CommunityPreparedUpload = {
  path: string;
  token: string;
  mimeType: string;
};

export type CommunityPrepareResult =
  | { error: string }
  | { success: true; skipped: true }
  | {
      success: true;
      skipped?: false;
      postId: number;
      uploadKey: string;
      uploads: CommunityPreparedUpload[];
    };

function communityUploadKey(postId: number) {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!secret) {
    throw new Error("Missing SUPABASE_SERVICE_ROLE_KEY");
  }

  return createHmac("sha256", secret)
    .update(`community-upload:${postId}`)
    .digest("base64url");
}

function isValidUploadKey(postId: number, uploadKey: string) {
  try {
    const expected = Buffer.from(communityUploadKey(postId));
    const received = Buffer.from(uploadKey);
    return (
      expected.length === received.length && timingSafeEqual(expected, received)
    );
  } catch {
    return false;
  }
}

function isAllowedMimeType(value: string | null | undefined) {
  return (
    typeof value === "string" &&
    (ALLOWED_COMMUNITY_IMAGE_MIME_TYPES as readonly string[]).includes(value)
  );
}

function getServiceClient():
  | {
      supabase: ReturnType<typeof createSupabaseServiceClient>;
      error?: undefined;
    }
  | { supabase?: undefined; error: string } {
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

function parseRequiredText(value: string, maxLength: number) {
  const text = value.trim();
  if (!text || text.length > maxLength) {
    return null;
  }
  return text;
}

function resolveUploadMimeType(file: CommunityUploadFile) {
  if (
    file.type === "image/jpeg" ||
    file.type === "image/png" ||
    file.type === "image/webp" ||
    file.type === "image/gif"
  ) {
    return file.type;
  }

  return mimeTypeFromFileName(file.name);
}

async function deleteCommunityPost(
  supabase: ReturnType<typeof createSupabaseServiceClient>,
  postId: number,
  storagePaths: string[],
) {
  if (storagePaths.length > 0) {
    await supabase.storage.from(COMMUNITY_MEDIA_BUCKET).remove(storagePaths);
  }

  await supabase.from("community_posts").delete().eq("id", postId);
}

export async function prepareCommunityUpload(input: {
  parentName: string;
  studentNames: string;
  eventTitle: string;
  company: string;
  files: CommunityUploadFile[];
}): Promise<CommunityPrepareResult> {
  if (input.company.trim()) {
    return { success: true, skipped: true };
  }

  const parentName = parseRequiredText(
    input.parentName,
    MAX_COMMUNITY_PARENT_NAME,
  );
  const studentNames = parseRequiredText(
    input.studentNames,
    MAX_COMMUNITY_STUDENT_NAMES,
  );
  const eventTitle = parseRequiredText(
    input.eventTitle,
    MAX_COMMUNITY_EVENT_TITLE,
  );

  if (!parentName) {
    return { error: "Please enter the parent’s name." };
  }

  if (!studentNames) {
    return { error: "Please enter the student name or names." };
  }

  if (!eventTitle) {
    return { error: "Please enter the event title." };
  }

  if (input.files.length === 0) {
    return { error: "Please upload at least one picture from the event." };
  }

  if (input.files.length > MAX_COMMUNITY_PHOTOS) {
    return {
      error: `You can upload up to ${String(MAX_COMMUNITY_PHOTOS)} pictures.`,
    };
  }

  const preparedFiles: { name: string; mimeType: string }[] = [];

  for (const file of input.files) {
    if (file.size <= 0 || file.size > MAX_COMMUNITY_PHOTO_BYTES) {
      return { error: `${file.name} is too large. Max size is 10 MB.` };
    }

    const mimeType = resolveUploadMimeType(file);
    if (!mimeType) {
      return {
        error: `${file.name} is not a supported picture. Use JPG, PNG, WEBP, or GIF.`,
      };
    }

    preparedFiles.push({ name: file.name, mimeType });
  }

  try {
    const client = getServiceClient();
    if (client.error || !client.supabase) {
      return {
        error:
          client.error ??
          "The community portal is temporarily unavailable. Please contact the school.",
      };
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

    const uploads: CommunityPreparedUpload[] = [];

    for (const file of preparedFiles) {
      const storagePath = `${postRow.id}/${crypto.randomUUID()}-${sanitizeFileName(file.name)}`;
      const { data, error } = await client.supabase.storage
        .from(COMMUNITY_MEDIA_BUCKET)
        .createSignedUploadUrl(storagePath);

      if (error || !data?.token) {
        await deleteCommunityPost(client.supabase, postRow.id, []);
        return {
          error: friendlyCommunityError(
            error?.message ?? "Could not prepare the picture upload.",
          ),
        };
      }

      uploads.push({
        path: data.path || storagePath,
        token: data.token,
        mimeType: file.mimeType,
      });
    }

    return {
      success: true,
      postId: postRow.id,
      uploadKey: communityUploadKey(postRow.id),
      uploads,
    };
  } catch (error) {
    return {
      error: friendlyCommunityError(
        error instanceof Error ? error.message : null,
      ),
    };
  }
}

export async function finishCommunityUpload(input: {
  postId: number;
  uploadKey: string;
  uploads: { path: string; mimeType: string }[];
}): Promise<CommunitySubmitState> {
  if (
    !Number.isInteger(input.postId) ||
    input.postId <= 0 ||
    !isValidUploadKey(input.postId, input.uploadKey)
  ) {
    return { error: "Could not save this post. Please try again in a moment." };
  }

  if (
    input.uploads.length === 0 ||
    input.uploads.length > MAX_COMMUNITY_PHOTOS
  ) {
    return { error: "Please upload at least one picture from the event." };
  }

  try {
    const client = getServiceClient();
    if (client.error || !client.supabase) {
      return {
        error:
          client.error ??
          "The community portal is temporarily unavailable. Please contact the school.",
      };
    }

    const { data: postRow, error: postError } = await client.supabase
      .from("community_posts")
      .select("id, status")
      .eq("id", input.postId)
      .maybeSingle();

    if (postError || !postRow || postRow.status !== "pending") {
      return {
        error: friendlyCommunityError(
          postError?.message ??
            "Could not save this post. Please try again in a moment.",
        ),
      };
    }

    const folder = String(input.postId);
    const { data: storedFiles, error: listError } = await client.supabase.storage
      .from(COMMUNITY_MEDIA_BUCKET)
      .list(folder, { limit: 20 });

    if (listError || !storedFiles) {
      await deleteCommunityPost(
        client.supabase,
        input.postId,
        input.uploads.map((upload) => upload.path),
      );
      return {
        error: friendlyCommunityError(
          listError?.message ?? "Could not confirm the picture upload.",
        ),
      };
    }

    const storedByName = new Map(
      storedFiles.map((file) => [file.name, file] as const),
    );
    const mediaRows: {
      post_id: number;
      storage_path: string;
      mime_type: string;
      sort_order: number;
    }[] = [];

    for (const [index, upload] of input.uploads.entries()) {
      const expectedPrefix = `${folder}/`;
      if (!upload.path.startsWith(expectedPrefix)) {
        await deleteCommunityPost(
          client.supabase,
          input.postId,
          input.uploads.map((item) => item.path),
        );
        return { error: "Could not save this post. Please try again in a moment." };
      }

      const fileName = upload.path.slice(expectedPrefix.length);
      const stored = storedByName.get(fileName);
      const storedSize =
        typeof stored?.metadata?.size === "number" ? stored.metadata.size : null;

      if (
        !stored ||
        (storedSize != null && storedSize > MAX_COMMUNITY_PHOTO_BYTES)
      ) {
        await deleteCommunityPost(
          client.supabase,
          input.postId,
          input.uploads.map((item) => item.path),
        );
        return {
          error: "Could not confirm the picture upload. Please try again.",
        };
      }

      const storedMimeType =
        typeof stored.metadata?.mimetype === "string"
          ? stored.metadata.mimetype
          : null;
      const mimeType = isAllowedMimeType(storedMimeType)
        ? storedMimeType
        : isAllowedMimeType(upload.mimeType)
          ? upload.mimeType
          : null;

      if (!mimeType) {
        await deleteCommunityPost(
          client.supabase,
          input.postId,
          input.uploads.map((item) => item.path),
        );
        return {
          error: "Could not confirm the picture upload. Please try again.",
        };
      }

      mediaRows.push({
        post_id: input.postId,
        storage_path: upload.path,
        mime_type: mimeType,
        sort_order: index,
      });
    }

    const { error: mediaError } = await client.supabase
      .from("community_post_media")
      .insert(mediaRows);

    if (mediaError) {
      await deleteCommunityPost(
        client.supabase,
        input.postId,
        input.uploads.map((upload) => upload.path),
      );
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

export async function cancelCommunityUpload(input: {
  postId: number;
  uploadKey: string;
  paths: string[];
}) {
  if (
    !Number.isInteger(input.postId) ||
    input.postId <= 0 ||
    !isValidUploadKey(input.postId, input.uploadKey)
  ) {
    return;
  }

  try {
    const client = getServiceClient();
    if (client.error || !client.supabase) {
      return;
    }

    const safePaths = input.paths.filter((path) =>
      path.startsWith(`${input.postId}/`),
    );
    await deleteCommunityPost(client.supabase, input.postId, safePaths);
  } catch {
    // The family already saw the upload error. Cleanup can be retried by an admin.
  }
}
