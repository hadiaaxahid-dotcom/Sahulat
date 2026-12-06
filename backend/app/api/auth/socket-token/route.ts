import jwt from 'jsonwebtoken';
import { requireAuth } from '@/lib/auth';
import { error, json } from '@/lib/http';

export async function GET() {
  const auth = await requireAuth();
  if (!auth) return error('Authentication required', 401);
  if (!process.env.JWT_SECRET) return error('JWT_SECRET is not configured', 503);
  const token = jwt.sign({ id: auth.id, role: auth.role }, process.env.JWT_SECRET, { expiresIn: '5m' });
  return json({ success: true, data: { token } });
}
