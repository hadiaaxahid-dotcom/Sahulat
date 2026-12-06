import crypto from 'crypto';
import { NextRequest } from 'next/server';
import { connectMongo } from '@/lib/mongodb';
import { json, error } from '@/lib/http';
import User from '@/models/User';
import { emailIsConfigured, sendAccountEmail } from '@/lib/email';
import { rateLimit } from '@/lib/rateLimit';

export async function POST(request: NextRequest) {
  const limited = rateLimit(request, 'forgot-password', 5, 15 * 60 * 1000);
  if (limited) return limited;
  const { email } = await request.json();
  if (!email) return error('Email is required');
  await connectMongo();
  const user = await User.findOne({ email: String(email).toLowerCase() }).select('+passwordResetTokenHash +passwordResetExpires');
  const response = json({ success: true, message: 'If the account exists, password reset instructions will be sent.' });
  if (!user) return response;
  if (process.env.NODE_ENV === 'production' && !emailIsConfigured()) return error('Password reset email is not configured', 503);
  const token = crypto.randomBytes(32).toString('hex');
  user.passwordResetTokenHash = crypto.createHash('sha256').update(token).digest('hex');
  user.passwordResetExpires = new Date(Date.now() + 30 * 60 * 1000);
  await user.save();
  const delivered = await sendAccountEmail(
    user.email,
    'Reset your Sahulat password',
    `Reset your password using this token: ${token}`
  );
  if (!delivered && process.env.NODE_ENV !== 'production') response.headers.set('X-Development-Reset-Token', token);
  return response;
}
