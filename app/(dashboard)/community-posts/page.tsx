import Link from "next/link";

import { CommunityReviewActions } from "@/components/community-review-actions";
import { requireAdmin } from "@/lib/auth";
import {
  COMMUNITY_POST_SELECT,
  mapCommunityPosts,
  type CommunityPost,
  type CommunityPostRow,
} from "@/lib/community-portal";
import { createTranslator } from "@/lib/i18n";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

function ReviewPostCard({
  post,
  pendingLabel,
  approvedLabel,
}: {
  post: CommunityPost;
  pendingLabel: string;
  approvedLabel: string;
}) {
  const photos = post.photos.filter((photo) => photo.photo_url);

  return (
    <article className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm dark:border-white/10 dark:bg-gray-900">
      {photos.length > 0 ? (
        <div className="grid grid-cols-2 gap-0.5 bg-gray-100 sm:grid-cols-3 dark:bg-white/10">
          {photos.map((photo) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={photo.id}
              src={photo.photo_url}
              alt={`${post.event_title} photo`}
              className="aspect-square w-full object-cover"
            />
          ))}
        </div>
      ) : null}
      <div className="space-y-3 px-4 py-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-gray-900 dark:text-white">
              {post.event_title}
            </h2>
            <p className="mt-1 text-sm text-gray-700 dark:text-gray-300">
              {post.parent_name}
            </p>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              {post.student_names}
            </p>
          </div>
          <span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-700 dark:bg-white/10 dark:text-gray-200">
            {post.status === "approved" ? approvedLabel : pendingLabel}
          </span>
        </div>
        <CommunityReviewActions
          postId={post.id}
          canApprove={post.status === "pending"}
        />
      </div>
    </article>
  );
}

export default async function CommunityPostsPage() {
  const staff = await requireAdmin();
  const t = createTranslator(staff.preferred_language);

  let posts: CommunityPost[] = [];
  let loadError: string | null = null;

  try {
    const supabase = createSupabaseServiceClient();
    const { data, error } = await supabase
      .from("community_posts")
      .select(COMMUNITY_POST_SELECT)
      .in("status", ["pending", "approved"])
      .order("created_at", { ascending: false });

    if (error) {
      loadError = error.message;
    } else {
      posts = await mapCommunityPosts(
        supabase,
        (data as CommunityPostRow[] | null) ?? null,
      );
    }
  } catch (error) {
    loadError =
      error instanceof Error
        ? error.message
        : "Could not load community posts.";
  }

  const pendingPosts = posts.filter((post) => post.status === "pending");
  const approvedPosts = posts.filter((post) => post.status === "approved");

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900 dark:text-white">
            {t("nav.community")}
          </h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            {t("community.reviewSubtitle")}
          </p>
        </div>
        <Link
          href="/community"
          className="text-sm font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-400"
        >
          {t("community.openPortal")}
        </Link>
      </div>

      {loadError ? (
        <p className="mt-4 text-sm text-red-600 dark:text-red-400">
          {t("common.error.loadFailed", {
            entity: t("nav.community"),
            message: loadError,
          })}
        </p>
      ) : null}

      <section className="mt-8">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
          {t("community.pending")}
        </h2>
        {!loadError && pendingPosts.length === 0 ? (
          <p className="mt-3 text-sm text-gray-500 dark:text-gray-400">
            {t("community.noPending")}
          </p>
        ) : null}
        {pendingPosts.length > 0 ? (
          <div className="mt-4 grid gap-6 lg:grid-cols-2">
            {pendingPosts.map((post) => (
              <ReviewPostCard
                key={post.id}
                post={post}
                pendingLabel={t("community.pending")}
                approvedLabel={t("community.approved")}
              />
            ))}
          </div>
        ) : null}
      </section>

      <section className="mt-10">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
          {t("community.approved")}
        </h2>
        {!loadError && approvedPosts.length === 0 ? (
          <p className="mt-3 text-sm text-gray-500 dark:text-gray-400">
            {t("community.noApproved")}
          </p>
        ) : null}
        {approvedPosts.length > 0 ? (
          <div className="mt-4 grid gap-6 lg:grid-cols-2">
            {approvedPosts.map((post) => (
              <ReviewPostCard
                key={post.id}
                post={post}
                pendingLabel={t("community.pending")}
                approvedLabel={t("community.approved")}
              />
            ))}
          </div>
        ) : null}
      </section>
    </div>
  );
}
