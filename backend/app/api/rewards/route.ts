import crypto from 'crypto';
import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { connectMongo } from '@/lib/mongodb';
import { error, json } from '@/lib/http';
import Reward from '@/models/Reward';
import Booking from '@/models/Booking';
import Wallet from '@/models/Wallet';
import Transaction from '@/models/Transaction';

export async function GET() {
  const auth = await requireAuth();
  if (!auth) return error('Authentication required', 401);
  await connectMongo();
  let reward = await Reward.findOne({ user: auth.id });
  if (!reward) reward = await Reward.create({ user: auth.id, points: 0 });
  return json({ success: true, data: reward });
}

export async function POST(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth) return error('Authentication required', 401);
  await connectMongo();
  const body = await request.json();
  if (body.bookingId) {
    const booking = await Booking.findOne({ _id: body.bookingId, customer: auth.id, status: 'Completed' });
    if (!booking) return error('Eligible completed booking not found', 400);
    const reward = await Reward.findOne({ user: auth.id });
    if (reward?.allocatedBookings.some((id: unknown) => String(id) === String(booking._id))) {
      return error('Points already allocated for this booking', 409);
    }
    const updated = await Reward.findOneAndUpdate(
      { user: auth.id },
      { $addToSet: { allocatedBookings: booking._id }, $inc: { points: 100 } },
      { upsert: true, new: true }
    );
    updated.level = updated.points >= 1000 ? 'Platinum' : updated.points >= 500 ? 'Gold' : updated.points >= 200 ? 'Silver' : 'Bronze';
    await updated.save();
    return json({ success: true, data: updated }, 201);
  }
  if (body.points) {
    const points = Number(body.points);
    if (!Number.isFinite(points) || points <= 0) return error('Points must be positive');
    const reward = await Reward.findOne({ user: auth.id });
    if (!reward || reward.points < points) return error('Insufficient reward points', 400);
    reward.points -= points;
    await reward.save();
    const wallet = await Wallet.findOneAndUpdate({ user: auth.id }, { $inc: { balance: points / 10 } }, { new: true, upsert: true });
    await Transaction.create({
      wallet: wallet._id,
      user: auth.id,
      type: 'Reward redemption',
      amount: points / 10,
      status: 'Successful',
      idempotencyKey: `reward-redemption-${crypto.randomUUID()}`
    });
    return json({ success: true, data: { points: reward.points, walletBalance: wallet.balance } });
  }
  return error('Provide bookingId to earn points or points to redeem');
}
