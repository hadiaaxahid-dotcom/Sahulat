import crypto from 'crypto';
import { NextRequest } from 'next/server';
import { connectMongo } from '@/lib/mongodb';
import { error, json } from '@/lib/http';
import User from '@/models/User';

export async function POST(request: NextRequest) {
  const { token, password } = await request.json();
  if (!token || !password || String(password).length < 8) return error('A valid token and new password are required', 400);
  await connectMongo();
  const hash = crypto.createHash('sha256').update(String(token)).digest('hex');
  const user = await User.findOne({
    passwordResetTokenHash: hash,
    passwordResetExpires: { $gt: new Date() }
  }).select('+passwordResetTokenHash +passwordResetExpires');
  if (!user) return error('Reset token is invalid or expired', 400);
  user.password = String(password);
  user.passwordResetTokenHash = '';
  user.passwordResetExpires = undefined;
  await user.save();
  return json({ success: true, message: 'Password reset successfully' });
}
