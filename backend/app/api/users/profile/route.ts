import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { connectMongo } from '@/lib/mongodb';
import { error, json } from '@/lib/http';
import User from '@/models/User';
import Provider from '@/models/Provider';
import bcrypt from 'bcryptjs';

export async function PATCH(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth) return error('Authentication required', 401);
  await connectMongo();
  const body = await request.json();
  const user = await User.findById(auth.id);
  if (!user) return error('User not found', 404);
  if (typeof body.name === 'string') user.name = body.name.trim();
  if (typeof body.phone === 'string') user.phone = body.phone.trim();
  if (typeof body.profileImage === 'string') user.profileImage = body.profileImage;
  await user.save();
  if (user.role === 'Provider' && typeof body.profileImage === 'string') {
    await Provider.updateOne({ user: user._id }, { $set: { profileImage: body.profileImage } });
  }
  return json({ success: true, data: user });
}

export async function POST(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth) return error('Authentication required', 401);
  await connectMongo();
  const { currentPassword, newPassword } = await request.json();
  if (!newPassword || String(newPassword).length < 8) return error('New password must contain at least 8 characters', 400);
  const user = await User.findById(auth.id).select('+password');
  if (!user || !(await bcrypt.compare(String(currentPassword), user.password))) return error('Current password is incorrect', 400);
  user.password = String(newPassword);
  await user.save();
  return json({ success: true, message: 'Password changed' });
}
