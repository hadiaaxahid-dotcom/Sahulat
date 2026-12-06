import crypto from 'crypto';
import { NextRequest } from 'next/server';
import { connectMongo } from '@/lib/mongodb';
import { createToken } from '@/lib/auth';
import { error, json } from '@/lib/http';
import User from '@/models/User';

export async function POST(request: NextRequest) {
  const { token } = await request.json();
  if (typeof token !== 'string' || token.length < 32) return error('Valid verification token is required');
  await connectMongo();
  const hash = crypto.createHash('sha256').update(token).digest('hex');
  const user = await User.findOne({
    emailVerificationTokenHash: hash,
    emailVerificationExpires: { $gt: new Date() }
  }).select('+emailVerificationTokenHash +emailVerificationExpires');
  if (!user) return error('Verification token is invalid or expired', 400);
  user.emailVerified = true;
  user.emailVerificationTokenHash = '';
  user.emailVerificationExpires = undefined;
  await user.save();
  const response = json({ success: true, message: 'Email verified successfully' });
  response.cookies.set('sahulat_token', createToken(user), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 7
  });
  return response;
}
