import { randomUUID } from 'node:crypto';
import cloudinary from '../config/cloudinary.config.js';
import { env } from '../config/env.config.js';
import { ApiError } from '../utils/ApiError.js';

// Cleanup is best-effort: DB changes stay valid even if the provider is down.
// Log only the server-generated asset ID so an operator can retry deletion.
export async function deleteImage(publicId) {
  if (!publicId) return;
  try {
    if (!env.CLOUDINARY_CLOUD_NAME) throw new Error();
    const result = await cloudinary.uploader.destroy(publicId, {
      resource_type: 'image', invalidate: true, timeout: 15000,
    });
    if (!['ok', 'not found'].includes(result.result)) throw new Error();
  } catch {
    console.error(`Avatar cleanup failed for asset ${publicId}; manual cleanup may be needed`);
  }
}

export async function uploadImage(buffer) {
  if (!env.CLOUDINARY_CLOUD_NAME) {
    throw new ApiError(503, 'Profile photo uploads require Cloudinary configuration');
  }

  const publicId = `ai-customer-support/owner-avatars/${randomUUID()}`;
  try {
    const result = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream({
        public_id: publicId,
        resource_type: 'image',
        allowed_formats: ['jpg', 'png', 'webp'],
        format: 'jpg',
        transformation: [{ width: 512, height: 512, crop: 'limit' }],
        overwrite: false,
        timeout: 15000,
        disable_promise: true,
      }, (error, uploaded) => (error ? reject(error) : resolve(uploaded)));
      stream.on('error', reject);
      stream.end(buffer);
    });
    return { url: result.secure_url, publicId: result.public_id };
  } catch {
    // A timeout may occur after the provider accepted the upload.
    await deleteImage(publicId);
    throw new ApiError(502, 'Profile photo upload failed; please try again');
  }
}
