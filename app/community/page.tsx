import Link from "next/link";
import { connection } from "next/server";

import { BrandLogo } from "@/components/brand-logo";
import { CommunityPostCard } from "@/components/community-post-card";
import { CommunityPostForm } from "@/components/community-post-form";
import {
  COMMUNITY_POST_SELECT,
  friendlyCommunityError,
  mapCommunityPosts,
  type CommunityPost,
  type CommunityPostRow,
} from "@/lib/community-portal";
import { createSupabaseServiceClient } from "@/lib/supabase/service";

export default async function CommunityPage() {
  await connection();

  let posts: CommunityPost[] = [];
  let loadError: string | null = null;

  try {
    const supabase = createSupabaseServiceClient();
    const { data, error } = await supabase
      .from("community_posts")
      .select(COMMUNITY_POST_SELECT)
      .eq("status", "approved")
      .order("created_at", { ascending: false });

    if (error) {
      loadError = friendlyCommunityError(error.message);
    } else {
      posts = await mapCommunityPosts(
        supabase,
        (data as CommunityPostRow[] | null) ?? null,
      );
    }
  } catch {
    loadError =
      "The community portal is temporarily unavailable. Please contact the school.";
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col items-center gap-1">
        <BrandLogo
          className="h-auto w-full max-w-sm rounded-sm bg-white"
          priority
        />
        <p className="text-center text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">
          Brooklyn, NY
        </p>
      </div>

      <h1 className="mt-6 text-center text-2xl/9 font-bold tracking-tight text-gray-900 dark:text-white">
        Community portal
      </h1>
      <p className="mx-auto mt-2 max-w-2xl text-center text-sm text-gray-600 dark:text-gray-400">
        Families can share pictures from past iSmart events. Please include the
        parent’s name, student names, event title, and photos.
      </p>
      <p className="mt-3 text-center text-sm">
        <Link
          href="/login"
          className="font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-400"
        >
          Staff sign in
        </Link>
      </p>

      <div className="mt-10 grid gap-8 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <section className="h-fit rounded-xl bg-white px-6 py-8 shadow-sm dark:bg-gray-800/50 dark:shadow-none dark:outline dark:-outline-offset-1 dark:outline-white/10">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
            Share event photos
          </h2>
          <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
            Photos appear here after the school reviews them.
          </p>
          <div className="mt-6">
            <CommunityPostForm />
          </div>
        </section>

        <section>
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
            Past event photos
          </h2>

          {loadError ? (
            <p className="mt-4 text-sm text-red-600 dark:text-red-400">
              {loadError}
            </p>
          ) : null}

          {!loadError && posts.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-gray-300 px-6 py-12 text-center dark:border-white/15">
              <p className="text-sm font-medium text-gray-900 dark:text-white">
                No community photos yet
              </p>
              <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
                Be the first family to share pictures from a past event.
              </p>
            </div>
          ) : null}

          {posts.length > 0 ? (
            <div className="mt-4 grid gap-6 sm:grid-cols-2">
              {posts.map((post) => (
                <CommunityPostCard key={post.id} post={post} />
              ))}
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}
