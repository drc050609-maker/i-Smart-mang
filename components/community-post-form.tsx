"use client";

import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { CheckCircleIcon, PhotoIcon } from "@heroicons/react/24/outline";

import {
  submitCommunityPost,
  type CommunitySubmitState,
} from "@/app/community/actions";
import {
  ALLOWED_COMMUNITY_IMAGE_MIME_TYPES,
  MAX_COMMUNITY_PHOTOS,
} from "@/lib/community-portal";

const inputClassName =
  "block w-full rounded-md bg-white px-3 py-1.5 text-base text-gray-900 outline-1 -outline-offset-1 outline-gray-300 placeholder:text-gray-400 focus:outline-2 focus:-outline-offset-2 focus:outline-indigo-600 sm:text-sm/6 dark:bg-white/5 dark:text-white dark:outline-white/10 dark:placeholder:text-gray-500 dark:focus:outline-indigo-500";

const labelClassName =
  "block text-sm/6 font-medium text-gray-900 dark:text-white";

const initialState: CommunitySubmitState = {};

type PreviewFile = {
  id: string;
  file: File;
  url: string;
};

function syncFilesToInput(
  input: HTMLInputElement | null,
  files: PreviewFile[],
) {
  if (!input) {
    return;
  }

  const dataTransfer = new DataTransfer();
  for (const item of files) {
    dataTransfer.items.add(item.file);
  }

  input.files = dataTransfer.files;
}

export function CommunityPostForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [parentName, setParentName] = useState("");
  const [studentNames, setStudentNames] = useState("");
  const [eventTitle, setEventTitle] = useState("");
  const [selectedFiles, setSelectedFiles] = useState<PreviewFile[]>([]);
  const [state, formAction, pending] = useActionState(
    submitCommunityPost,
    initialState,
  );

  const acceptTypes = useMemo(
    () => ALLOWED_COMMUNITY_IMAGE_MIME_TYPES.join(","),
    [],
  );

  function resetFiles() {
    setSelectedFiles((current) => {
      current.forEach((item) => URL.revokeObjectURL(item.url));
      return [];
    });
    syncFilesToInput(fileInputRef.current, []);
  }

  function handleFilesSelected(fileList: FileList | null) {
    if (!fileList?.length) {
      return;
    }

    const incoming = Array.from(fileList);

    setSelectedFiles((current) => {
      const remainingSlots = MAX_COMMUNITY_PHOTOS - current.length;

      if (remainingSlots <= 0) {
        setError(`You can upload up to ${String(MAX_COMMUNITY_PHOTOS)} pictures.`);
        syncFilesToInput(fileInputRef.current, current);
        return current;
      }

      const nextFiles = incoming.slice(0, remainingSlots).map((file) => ({
        id: crypto.randomUUID(),
        file,
        url: URL.createObjectURL(file),
      }));

      const mergedFiles = [...current, ...nextFiles];
      syncFilesToInput(fileInputRef.current, mergedFiles);
      setError(null);
      return mergedFiles;
    });
  }

  function removeFile(id: string) {
    setSelectedFiles((current) => {
      const target = current.find((item) => item.id === id);
      if (target) {
        URL.revokeObjectURL(target.url);
      }

      const nextFiles = current.filter((item) => item.id !== id);
      syncFilesToInput(fileInputRef.current, nextFiles);
      return nextFiles;
    });
  }

  useEffect(() => {
    if (state.error) {
      setError(state.error);
    }

    if (state.success) {
      formRef.current?.reset();
      setParentName("");
      setStudentNames("");
      setEventTitle("");
      resetFiles();
      setError(null);
    }
  }, [state.error, state.success]);

  if (state.success) {
    return (
      <div className="text-center">
        <CheckCircleIcon
          aria-hidden="true"
          className="mx-auto size-12 text-green-500"
        />
        <h2 className="mt-4 text-lg font-semibold text-gray-900 dark:text-white">
          Thank you for sharing
        </h2>
        <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
          The school will review your photos before they appear on this page.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-6 text-sm font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-400 dark:hover:text-indigo-300"
        >
          Share more photos
        </button>
      </div>
    );
  }

  return (
    <form
      ref={formRef}
      action={formAction}
      className="space-y-5"
      onSubmit={() => {
        setError(null);
        syncFilesToInput(fileInputRef.current, selectedFiles);
      }}
    >
      <div className="hidden" aria-hidden="true">
        <label htmlFor="communityCompany">Company</label>
        <input
          id="communityCompany"
          name="company"
          type="text"
          tabIndex={-1}
          autoComplete="off"
        />
      </div>

      <div>
        <label htmlFor="parentName" className={labelClassName}>
          Parent’s name
        </label>
        <div className="mt-2">
          <input
            id="parentName"
            name="parentName"
            type="text"
            required
            maxLength={120}
            autoComplete="name"
            value={parentName}
            onChange={(event) => setParentName(event.target.value)}
            className={inputClassName}
          />
        </div>
      </div>

      <div>
        <label htmlFor="studentNames" className={labelClassName}>
          Student name(s)
        </label>
        <div className="mt-2">
          <input
            id="studentNames"
            name="studentNames"
            type="text"
            required
            maxLength={240}
            placeholder="If more than one student, separate names with commas"
            value={studentNames}
            onChange={(event) => setStudentNames(event.target.value)}
            className={inputClassName}
          />
        </div>
      </div>

      <div>
        <label htmlFor="eventTitle" className={labelClassName}>
          Event title
        </label>
        <div className="mt-2">
          <input
            id="eventTitle"
            name="eventTitle"
            type="text"
            required
            maxLength={160}
            placeholder="e.g. Spring recital, Halloween party"
            value={eventTitle}
            onChange={(event) => setEventTitle(event.target.value)}
            className={inputClassName}
          />
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between gap-3">
          <label htmlFor="communityPhotos" className={labelClassName}>
            Pictures
          </label>
          <span className="text-xs text-gray-500 dark:text-gray-400">
            {selectedFiles.length}/{MAX_COMMUNITY_PHOTOS}
          </span>
        </div>

        <input
          ref={fileInputRef}
          id="communityPhotos"
          name="photos"
          type="file"
          accept={acceptTypes}
          multiple
          required={selectedFiles.length === 0}
          className="sr-only"
          onChange={(event) => {
            handleFilesSelected(event.target.files);
          }}
        />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={selectedFiles.length >= MAX_COMMUNITY_PHOTOS}
          className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-gray-300 px-4 py-8 text-sm font-medium text-gray-600 hover:border-indigo-400 hover:text-indigo-600 disabled:cursor-not-allowed disabled:opacity-60 dark:border-white/15 dark:text-gray-300 dark:hover:border-indigo-400 dark:hover:text-indigo-300"
        >
          <PhotoIcon aria-hidden="true" className="size-5" />
          Add pictures from the event
        </button>
        <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
          JPG, PNG, WEBP, or GIF. Up to {MAX_COMMUNITY_PHOTOS} pictures, 10 MB
          each.
        </p>

        {selectedFiles.length > 0 ? (
          <ul className="mt-3 grid grid-cols-3 gap-2">
            {selectedFiles.map((item) => (
              <li key={item.id} className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.url}
                  alt=""
                  className="aspect-square w-full rounded-md object-cover"
                />
                <button
                  type="button"
                  onClick={() => removeFile(item.id)}
                  className="absolute top-1 right-1 rounded-full bg-gray-900/70 px-2 py-0.5 text-xs text-white"
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      {error ? (
        <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="flex w-full justify-center rounded-md bg-indigo-600 px-3 py-2 text-sm font-semibold text-white shadow-xs hover:bg-indigo-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:opacity-50 dark:bg-indigo-500 dark:shadow-none dark:hover:bg-indigo-400"
      >
        {pending ? "Sending…" : "Share photos"}
      </button>
    </form>
  );
}
