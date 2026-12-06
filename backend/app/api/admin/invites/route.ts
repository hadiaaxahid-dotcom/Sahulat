import crypto from 'crypto';
import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { connectMongo } from '@/lib/mongodb';
import { error, json } from '@/lib/http';
import AdminInvite from '@/models/AdminInvite';

export async function POST(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth || auth.role !== 'Admin') return error('Administrator access required', 403);
  await connectMongo();
  const { expiresAt } = await request.json().catch(() => ({}));
  const parsedExpiry = expiresAt ? new Date(expiresAt) : new Date(Date.now() + 7 * 86400000);
  if (Number.isNaN(parsedExpiry.getTime()) || parsedExpiry <= new Date()) {
    return error('Invite expiry must be a future date');
  }
  const code = crypto.randomBytes(32).toString('base64url');
  await AdminInvite.create({
    codeHash: crypto.createHash('sha256').update(code).digest('hex'),
    createdBy: auth.id,
    expiresAt: parsedExpiry
  });
  return json({ success: true, data: { inviteCode: code } }, 201);
}
