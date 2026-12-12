import bcrypt from 'bcrypt';
import { User } from '../models/user.model.js';
import { AuthSession } from '../models/authSession.model.js';
import { ApiError } from '../utils/ApiError.js';
import { uploadImage, deleteImage } from './cloudinary.service.js';

export async function updateUser(userId, { name }) {
  const user = await User.findByIdAndUpdate(userId, { $set: { name } }, { returnDocument: 'after', runValidators: true });
  if (!user) throw new ApiError(404, 'User not found');
  return user;
}

export async function changePassword(userId, { currentPassword, newPassword }) {
  const user = await User.findById(userId).select('+password +authVersion');
  if (!user || !(await bcrypt.compare(currentPassword, user.password))) {
    throw new ApiError(401, 'Current password is incorrect');
  }
  const passwordHash = await bcrypt.hash(newPassword, 12);
  const updated = await User.findOneAndUpdate({ _id: userId, password: user.password }, {
    $set: { password: passwordHash },
    $inc: { authVersion: 1 },
  }, { returnDocument: 'after', runValidators: true });
  if (!updated) throw new ApiError(409, 'Password changed concurrently; please log in again');

  // Version checks invalidate tokens immediately, even if this cleanup fails.
  await AuthSession.deleteMany({ userId, authVersion: { $lte: user.authVersion } });
}

export async function replaceAvatar(userId, buffer) {
  const user = await User.findById(userId);
  if (!user) throw new ApiError(404, 'User not found');

  const uploaded = await uploadImage(buffer);
  let updated;
  try {
    updated = await User.findOneAndUpdate({ _id: userId, 'avatar.publicId': user.avatar.publicId }, {
      $set: { avatar: uploaded },
    }, { returnDocument: 'after', runValidators: true });
  } catch (error) {
    // A network error can hide a successful write. Never delete a possibly live image.
    const current = await User.findById(userId).catch(() => null);
    if (current && current.avatar.publicId !== uploaded.publicId) {
      await deleteImage(uploaded.publicId);
    } else if (!current) {
      console.error(`Avatar update outcome unknown for asset ${uploaded.publicId}; reconcile manually`);
    }
    throw error;
  }

  if (!updated) {
    await deleteImage(uploaded.publicId);
    throw new ApiError(409, 'Profile photo changed concurrently; please retry');
  }
  await deleteImage(user.avatar.publicId);
  return updated;
}

export async function removeAvatar(userId) {
  // Return the previous document so we delete exactly the image detached by this write.
  const previous = await User.findByIdAndUpdate(userId, {
    $set: { avatar: { url: '', publicId: '' } },
  }, { returnDocument: 'before', runValidators: true });
  if (!previous) throw new ApiError(404, 'User not found');
  await deleteImage(previous.avatar.publicId);
  previous.avatar = { url: '', publicId: '' };
  return previous;
}
