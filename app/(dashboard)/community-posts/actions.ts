"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";

import { getCurrentStaff } from "@/lib/auth";
import { COMMUNITY_MEDIA_BUCKET } from "@/lib/community-portal";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { createClient } from "@/utils/supabase/server";

export type CommunityReviewState = {
  error?: string;
  success?: boolean;
};

function getServiceClient() {
  try {
    return { supabase: createSupabaseServiceClient() };
  } catch {
    return {
      error:
        "Server is missing Supabase credentials. Add SUPABASE_SERVICE_ROLE_KEY in Vercel → Settings → Environment Variables, then Redeploy.",
    };
  }
}

function parsePostId(formData: FormData) {
  const postId = Number(formData.get("postId"));
  if (!Number.isInteger(postId) || postId <= 0) {
    return null;
  }
  return postId;
}

async function requireAdminUserId() {
  const staff = await getCurrentStaff();
  if (!staff || staff.role !== "admin") {
    return { error: "Only admins can review community posts." };
  }

  const cookieStore = await cookies();
  const authClient = createClient(cookieStore);
  const {
    data: { user },
  } = await authClient.auth.getUser();

  return { userId: user?.id ?? staff.id };
}

function revalidateCommunity() {
  revalidatePath("/community");
  revalidatePath("/community-posts");
}

export async function approveCommunityPost(
  _prevState: CommunityReviewState,
  formData: FormData,
): Promise<CommunityReviewState> {
  const admin = await requireAdminUserId();
  if ("error" in admin) {
    return { error: admin.error };
  }

  const postId = parsePostId(formData);
  if (!postId) {
    return { error: "Invalid post." };
  }

  const client = getServiceClient();
  if ("error" in client) {
    return { error: client.error };
  }

  const { error } = await client.supabase
    .from("community_posts")
    .update({
      status: "approved",
      reviewed_at: new Date().toISOString(),
      reviewed_by: admin.userId,
    })
    .eq("id", postId);

  if (error) {
    return { error: error.message };
  }

  revalidateCommunity();
  return { success: true };
}

export async function deleteCommunityPost(
  _prevState: CommunityReviewState,
  formData: FormData,
): Promise<CommunityReviewState> {
  const admin = await requireAdminUserId();
  if ("error" in admin) {
    return { error: admin.error };
  }

  const postId = parsePostId(formData);
  if (!postId) {
    return { error: "Invalid post." };
  }

  const client = getServiceClient();
  if ("error" in client) {
    return { error: client.error };
  }

  const { data: mediaRows, error: mediaLookupError } = await client.supabase
    .from("community_post_media")
    .select("storage_path")
    .eq("post_id", postId);

  if (mediaLookupError) {
    return { error: mediaLookupError.message };
  }

  if (mediaRows?.length) {
    const { error: storageError } = await client.supabase.storage
      .from(COMMUNITY_MEDIA_BUCKET)
      .remove(mediaRows.map((row) => row.storage_path));

    if (storageError) {
      return { error: storageError.message };
    }
  }

  const { error: deleteError } = await client.supabase
    .from("community_posts")
    .delete()
    .eq("id", postId);

  if (deleteError) {
    return { error: deleteError.message };
  }

  revalidateCommunity();
  return { success: true };
}
