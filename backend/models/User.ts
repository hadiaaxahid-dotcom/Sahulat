import mongoose, { InferSchemaType } from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
  password: { type: String, required: true, minlength: 8, select: false },
  role: { type: String, enum: ['Customer', 'Provider', 'Admin'], default: 'Customer', index: true },
  phone: { type: String, trim: true, default: '' },
  profileImage: { type: String, default: '' },
  emailVerified: { type: Boolean, default: false },
  emailVerificationTokenHash: { type: String, select: false, default: '' },
  emailVerificationExpires: { type: Date, select: false },
  passwordResetTokenHash: { type: String, select: false, default: '' },
  passwordResetExpires: { type: Date, select: false },
  isActive: { type: Boolean, default: true, index: true },
  suspendedReason: { type: String, default: '' }
}, { timestamps: true });

userSchema.pre('save', async function () {
  if (this.isModified('password')) this.password = await bcrypt.hash(this.password, 12);
});

export type UserDocument = InferSchemaType<typeof userSchema> & {
  comparePassword?: (password: string) => Promise<boolean>;
};

const User = mongoose.models.User || mongoose.model<UserDocument>('User', userSchema);
export default User;
