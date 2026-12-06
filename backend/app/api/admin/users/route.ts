import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { connectMongo } from '@/lib/mongodb';
import { error, json } from '@/lib/http';
import User from '@/models/User';

export async function GET(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth || auth.role !== 'Admin') return error('Administrator access required', 403);
  await connectMongo();
  const params = request.nextUrl.searchParams;
  const filter: Record<string, unknown> = {};
  if (params.get('role')) filter.role = params.get('role');
  if (params.get('search')) filter.$or = [
    { name: { $regex: params.get('search')!, $options: 'i' } },
    { email: { $regex: params.get('search')!, $options: 'i' } }
  ];
  return json({ success: true, data: await User.find(filter).select('-password').sort({ createdAt: -1 }) });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth || auth.role !== 'Admin') return error('Administrator access required', 403);
  await connectMongo();
  const { userId, isActive, suspendedReason } = await request.json();
  if (!userId) return error('User ID is required');
  const user = await User.findByIdAndUpdate(userId, {
    isActive: Boolean(isActive),
    suspendedReason: isActive ? '' : String(suspendedReason || '')
  }, { new: true }).select('-password');
  if (!user) return error('User not found', 404);
  return json({ success: true, data: user });
}
