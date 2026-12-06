import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { connectMongo } from '@/lib/mongodb';
import { error, json } from '@/lib/http';
import Complaint from '@/models/Complaint';

export async function GET() {
  const auth = await requireAuth();
  if (!auth) return error('Authentication required', 401);
  await connectMongo();
  const filter: Record<string, unknown> = auth.role === 'Admin' ? {} : { customer: auth.id };
  return json({ success: true, data: await Complaint.find(filter).populate('customer', 'name email').sort({ createdAt: -1 }) });
}

export async function POST(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth || auth.role !== 'Customer') return error('Customer account required', 403);
  await connectMongo();
  const body = await request.json();
  if (!body.subject || !body.description) return error('Subject and description are required');
  const complaint = await Complaint.create({
    customer: auth.id,
    booking: body.bookingId || null,
    subject: body.subject,
    description: body.description
  });
  return json({ success: true, data: complaint }, 201);
}
