import { cookies } from 'next/headers';
import jwt from 'jsonwebtoken';
import User from '@/models/User';
import { connectMongo } from './mongodb';

export type AuthUser = {
  id: string;
  role: 'Customer' | 'Provider' | 'Admin';
};

export async function requireAuth(): Promise<AuthUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get('sahulat_token')?.value;
  if (!token || !process.env.JWT_SECRET) return null;
  let decoded: AuthUser;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET) as AuthUser;
  } catch {
    return null;
  }
  await connectMongo();
  const user = await User.findById(decoded.id);
  if (!user || !user.isActive) return null;
  return { id: String(user._id), role: user.role };
}

export function createToken(user: { _id: unknown; role: string }) {
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is not configured');
  return jwt.sign(
    { id: String(user._id), role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: (process.env.JWT_EXPIRES_IN || '7d') as jwt.SignOptions['expiresIn'] }
  );
}
