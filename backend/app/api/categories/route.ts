import { NextRequest } from 'next/server';
import { connectMongo } from '@/lib/mongodb';
import { requireAuth } from '@/lib/auth';
import { error, json } from '@/lib/http';
import Category from '@/models/Category';

export async function GET(request: NextRequest) {
  await connectMongo();
  const search = request.nextUrl.searchParams.get('search');
  const filter: Record<string, unknown> = { active: true };
  if (search) filter.name = { $regex: search, $options: 'i' };
  return json({ success: true, data: await Category.find(filter).sort({ name: 1 }) });
}

export async function POST(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth || auth.role !== 'Admin') return error('Administrator access required', 403);
  await connectMongo();
  const body = await request.json();
  if (!body.name) return error('Category name is required');
  const category = await Category.create({ name: body.name, nameUrdu: body.nameUrdu || '', icon: body.icon || '' });
  return json({ success: true, data: category }, 201);
}
