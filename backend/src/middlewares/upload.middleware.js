import multer from 'multer';
import { fileTypeFromBuffer } from 'file-type';
import { ApiError } from '../utils/ApiError.js';

const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];

export const uploadAvatar = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024, files: 1, fields: 0, parts: 2 },
  fileFilter(req, file, callback) {
    if (!allowedTypes.includes(file.mimetype)) {
      return callback(new ApiError(415, 'Avatar must be a JPEG, PNG, or WebP image'));
    }
    callback(null, true);
  },
}).single('avatar');

export async function validateAvatar(req, res, next) {
  if (!req.file) throw new ApiError(400, 'An avatar file is required');

  let detected;
  try {
    detected = await fileTypeFromBuffer(req.file.buffer);
  } catch {
    throw new ApiError(415, 'Invalid image contents');
  }

  if (!detected || !allowedTypes.includes(detected.mime) || detected.mime !== req.file.mimetype) {
    throw new ApiError(415, 'Image contents must match the declared JPEG, PNG, or WebP type');
  }
  next();
}
