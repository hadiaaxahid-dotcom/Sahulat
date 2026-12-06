import { NextRequest } from 'next/server';
import { connectMongo } from '@/lib/mongodb';
import { error, json } from '@/lib/http';
import Booking from '@/models/Booking';

export async function GET(_request: NextRequest, context: { params: Promise<{ trackingId: string }> }) {
  await connectMongo();
  const { trackingId } = await context.params;
  const booking = await Booking.findOne({ publicTrackingId: trackingId })
    .select('trackingNumber status statusHistory service')
    .populate('service', 'name');
  if (!booking) return error('Tracking record not found', 404);
  return json({
    success: true,
    data: {
      trackingNumber: booking.trackingNumber,
      serviceName: (booking.service as any)?.name || '',
      status: booking.status,
      statusTimestamps: booking.statusHistory.map((entry: { newStatus: string; changedAt: Date }) => ({
        status: entry.newStatus,
        timestamp: entry.changedAt
      }))
    }
  });
}
