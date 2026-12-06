import { NextRequest } from 'next/server';
import { connectMongo } from '@/lib/mongodb';
import { requireAuth } from '@/lib/auth';
import { error, json } from '@/lib/http';
import Booking from '@/models/Booking';
import Provider from '@/models/Provider';

export async function GET(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth();
  if (!auth) return error('Authentication required', 401);
  await connectMongo();
  const { id } = await context.params;
  const provider = await Provider.findOne({ user: auth.id });
  const filter: Record<string, unknown> = { _id: id };
  if (auth.role === 'Customer') filter.customer = auth.id;
  if (auth.role === 'Provider') filter.provider = provider?._id;
  const booking = await Booking.findOne(filter).populate('service', 'name category price').populate('provider', 'displayName');
  if (!booking) return error('Booking not found', 404);
  return json({ success: true, data: booking });
}
