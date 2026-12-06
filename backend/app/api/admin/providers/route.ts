import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { connectMongo } from '@/lib/mongodb';
import { error, json } from '@/lib/http';
import Provider from '@/models/Provider';

export async function GET(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth || auth.role !== 'Admin') return error('Administrator access required', 403);
  await connectMongo();
  const status = request.nextUrl.searchParams.get('status');
  const filter: Record<string, unknown> = {};
  if (status) filter.verificationStatus = status;
  return json({ success: true, data: await Provider.find(filter).select('+verificationDocuments').populate('user', 'name email isActive') });
}
