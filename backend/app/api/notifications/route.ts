import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { connectMongo } from '@/lib/mongodb';
import { error, json } from '@/lib/http';
import Notification from '@/models/Notification';

export async function GET(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth) return error('Authentication required', 401);
  await connectMongo();
  if (request.nextUrl.searchParams.get('unreadCount') === 'true') {
    const unreadCount = await Notification.countDocuments({ user: auth.id, read: false });
    return json({ success: true, data: { unreadCount } });
  }
  const page = Math.max(Number(request.nextUrl.searchParams.get('page') || 1), 1);
  const limit = Math.min(Math.max(Number(request.nextUrl.searchParams.get('limit') || 20), 1), 100);
  const filter = { user: auth.id };
  const [items, total] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Notification.countDocuments(filter)
  ]);
  return json({ success: true, data: items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth) return error('Authentication required', 401);
  await connectMongo();
  const { id, readAll } = await request.json();
  if (readAll) {
    await Notification.updateMany({ user: auth.id, read: false }, { read: true });
    return json({ success: true, message: 'All notifications marked as read' });
  }
  if (!id) return error('Notification ID is required');
  const notification = await Notification.findOneAndUpdate({ _id: id, user: auth.id }, { read: true }, { new: true });
  if (!notification) return error('Notification not found', 404);
  return json({ success: true, data: notification });
}
