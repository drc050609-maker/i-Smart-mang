import type { CommunityPost } from "@/lib/community-portal";

function formatPostedAt(isoDate: string) {
  return new Date(isoDate).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function CommunityPostCard({ post }: { post: CommunityPost }) {
  const photos = post.photos.filter((photo) => photo.photo_url);

  return (
    <article className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm dark:border-white/10 dark:bg-gray-900">
      {photos.length > 0 ? (
        <div
          className={
            photos.length === 1
              ? "grid grid-cols-1"
              : "grid grid-cols-2 gap-0.5 bg-gray-100 dark:bg-white/10"
          }
        >
          {photos.map((photo) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={photo.id}
              src={photo.photo_url}
              alt={`${post.event_title} photo shared by ${post.parent_name}`}
              className="aspect-square w-full object-cover"
            />
          ))}
        </div>
      ) : null}

      <div className="space-y-2 px-4 py-4">
        <h2 className="text-base font-semibold text-gray-900 dark:text-white">
          {post.event_title}
        </h2>
        <p className="text-sm text-gray-700 dark:text-gray-300">
          Shared by {post.parent_name}
        </p>
        <p className="text-sm text-gray-600 dark:text-gray-400">
          Students: {post.student_names}
        </p>
        <p className="text-xs text-gray-500 dark:text-gray-400">
          {formatPostedAt(post.created_at)}
        </p>
      </div>
    </article>
  );
}
