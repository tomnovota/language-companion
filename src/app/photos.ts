// Photos taken or chosen by the learner, prepared for the AI and for the saved history.

import { translateNow } from "./preferences";

// Longer side of a photo in pixels. Phone photos are scaled down to this before use, which keeps
// them small (about 1 MB) while small menu text stays readable. 2048 is the most the AI looks at
// in its high-detail mode, so a larger photo would cost more without reading any better.
const maxPhotoSize = 2048;

// Draws an image or a video frame onto a canvas, scaled down to maxPhotoSize,
// and returns it as a JPEG data URL ("data:image/jpeg;base64,...").
export function toResizedJpeg(source: CanvasImageSource, width: number, height: number, maxSize = maxPhotoSize, quality = 0.85) {
  const scale = Math.min(1, maxSize / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  canvas.getContext("2d")?.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", quality);
}

// Opens a photo file chosen by the user (gallery or the phone's camera app) as a resized JPEG.
export function readPhotoFile(file: File) {
  return new Promise<string>((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      resolve(toResizedJpeg(image, image.naturalWidth, image.naturalHeight));
      URL.revokeObjectURL(url);
    };
    image.onerror = () => {
      reject(new Error(translateNow("errors.photoFile")));
      URL.revokeObjectURL(url);
    };
    image.src = url;
  });
}

/**
 * A still photo from the camera (a Blob) as a resized JPEG. The browser turns it the right way up
 * from its EXIF data; some phones still hand over a landscape picture for a portrait viewfinder,
 * and that one is turned a quarter to the right.
 */
export async function photoFromBlob(blob: Blob, portrait: boolean) {
  const bitmap = await createImageBitmap(blob);
  try {
    const { width, height } = bitmap;
    if (!portrait || height >= width) return toResizedJpeg(bitmap, width, height);
    const scale = Math.min(1, maxPhotoSize / width);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(height * scale);
    canvas.height = Math.round(width * scale);
    const context = canvas.getContext("2d");
    context?.translate(canvas.width, 0);
    context?.rotate(Math.PI / 2);
    context?.drawImage(bitmap, 0, 0, canvas.height, canvas.width);
    return canvas.toDataURL("image/jpeg", 0.85);
  } finally {
    bitmap.close();
  }
}

// Longer side of the small previews kept with saved encounters and questions. The full photos are
// not stored: the browser's storage holds only a few megabytes.
const thumbnailSize = 240;

/** A small JPEG preview of a photo data URL, for page tabs and chat bubbles. */
export function makeThumbnail(photo: string) {
  return new Promise<string>((resolve) => {
    const image = new Image();
    image.onload = () => resolve(toResizedJpeg(image, image.naturalWidth, image.naturalHeight, thumbnailSize, 0.6));
    image.onerror = () => resolve("");
    image.src = photo;
  });
}
