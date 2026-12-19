import {
  MAX_COMMUNITY_PHOTO_BYTES,
  resolveCommunityImageMimeType,
} from "@/lib/community-portal";

const COMPRESS_OVER_BYTES = 1_200_000;
const MAX_IMAGE_EDGE = 2400;
const JPEG_QUALITY = 0.84;

function canvasToJpeg(canvas: HTMLCanvasElement) {
  return new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY);
  });
}

export async function prepareCommunityPhotoFile(file: File) {
  const mimeType = resolveCommunityImageMimeType(file);

  if (
    !mimeType ||
    mimeType === "image/gif" ||
    file.size <= COMPRESS_OVER_BYTES
  ) {
    return file;
  }

  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(
      1,
      MAX_IMAGE_EDGE / Math.max(bitmap.width, bitmap.height),
    );
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");

    if (!context) {
      bitmap.close();
      return file;
    }

    context.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();

    const blob = await canvasToJpeg(canvas);
    if (!blob || blob.size >= file.size || blob.size > MAX_COMMUNITY_PHOTO_BYTES) {
      return file;
    }

    const baseName = file.name.replace(/\.[^.]+$/, "") || "photo";
    return new File([blob], `${baseName}.jpg`, { type: "image/jpeg" });
  } catch {
    return file;
  }
}
