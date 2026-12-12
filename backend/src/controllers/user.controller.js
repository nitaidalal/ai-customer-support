import * as userService from '../services/user.service.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { refreshCookieName, refreshCookieOptions } from '../utils/token.utils.js';

export function getMe(req, res) {
  res.status(200).json(new ApiResponse(200, { user: req.user }, 'Current user retrieved'));
}

export async function updateMe(req, res) {
  const user = await userService.updateUser(req.user._id, req.body);
  res.status(200).json(new ApiResponse(200, { user }, 'Profile updated'));
}

export async function changePassword(req, res) {
  await userService.changePassword(req.user._id, req.body);
  res.clearCookie(refreshCookieName, refreshCookieOptions);
  res.status(200).json(new ApiResponse(200, null, 'Password changed; please log in again'));
}

export async function replaceAvatar(req, res) {
  const user = await userService.replaceAvatar(req.user._id, req.file.buffer);
  res.status(200).json(new ApiResponse(200, { user }, 'Profile photo updated'));
}

export async function removeAvatar(req, res) {
  const user = await userService.removeAvatar(req.user._id);
  res.status(200).json(new ApiResponse(200, { user }, 'Profile photo removed'));
}
