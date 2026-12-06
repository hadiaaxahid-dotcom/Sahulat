import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { connectMongo } from '@/lib/mongodb';
import { error, json } from '@/lib/http';
import Booking from '@/models/Booking';
import Transaction from '@/models/Transaction';
import User from '@/models/User';

export async function GET(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth();
  if (!auth || (auth.role !== 'Customer' && auth.role !== 'Admin')) return error('Customer or administrator access required', 403);
  await connectMongo();
  const { id } = await context.params;
  const filter: Record<string, unknown> = { _id: id };
  if (auth.role === 'Customer') filter.customer = auth.id;
  const booking = await Booking.findOne(filter).select('+publicTrackingId').populate('service', 'name category');
  if (!booking) return error('Booking not found', 404);
  const payment = await Transaction.findOne({ booking: booking._id, type: 'Payment', status: 'Successful' });
  if (!payment) return error('Successful booking payment not found', 404);
  const customer = await User.findById(booking.customer).select('name email');
  return json({
    success: true,
    data: {
      receiptNumber: payment.receiptNumber,
      bookingTrackingNumber: booking.trackingNumber,
      publicTrackingUrl: `${process.env.NEXT_PUBLIC_APP_URL || ''}/api/public/track/${booking.publicTrackingId}`,
      customer: customer ? { name: customer.name, email: customer.email } : null,
      service: (booking.service as any)?.name || '',
      amount: payment.amount,
      paymentDate: payment.createdAt,
      paymentStatus: payment.status
    }
  });
}
