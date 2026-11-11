// Photos taken or chosen by the learner, prepared for the AI and for the saved history.

import { translateNow } from "./preferences";

// Longer side of a photo in pixels. Phone photos are scaled down to this before use,
// which keeps them small and cheap to send to the AI while the text stays readable.
const maxPhotoSize = 1600;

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
