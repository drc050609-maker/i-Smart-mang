import { cookies } from "next/headers";
import Link from "next/link";

import { CommunityReviewActions } from "@/components/community-review-actions";
import { requireAdmin } from "@/lib/auth";
import {
  getCommunityMediaPublicUrl,
  sortCommunityPhotos,
  type CommunityPost,
  type CommunityPostStatus,
} from "@/lib/community-portal";
import { createTranslator } from "@/lib/i18n";
import { createClient } from "@/utils/supabase/server";

type CommunityMediaEmbed = {
  id: number;
  post_id: number;
  storage_path: string;
  mime_type: string | null;
  sort_order: number;
};

type CommunityPostRow = {
  id: number;
  parent_name: string;
  student_names: string;
  event_title: string;
  status: string;
  created_at: string;
  community_post_media: CommunityMediaEmbed | CommunityMediaEmbed[] | null;
};

function listOrEmpty<T>(value: T | T[] | null | undefined): T[] {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

function isCommunityStatus(value: string): value is CommunityPostStatus {
  return value === "pending" || value === "approved" || value === "rejected";
}

function mapPosts(rows: CommunityPostRow[] | null): CommunityPost[] {
  return (
    rows?.map((post) => ({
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
          public_url: getCommunityMediaPublicUrl(item.storage_path),
        }),
      ),
    })) ?? []
  );
}

function ReviewPostCard({
  post,
  pendingLabel,
  approvedLabel,
}: {
  post: CommunityPost;
  pendingLabel: string;
  approvedLabel: string;
}) {
  return (
    <article className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm dark:border-white/10 dark:bg-gray-900">
      {post.photos.length > 0 ? (
        <div className="grid grid-cols-2 gap-0.5 bg-gray-100 sm:grid-cols-3 dark:bg-white/10">
          {post.photos.map((photo) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={photo.id}
              src={photo.public_url}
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
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const { data, error } = await supabase
    .from("community_posts")
    .select(
      `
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
    `,
    )
    .in("status", ["pending", "approved"])
    .order("created_at", { ascending: false });

  const posts = mapPosts((data as CommunityPostRow[] | null) ?? null);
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

      {error ? (
        <p className="mt-4 text-sm text-red-600 dark:text-red-400">
          {t("common.error.loadFailed", {
            entity: t("nav.community"),
            message: error.message,
          })}
        </p>
      ) : null}

      <section className="mt-8">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
          {t("community.pending")}
        </h2>
        {!error && pendingPosts.length === 0 ? (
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
        {!error && approvedPosts.length === 0 ? (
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
