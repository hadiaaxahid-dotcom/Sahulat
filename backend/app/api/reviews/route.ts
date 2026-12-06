import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { connectMongo } from '@/lib/mongodb';
import { error, json } from '@/lib/http';
import Booking from '@/models/Booking';
import Review from '@/models/Review';
import Provider from '@/models/Provider';

export async function GET(request: NextRequest) {
  await connectMongo();
  const providerId = request.nextUrl.searchParams.get('providerId');
  const filter: Record<string, unknown> = {};
  if (providerId) filter.provider = providerId;
  const reviews = await Review.find(filter).populate('customer', 'name profileImage').sort({ createdAt: -1 });
  return json({ success: true, data: reviews });
}

export async function POST(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth || auth.role !== 'Customer') return error('Customer account required', 403);
  await connectMongo();
  const body = await request.json();
  if (!body.bookingId || !Number.isInteger(body.rating) || body.rating < 1 || body.rating > 5) {
    return error('Booking ID and rating from 1 to 5 are required');
  }
  const booking = await Booking.findOne({ _id: body.bookingId, customer: auth.id, status: 'Completed' });
  if (!booking) return error('Only completed bookings owned by you can be reviewed', 400);
  if (await Review.exists({ booking: booking._id })) return error('This booking has already been reviewed', 409);
  const review = await Review.create({
    booking: booking._id,
    customer: auth.id,
    provider: booking.provider,
    rating: body.rating,
    comment: body.comment || '',
    images: body.images || []
  });
  const summary = await Review.aggregate([
    { $match: { provider: booking.provider } },
    { $group: { _id: '$provider', averageRating: { $avg: '$rating' }, reviewCount: { $sum: 1 } } }
  ]);
  if (summary[0]) {
    await Provider.findByIdAndUpdate(booking.provider, {
      averageRating: Number(summary[0].averageRating.toFixed(2)),
      reviewCount: summary[0].reviewCount
    });
  }
  return json({ success: true, data: review }, 201);
}
