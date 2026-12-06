import { NextRequest } from 'next/server';
import { connectMongo } from '@/lib/mongodb';
import { requireAuth } from '@/lib/auth';
import { error, json } from '@/lib/http';
import Booking from '@/models/Booking';
import Provider from '@/models/Provider';
import Transaction from '@/models/Transaction';
import { createNotification } from '@/lib/notifications';
import { emitUserEvent } from '@/lib/socket';
import { bookingTransitions, canTransitionBooking } from '@/lib/bookingRules';

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth();
  if (!auth) return error('Authentication required', 401);
  await connectMongo();
  const { id } = await context.params;
  const { status, note = '' } = await request.json();
  if (!Object.hasOwn(bookingTransitions, status)) return error('Invalid booking status');
  const provider = await Provider.findOne({ user: auth.id });
  const filter: Record<string, unknown> = { _id: id };
  if (auth.role === 'Provider') {
    if (!provider) return error('Provider profile not found', 403);
    filter.provider = provider._id;
  }
  if (auth.role === 'Customer') filter.customer = auth.id;
  const booking = await Booking.findOne(filter);
  if (!booking) return error('Booking not found', 404);
  if (auth.role === 'Customer' && status !== 'Cancelled') return error('Customers may only cancel eligible bookings', 403);
  if (!canTransitionBooking(booking.status, status)) return error(`Status cannot change from ${booking.status} to ${status}`, 400);
  if (auth.role === 'Customer' && !['Pending', 'Accepted'].includes(booking.status)) {
    return error('This booking can no longer be cancelled', 400);
  }
  if (auth.role === 'Customer' && status === 'Cancelled' && await Transaction.exists({
    booking: booking._id,
    user: auth.id,
    type: 'Payment',
    status: 'Successful'
  })) {
    return error('Paid bookings cannot be cancelled. Please contact Sahulat support.', 400);
  }
  const previousStatus = booking.status;
  booking.status = status;
  booking.statusHistory.push({
    previousStatus,
    newStatus: status,
    changedBy: auth.id,
    note: typeof note === 'string' ? note.slice(0, 500) : '',
    changedAt: new Date()
  });
  await booking.save();
  let notificationUser: unknown = booking.customer;
  if (auth.role === 'Customer') {
    const bookingProvider = await Provider.findById(booking.provider);
    notificationUser = bookingProvider?.user;
  }
  if (!notificationUser) return error('Booking recipient is unavailable', 500);
  await createNotification({
    user: notificationUser,
    title: 'Booking status updated',
    message: `Booking ${booking.trackingNumber} is now ${status}.`,
    type: 'booking-status',
    booking: booking._id
  });
  emitUserEvent(String(notificationUser), 'booking:statusUpdated', {
    bookingId: String(booking._id),
    trackingNumber: booking.trackingNumber,
    status: booking.status,
    statusHistory: booking.statusHistory
  });
  const lifecycleEvent: Record<string, string> = {
    Accepted: 'booking:accepted',
    Completed: 'booking:completed',
    Cancelled: 'booking:cancelled'
  };
  if (lifecycleEvent[status]) {
    emitUserEvent(String(notificationUser), lifecycleEvent[status], {
      bookingId: String(booking._id),
      trackingNumber: booking.trackingNumber,
      status
    });
  }
  return json({ success: true, data: booking });
}
