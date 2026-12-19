"use client";

import { useActionState } from "react";

import {
  approveCommunityPost,
  deleteCommunityPost,
  type CommunityReviewState,
} from "@/app/(dashboard)/community-posts/actions";
import { useLanguage } from "@/components/language-provider";

const initialState: CommunityReviewState = {};

export function CommunityReviewActions({
  postId,
  canApprove,
}: {
  postId: number;
  canApprove: boolean;
}) {
  const { t } = useLanguage();
  const [approveState, approveAction, approvePending] = useActionState(
    approveCommunityPost,
    initialState,
  );
  const [deleteState, deleteAction, deletePending] = useActionState(
    deleteCommunityPost,
    initialState,
  );

  const error = approveState.error ?? deleteState.error;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {canApprove ? (
          <form action={approveAction}>
            <input type="hidden" name="postId" value={postId} />
            <button
              type="submit"
              disabled={approvePending || deletePending}
              className="rounded-md bg-indigo-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50 dark:bg-indigo-500 dark:hover:bg-indigo-400"
            >
              {approvePending
                ? t("community.approving")
                : t("community.approve")}
            </button>
          </form>
        ) : null}
        <form
          action={deleteAction}
          onSubmit={(event) => {
            if (!window.confirm(t("community.deleteConfirm"))) {
              event.preventDefault();
            }
          }}
        >
          <input type="hidden" name="postId" value={postId} />
          <button
            type="submit"
            disabled={approvePending || deletePending}
            className="rounded-md bg-white px-3 py-1.5 text-sm font-semibold text-red-600 outline-1 -outline-offset-1 outline-red-200 hover:bg-red-50 disabled:opacity-50 dark:bg-white/5 dark:text-red-400 dark:outline-red-500/30 dark:hover:bg-red-500/10"
          >
            {deletePending ? t("community.deleting") : t("community.delete")}
          </button>
        </form>
      </div>
      {error ? (
        <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
      ) : null}
    </div>
  );
}
