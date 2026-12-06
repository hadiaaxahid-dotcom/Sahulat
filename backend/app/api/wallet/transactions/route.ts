import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { connectMongo } from '@/lib/mongodb';
import { error, json } from '@/lib/http';
import Transaction from '@/models/Transaction';
import Wallet from '@/models/Wallet';
import Booking from '@/models/Booking';
import Notification from '@/models/Notification';
import User from '@/models/User';
import mongoose from 'mongoose';
import { randomUUID } from 'crypto';
import { emitUserEvent } from '@/lib/socket';

export async function GET() {
  const auth = await requireAuth();
  if (!auth) return error('Authentication required', 401);
  await connectMongo();
  const transactions = await Transaction.find({ user: auth.id }).sort({ createdAt: -1 });
  return json({ success: true, data: transactions });
}

export async function POST(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth) return error('Authentication required', 401);
  await connectMongo();
  const body = await request.json();
  if (body.type === 'deposit') {
    if (auth.role !== 'Admin') return error('Only an administrator can add simulated funds', 403);
    const amount = Number(body.amount);
    if (!Number.isFinite(amount) || amount <= 0) return error('Deposit amount must be positive');
    if (typeof body.userId !== 'string' || !mongoose.Types.ObjectId.isValid(body.userId)) {
      return error('A valid customer user ID is required');
    }
    const customer = await User.findOne({ _id: body.userId, role: 'Customer', isActive: true }).select('_id');
    if (!customer) return error('Active customer not found', 404);
    const wallet = await Wallet.findOneAndUpdate(
      { user: customer._id },
      { $inc: { balance: amount }, $setOnInsert: { user: customer._id } },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );
    const transaction = await Transaction.create({
      wallet: wallet._id,
      user: customer._id,
      type: 'Deposit',
      amount,
      status: 'Successful',
      idempotencyKey: `deposit-${randomUUID()}`
    });
    const notification = await Notification.create({
      user: customer._id,
      title: 'Wallet funds added',
      message: `${amount.toLocaleString('en-PK')} PKR in simulated funds were added to your Sahulat Wallet.`,
      type: 'wallet'
    });
    emitUserEvent(String(customer._id), 'notification:new', notification.toJSON());
    return json({ success: true, data: { balance: wallet.balance, transaction } }, 201);
  }
  if (body.type === 'payment') {
    if (!body.bookingId || !body.idempotencyKey) return error('Booking ID and idempotency key are required');
    const idempotencyKey = `${auth.id}:${String(body.idempotencyKey).slice(0, 180)}`;
    const existing = await Transaction.findOne({ idempotencyKey, user: auth.id });
    if (existing) {
      if (String(existing.booking) !== String(body.bookingId)) return error('Idempotency key was already used for another booking', 409);
      return json({ success: true, data: existing, message: 'Existing payment returned' });
    }
    const booking = await Booking.findOne({ _id: body.bookingId, customer: auth.id });
    if (!booking) return error('Booking not found', 404);
    if (booking.status === 'Cancelled') return error('Cancelled bookings cannot be paid');
    const session = await mongoose.startSession();
    let payment: unknown = null;
    let paymentNotification: unknown = null;
    let createdNew = false;
    try {
      await session.withTransaction(async () => {
        const replay = await Transaction.findOne({ idempotencyKey, user: auth.id }).session(session);
        if (replay) {
          if (String(replay.booking) !== String(body.bookingId)) throw new Error('Idempotency key was already used for another booking');
          payment = replay;
          return;
        }
        const wallet = await Wallet.findOne({ user: auth.id }).session(session);
        if (!wallet) throw new Error('Wallet not found');
        const debit = await Wallet.updateOne(
          { _id: wallet._id, balance: { $gte: booking.amount } },
          { $inc: { balance: -booking.amount } },
          { session }
        );
        if (debit.modifiedCount !== 1) throw new Error('Insufficient wallet balance');
        const [transaction] = await Transaction.create([{
          wallet: wallet._id,
          user: auth.id,
          type: 'Payment',
          amount: booking.amount,
          status: 'Successful',
          booking: booking._id,
          idempotencyKey,
          receiptNumber: `RCPT-${Date.now()}-${booking.trackingNumber}`
        }], { session });
        payment = transaction;
        const [notification] = await Notification.create([{
          user: auth.id,
          title: 'Booking payment successful',
          message: `Payment for booking ${booking.trackingNumber} was successful.`,
          type: 'payment',
          booking: booking._id
        }], { session });
        paymentNotification = notification.toJSON();
        createdNew = true;
      });
      if (paymentNotification) emitUserEvent(auth.id, 'notification:new', paymentNotification);
      return json({ success: true, data: payment }, createdNew ? 201 : 200);
    } catch (caught: unknown) {
      const message = caught instanceof Error ? caught.message : 'Payment failed';
      if (message === 'Insufficient wallet balance') return error(message, 400);
      if (message === 'Wallet not found') return error(message, 404);
      if (message === 'Idempotency key was already used for another booking') return error(message, 409);
      const dbError = caught as { code?: number };
      if (dbError.code === 11000) {
        const replay = await Transaction.findOne({ idempotencyKey, user: auth.id });
        if (replay) return json({ success: true, data: replay, message: 'Existing payment returned' });
        const alreadyPaid = await Transaction.findOne({ booking: booking._id, user: auth.id, type: 'Payment' });
        if (alreadyPaid) return error('This booking has already been paid', 409);
      }
      throw caught;
    } finally {
      await session.endSession();
    }
  }
  return error('Unsupported wallet transaction type');
}
