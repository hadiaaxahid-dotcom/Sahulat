import { NextRequest } from 'next/server';
import { connectMongo } from '@/lib/mongodb';
import { requireAuth } from '@/lib/auth';
import { error, json } from '@/lib/http';
import Service from '@/models/Service';
import Provider from '@/models/Provider';
import Category from '@/models/Category';

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const mine = params.get('mine') === 'true';
  const includeInactive = params.get('includeInactive') === 'true';
  const auth = mine || includeInactive ? await requireAuth() : null;
  if ((mine || includeInactive) && (!auth || (auth.role !== 'Provider' && auth.role !== 'Admin'))) {
    return error('Provider or administrator access required', 403);
  }
  await connectMongo();
  const page = Math.max(Number(params.get('page') || 1), 1);
  const limit = Math.min(Math.max(Number(params.get('limit') || 20), 1), 100);
  const filter: Record<string, unknown> = {};
  if (auth?.role === 'Provider') {
    const provider = await Provider.findOne({ user: auth.id });
    if (!provider) return error('Provider profile not found', 404);
    filter.provider = provider._id;
    filter.active = true;
  } else if (auth?.role === 'Admin') {
    if (params.get('providerId')) filter.provider = params.get('providerId');
    if (!includeInactive) filter.active = true;
  } else {
    filter.active = true;
    filter.provider = { $in: await Provider.distinct('_id', { verificationStatus: 'Approved' }) };
  }
  if (params.get('category')) filter.category = params.get('category');
  if (params.get('location')) filter.location = { $regex: params.get('location')!.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
  if (params.get('search')) filter.$text = { $search: params.get('search')! };
  if (params.get('minPrice') || params.get('maxPrice')) {
    filter.price = {};
    if (params.get('minPrice')) (filter.price as Record<string, number>).$gte = Number(params.get('minPrice'));
    if (params.get('maxPrice')) (filter.price as Record<string, number>).$lte = Number(params.get('maxPrice'));
  }
  const [items, total] = await Promise.all([
    Service.find(filter)
      .populate({ path: 'provider', select: 'displayName profileImage bio experience skills serviceCategories startingPrice location.area averageRating reviewCount verificationStatus' })
      .populate('category', 'name nameUrdu icon')
      .skip((page - 1) * limit)
      .limit(limit),
    Service.countDocuments(filter)
  ]);
  return json({ success: true, data: items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
}

export async function POST(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth || (auth.role !== 'Provider' && auth.role !== 'Admin')) return error('Provider access required', 403);
  await connectMongo();
  const body = await request.json();
  const provider = await Provider.findOne({ user: auth.id, verificationStatus: 'Approved' });
  if (!provider && auth.role === 'Provider') return error('Approved provider account required', 403);
  if (
    typeof body.name !== 'string' ||
    typeof body.description !== 'string' ||
    typeof body.category !== 'string' ||
    typeof body.price !== 'number' ||
    !Number.isFinite(body.price) ||
    body.price < 0 ||
    typeof body.estimatedDurationMinutes !== 'number' ||
    !Number.isInteger(body.estimatedDurationMinutes) ||
    body.estimatedDurationMinutes < 1
  ) {
    return error('Name, description, category, price and duration are required');
  }
  if (!(await Category.exists({ _id: body.category }))) return error('Category not found', 404);
  const targetProvider = auth.role === 'Admin'
    ? await Provider.findOne({ _id: body.providerId, verificationStatus: 'Approved' })
    : provider;
  if (!targetProvider) return error('Approved service provider not found', 404);
  const service = await Service.create({
    name: body.name,
    nameUrdu: body.nameUrdu || '',
    description: body.description,
    descriptionUrdu: body.descriptionUrdu || '',
    category: body.category,
    provider: targetProvider._id,
    price: body.price,
    estimatedDurationMinutes: body.estimatedDurationMinutes,
    image: body.image || '',
    location: body.location || '',
    featured: auth.role === 'Admin' ? Boolean(body.featured) : false
  });
  return json({ success: true, data: service }, 201);
}
