import { requireAuth } from '@/lib/auth';
import { connectMongo } from '@/lib/mongodb';
import { json } from '@/lib/http';
import User from '@/models/User';

export async function GET() {
  const auth = await requireAuth();
  if (!auth) return json({ success: true, data: null });
  await connectMongo();
  const user = await User.findById(auth.id).select('-password');
  if (!user) return json({ success: true, data: null });
  return json({ success: true, data: user });
}
