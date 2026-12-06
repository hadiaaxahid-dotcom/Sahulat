import { NextRequest } from 'next/server';
import { connectMongo } from '@/lib/mongodb';
import { requireAuth } from '@/lib/auth';
import { error, json } from '@/lib/http';
import Service from '@/models/Service';
import Provider from '@/models/Provider';

export async function GET(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  await connectMongo();
  const { id } = await context.params;
  const service = await Service.findOne({ _id: id, active: true })
    .populate({ path: 'provider', select: 'displayName profileImage bio experience skills serviceCategories startingPrice location.area averageRating reviewCount verificationStatus' })
    .populate('category', 'name nameUrdu icon');
  if (!service) return error('Service not found', 404);
  return json({ success: true, data: service });
}

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth();
  if (!auth || (auth.role !== 'Provider' && auth.role !== 'Admin')) return error('Provider access required', 403);
  await connectMongo();
  const { id } = await context.params;
  const provider = await Provider.findOne({ user: auth.id });
  if (auth.role === 'Provider' && (!provider || provider.verificationStatus !== 'Approved')) {
    return error('Approved provider account required', 403);
  }
  const filter: Record<string, unknown> = { _id: id };
  if (auth.role === 'Provider') filter.provider = provider?._id;
  const body = await request.json();
  const updates: Record<string, unknown> = {};
  const providerFields = ['name', 'nameUrdu', 'description', 'descriptionUrdu', 'category', 'price', 'estimatedDurationMinutes', 'image', 'location'];
  const editableFields = auth.role === 'Admin' ? [...providerFields, 'featured', 'active', 'provider'] : providerFields;
  for (const field of editableFields) {
    if (Object.hasOwn(body, field)) updates[field] = body[field];
  }
  const service = await Service.findOneAndUpdate(filter, updates, { new: true, runValidators: true });
  if (!service) return error('Service not found or not owned', 404);
  return json({ success: true, data: service });
}

export async function DELETE(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth();
  if (!auth || (auth.role !== 'Provider' && auth.role !== 'Admin')) return error('Provider access required', 403);
  await connectMongo();
  const { id } = await context.params;
  const provider = await Provider.findOne({ user: auth.id });
  if (auth.role === 'Provider' && (!provider || provider.verificationStatus !== 'Approved')) {
    return error('Approved provider account required', 403);
  }
  const filter: Record<string, unknown> = { _id: id };
  if (auth.role === 'Provider') filter.provider = provider?._id;
  const service = await Service.findOneAndUpdate(filter, { active: false }, { new: true });
  if (!service) return error('Service not found or not owned', 404);
  return json({ success: true, data: service, message: 'Service deleted' });
}
