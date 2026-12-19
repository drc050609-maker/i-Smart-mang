"use client";

export default function CommunityError({
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  return (
    <div className="mx-auto flex min-h-full w-full max-w-lg flex-col items-center px-4 py-16 text-center">
      <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-white">
        The community page could not finish that request
      </h1>
      <p className="mt-3 text-sm text-gray-600 dark:text-gray-400">
        Please try again. If you were sending pictures, use photos under 10 MB
        each.
      </p>
      <button
        type="button"
        onClick={() => unstable_retry()}
        className="mt-6 rounded-md bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
      >
        Try again
      </button>
    </div>
  );
}
