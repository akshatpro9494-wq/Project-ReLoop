import {
  deleteObject,
  getDownloadURL,
  getBlob,
  ref,
  uploadBytesResumable,
  type UploadTask,
} from 'firebase/storage';
import { auth, storage } from './firebase';

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export const MAX_RAW_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB raw limit
export const MAX_UPLOADED_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB compressed limit

export interface ProcessedImageResult {
  blob: Blob;
  mimeType: 'image/webp' | 'image/jpeg';
  width: number;
  height: number;
  bytes: number;
  exifStripped: true;
}

/**
 * Re-encodes image onto an HTML5 Canvas to strip EXIF & embedded GPS metadata
 * and compress to <= 1600px max edge without blocking UI interaction.
 */
export async function processAndStripImageExif(file: Blob): Promise<ProcessedImageResult> {
  if (!ALLOWED_IMAGE_MIME_TYPES.has(file.type)) {
    throw new Error(
      `Unsupported image type "${file.type || 'unknown'}". Please upload JPEG, PNG, or WebP.`
    );
  }
  if (file.size > MAX_RAW_IMAGE_BYTES) {
    throw new Error('Image exceeds the 10 MB maximum file size.');
  }

  const bitmap = await createImageBitmap(file);
  try {
    if (bitmap.width * bitmap.height > 48_000_000) {
      throw new Error('Image resolution exceeds 48 megapixels. Choose a smaller photo.');
    }
    const maxEdge = 1600;
    const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
    const targetW = Math.max(1, Math.round(bitmap.width * scale));
    const targetH = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context unavailable for image sanitization.');
    }
    ctx.drawImage(bitmap, 0, 0, targetW, targetH);

    const outputMime: 'image/webp' | 'image/jpeg' = 'image/webp';
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => {
          if (result && result.size > 0) {
            resolve(result);
          } else {
            canvas.toBlob(
              (jpegFallback) => {
                if (jpegFallback) resolve(jpegFallback);
                else reject(new Error('Failed to encode sanitized image.'));
              },
              'image/jpeg',
              0.84
            );
          }
        },
        outputMime,
        0.84
      );
    });

    if (blob.size > MAX_UPLOADED_IMAGE_BYTES) {
      throw new Error('Compressed image still exceeds 5 MB upload ceiling.');
    }

    return {
      blob,
      mimeType: blob.type === 'image/jpeg' ? 'image/jpeg' : 'image/webp',
      width: targetW,
      height: targetH,
      bytes: blob.size,
      exifStripped: true,
    };
  } finally {
    bitmap.close();
  }
}

export interface UploadedImageHandle {
  id: string;
  storagePath: string;
  downloadUrl: string;
  mimeType: string;
  bytes: number;
  persistedInCloud: boolean;
}

export interface UploadController {
  cancel: () => void;
  promise: Promise<UploadedImageHandle>;
}

export function uploadPersistedImage(params: {
  processed: ProcessedImageResult;
  scope: 'listings' | 'collections';
  entityId: string;
  onProgress?: (percent: number) => void;
}): UploadController {
  let activeTask: UploadTask | null = null;
  let cancelled = false;

  const promise = (async () => {
    const currentUser = auth?.currentUser;
    if (!currentUser) {
      throw new Error(
        'Sign in with Google before uploading to persistent cloud object storage.'
      );
    }

    if (!storage) throw new Error('Persistent image storage is not configured.');
    const { processed } = params;
    if (cancelled) {
      throw new Error('Upload cancelled by user.');
    }

    const objectId =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const ext = processed.mimeType === 'image/jpeg' ? 'jpg' : 'webp';
    const storagePath = `${params.scope}/${currentUser.uid}/${params.entityId}/${objectId}.${ext}`;
    const storageRef = ref(storage, storagePath);

    activeTask = uploadBytesResumable(storageRef, processed.blob, {
      contentType: processed.mimeType,
      customMetadata: {
        ownerUid: currentUser.uid,
        exifStripped: 'true',
      },
    });

    const downloadUrl = await new Promise<string>((resolve, reject) => {
      activeTask!.on(
        'state_changed',
        (snapshot) => {
          if (snapshot.totalBytes > 0 && params.onProgress) {
            params.onProgress(
              Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100)
            );
          }
        },
        (error) => {
          const code =
            typeof error === 'object' && error !== null && 'code' in error
              ? String((error as { code: unknown }).code)
              : '';
          if (code === 'storage/canceled') {
            reject(new Error('Upload cancelled.'));
          } else if (code === 'storage/unauthorized' || code === 'storage/unknown') {
            reject(
              new Error(
                'Persistent object storage upload was blocked. Ensure Firebase Storage rules are deployed and billing/bucket policy is active in Firebase Console.'
              )
            );
          } else {
            reject(new Error(error.message || 'Cloud storage upload failed.'));
          }
        },
        async () => {
          try {
            const url = params.scope === 'listings' ? await getDownloadURL(activeTask!.snapshot.ref) : storagePath;
            resolve(url);
          } catch (err) {
            reject(err);
          }
        }
      );
    });

    return {
      id: objectId,
      storagePath,
      downloadUrl,
      mimeType: processed.mimeType,
      bytes: processed.bytes,
      persistedInCloud: true,
    };
  })();

  return {
    cancel: () => {
      cancelled = true;
      activeTask?.cancel();
    },
    promise,
  };
}

export async function deletePersistedImage(storagePath: string): Promise<void> {
  if (!storagePath || !storage) return;
  const storageRef = ref(storage, storagePath);
  await deleteObject(storageRef);
}

export async function readPrivateCollectionPhoto(storagePath: string): Promise<Blob> {
  const uid = auth?.currentUser?.uid;
  if (!storage || !uid || !storagePath.startsWith(`collections/${uid}/`)) {
    throw new Error('This collection photo is available only to its owner.');
  }
  return getBlob(ref(storage, storagePath), MAX_UPLOADED_IMAGE_BYTES);
}
