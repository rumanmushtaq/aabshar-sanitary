// Photo upload from admin forms: shrunk in the browser, then stored by the uploadImage action.
import { uploadImage } from "@/lib/actions/admin/images";

/** Shrinks a photo in the browser (max 2000px, JPEG) so uploads stay small on mobile data. */
async function shrink(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  const k = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * k);
  canvas.height = Math.round(bmp.height * k);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("encode"))), "image/jpeg", 0.88));
}

/** Uploads a photo and returns its URL (/api/img/<id>). */
export async function uploadPhoto(file: File) {
  const fd = new FormData();
  fd.append("file", await shrink(file), "photo.jpg");
  return uploadImage(fd);
}

/** Option label for a photo path. */
export const photoLabel = (f: string) => (f.startsWith("/api/img/") ? "Uploaded · " + f.slice(9) : f.replace("/img/", ""));
