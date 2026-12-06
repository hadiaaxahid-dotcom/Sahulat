import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { connectMongo } from '@/lib/mongodb';
import { error, json } from '@/lib/http';
import '@/models/Provider';
import '@/models/Service';
import '@/models/User';
import Booking from '@/models/Booking';

export async function GET(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth || auth.role !== 'Admin') return error('Administrator access required', 403);
  await connectMongo();
  const params = request.nextUrl.searchParams;
  const filter: Record<string, unknown> = {};
  if (params.get('status')) filter.status = params.get('status');
  return json({ success: true, data: await Booking.find(filter).populate('customer', 'name email').populate('provider', 'displayName').populate('service', 'name category') });
}
