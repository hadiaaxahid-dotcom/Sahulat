import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { connectMongo } from '@/lib/mongodb';
import { error, json } from '@/lib/http';
import Provider from '@/models/Provider';
import Availability from '@/models/Availability';

export async function GET(request: NextRequest) {
  await connectMongo();
  const params = request.nextUrl.searchParams;
  const providerId = params.get('providerId');
  let provider;
  if (providerId) {
    provider = await Provider.findOne({ _id: providerId, verificationStatus: 'Approved' });
  } else {
    const auth = await requireAuth();
    if (!auth || auth.role !== 'Provider') return error('A providerId is required', 400);
    provider = await Provider.findOne({ user: auth.id, verificationStatus: 'Approved' });
  }
  if (!provider) return error('Verified provider not found', 404);
  const date = params.get('date');
  const filter: Record<string, unknown> = { provider: provider._id };
  if (date) {
    const parsedDate = new Date(`${date}T00:00:00.000Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) {
      return error('Date must be a valid YYYY-MM-DD value');
    }
    filter.date = parsedDate;
  }
  return json({ success: true, data: await Availability.find(filter).sort({ date: 1 }) });
}

export async function POST(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth || auth.role !== 'Provider') return error('Provider account required', 403);
  await connectMongo();
  const body = await request.json();
  const provider = await Provider.findOne({ user: auth.id, verificationStatus: 'Approved' });
  if (!provider) return error('Approved provider account required', 403);
  if (typeof body.date !== 'string' || !Array.isArray(body.slots) || body.slots.length > 12) {
    return error('A date and up to 12 availability slots are required');
  }
  const date = new Date(`${body.date}T00:00:00.000Z`);
  const todayInPakistan = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi' }).format(new Date());
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(body.date) ||
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== body.date ||
    body.date < todayInPakistan
  ) {
    return error('Choose a valid date that is today or later');
  }
  const slots = body.slots.map((slot: { start?: unknown; end?: unknown }) => ({
    start: typeof slot.start === 'string' ? slot.start : '',
    end: typeof slot.end === 'string' ? slot.end : ''
  })).sort((left: { start: string }, right: { start: string }) => left.start.localeCompare(right.start));
  for (let index = 0; index < slots.length; index += 1) {
    const slot = slots[index];
    if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(slot.start) || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(slot.end) || slot.start >= slot.end) {
      return error('Each slot must have a valid start time before its end time');
    }
    if (index > 0 && slots[index - 1].end > slot.start) return error('Availability slots cannot overlap');
  }
  if (body.date === todayInPakistan) {
    const nowInPakistan = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Karachi',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23'
    }).format(new Date());
    if (slots.some((slot: { start: string }) => slot.start <= nowInPakistan)) {
      return error('Today’s availability must start in the future');
    }
  }
  const availability = await Availability.findOneAndUpdate(
    { provider: provider._id, date },
    { provider: provider._id, date, slots },
    { upsert: true, new: true, runValidators: true }
  );
  return json({ success: true, data: availability });
}
