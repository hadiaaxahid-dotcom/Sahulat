import crypto from 'crypto';
import { NextRequest } from 'next/server';
import { connectMongo } from '@/lib/mongodb';
import { requireAuth } from '@/lib/auth';
import { error, json } from '@/lib/http';
import Booking from '@/models/Booking';
import Service from '@/models/Service';
import Provider from '@/models/Provider';
import Availability from '@/models/Availability';
import Counter from '@/models/Counter';
import Transaction from '@/models/Transaction';
import { createNotification } from '@/lib/notifications';
import { emitUserEvent } from '@/lib/socket';
import { parsePakistanDateTime } from '@/lib/bookingRules';

export async function GET(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth) return error('Authentication required', 401);
  await connectMongo();
  const params = request.nextUrl.searchParams;
  const filter: Record<string, unknown> = {};
  if (auth.role === 'Customer') filter.customer = auth.id;
  if (auth.role === 'Provider') {
    const provider = await Provider.findOne({ user: auth.id });
    filter.provider = provider?._id;
  }
  if (params.get('status')) filter.status = params.get('status');
  const page = Math.max(Number(params.get('page') || 1), 1);
  const limit = Math.min(Math.max(Number(params.get('limit') || 20), 1), 100);
  const [items, total] = await Promise.all([
    Booking.find(filter).populate('service', 'name category price').populate('provider', 'displayName').skip((page - 1) * limit).limit(limit).sort({ createdAt: -1 }),
    Booking.countDocuments(filter)
  ]);
  const paidTransactions = auth.role === 'Customer' && items.length
    ? await Transaction.find({
      booking: { $in: items.map((booking) => booking._id) },
      user: auth.id,
      type: 'Payment',
      status: 'Successful'
    }).select('booking').lean()
    : [];
  const paidBookingIds = new Set(paidTransactions.map((transaction) => String(transaction.booking)));
  const data = items.map((booking) => ({
    ...booking.toObject(),
    isPaid: paidBookingIds.has(String(booking._id))
  }));
  return json({ success: true, data, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
}

export async function POST(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth || auth.role !== 'Customer') return error('Customer account required', 403);
  await connectMongo();
  const body = await request.json();
  if (!body.serviceId || !body.providerId || !body.date || !body.time || !body.address) {
    return error('Service, provider, date, time and address are required');
  }
  const [service, provider] = await Promise.all([
    Service.findOne({ _id: body.serviceId, active: true }),
    Provider.findOne({ _id: body.providerId, verificationStatus: 'Approved' })
  ]);
  if (!service || !provider) return error('Service or verified provider not found', 404);
  if (String(service.provider) !== String(provider._id)) return error('Provider does not match the service', 400);
  const startAt = parsePakistanDateTime(body.date, body.time);
  if (!startAt || startAt <= new Date()) return error('Choose a valid future date and time', 400);
  const date = new Date(`${body.date}T00:00:00.000Z`);
  const availability = await Availability.findOne({
    provider: provider._id,
    date
  });
  if (!availability) return error('Provider has no availability for this date', 400);
  const selectedSlot = availability.slots.find((slot: { start: string; end: string }) => slot.start === body.time);
  if (!selectedSlot) return error('The requested time is not an available provider slot', 400);
  const [slotHour, slotMinute] = selectedSlot.start.split(':').map(Number);
  const [endHour, endMinute] = selectedSlot.end.split(':').map(Number);
  const slotStart = slotHour * 60 + slotMinute;
  const slotEnd = endHour * 60 + endMinute;
  const duration = Number(service.estimatedDurationMinutes);
  const startMinute = Number(body.time.slice(0, 2)) * 60 + Number(body.time.slice(3, 5));
  if (slotEnd <= slotStart || startMinute + duration > slotEnd) {
    return error('Provider slot is shorter than this service duration', 400);
  }
  const endAt = new Date(startAt.getTime() + duration * 60 * 1000);

  const conflict = await Booking.findOne({
    provider: provider._id,
    startAt: { $lt: endAt },
    endAt: { $gt: startAt },
    status: { $in: ['Pending', 'Accepted', 'Provider on the way', 'In progress'] }
  });
  if (conflict) return error('This appointment slot is already booked', 409);

  const year = Number(body.date.slice(0, 4));
  const counter = await Counter.findOneAndUpdate(
    { _id: `booking-${year}` },
    { $inc: { sequence: 1 } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
  const trackingNumber = `SH-${year}-${String(counter.sequence).padStart(4, '0')}`;
  const publicTrackingId = crypto.randomBytes(32).toString('hex');
  const booking = await Booking.create({
    customer: auth.id,
    provider: provider._id,
    service: service._id,
    date,
    time: body.time,
    startAt,
    endAt,
    address: body.address,
    details: body.details || '',
    emergency: Boolean(body.emergency),
    priority: body.emergency ? 'Priority' : 'Normal',
    amount: service.price,
    status: 'Pending',
    trackingNumber,
    publicTrackingId,
    statusHistory: [{ previousStatus: 'None', newStatus: 'Pending', changedBy: auth.id }]
  });
  await createNotification({
    user: provider.user,
    title: body.emergency ? 'Emergency booking request' : 'New booking request',
    message: `Booking ${trackingNumber} needs your response.`,
    type: 'booking',
    booking: booking._id
  });
  emitUserEvent(String(provider.user), 'booking:new', {
    bookingId: String(booking._id),
    trackingNumber,
    serviceName: service.name,
    date: booking.date,
    time: booking.time,
    priority: booking.priority
  });
  const responseBooking = booking.toObject();
  delete responseBooking.publicTrackingId;
  return json({ success: true, data: responseBooking }, 201);
}
