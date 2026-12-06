import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { connectMongo } from '@/lib/mongodb';
import { error, json } from '@/lib/http';
import Provider from '@/models/Provider';

export async function GET() {
  const auth = await requireAuth();
  if (!auth) return error('Authentication required', 401);
  await connectMongo();
  const filter: Record<string, unknown> = auth.role === 'Admin' ? {} : { user: auth.id };
  return json({
    success: true,
    data: await Provider.find(filter).select('+verificationDocuments').populate('user', 'name email')
  });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth || auth.role !== 'Admin') return error('Administrator access required', 403);
  await connectMongo();
  const { providerId, status, reason } = await request.json();
  if (!providerId || !['Pending', 'Approved', 'Rejected', 'Suspended'].includes(status)) {
    return error('Provider ID and valid verification status are required');
  }
  const provider = await Provider.findByIdAndUpdate(providerId, {
    verificationStatus: status,
    rejectionReason: status === 'Rejected' ? String(reason || '') : ''
  }, { new: true, runValidators: true });
  if (!provider) return error('Provider not found', 404);
  return json({ success: true, data: provider });
}
