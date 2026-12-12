import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 1, maxlength: 100 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
  password: { type: String, required: true, select: false },
  avatar: {
    url: { type: String, default: '' },
    publicId: { type: String, default: '' },
  },
  // Invalidates even tokens issued by a login racing with a password change.
  authVersion: { type: Number, default: 0, select: false },
}, {
  timestamps: true,
  toJSON: {
    transform(doc, value) {
      delete value.password;
      delete value.authVersion;
      delete value.__v;
      return value;
    },
  },
});

export const User = mongoose.model('User', userSchema);
