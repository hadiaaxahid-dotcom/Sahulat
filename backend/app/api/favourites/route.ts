import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { connectMongo } from '@/lib/mongodb';
import { error, json } from '@/lib/http';
import Favourite from '@/models/Favourite';

export async function GET() {
  const auth = await requireAuth();
  if (!auth) return error('Authentication required', 401);
  await connectMongo();
  return json({ success: true, data: await Favourite.find({ customer: auth.id }).populate('provider') });
}

export async function POST(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth || auth.role !== 'Customer') return error('Customer account required', 403);
  await connectMongo();
  const { providerId } = await request.json();
  if (!providerId) return error('Provider ID is required');
  const favourite = await Favourite.findOneAndUpdate(
    { customer: auth.id, provider: providerId },
    { customer: auth.id, provider: providerId },
    { upsert: true, new: true }
  );
  return json({ success: true, data: favourite }, 201);
}

export async function DELETE(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth) return error('Authentication required', 401);
  await connectMongo();
  const providerId = request.nextUrl.searchParams.get('providerId');
  await Favourite.findOneAndDelete({ customer: auth.id, provider: providerId });
  return json({ success: true, message: 'Favourite removed' });
}
