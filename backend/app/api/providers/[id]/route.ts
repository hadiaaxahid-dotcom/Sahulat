import { NextRequest } from 'next/server';
import { connectMongo } from '@/lib/mongodb';
import { requireAuth } from '@/lib/auth';
import { error, json } from '@/lib/http';
import Provider from '@/models/Provider';
import { createNotification } from '@/lib/notifications';

export async function GET(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  await connectMongo();
  const { id } = await context.params;
  const provider = await Provider.findOne({ _id: id, verificationStatus: 'Approved' })
    .select('displayName profileImage bio experience skills serviceCategories startingPrice location.area averageRating reviewCount verificationStatus')
    .populate('user', 'name profileImage');
  if (!provider) return error('Verified provider not found', 404);
  return json({ success: true, data: provider });
}

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAuth();
  if (!auth) return error('Authentication required', 401);
  await connectMongo();
  const { id } = await context.params;
  const filter: Record<string, unknown> = { _id: id };
  if (auth.role !== 'Admin') filter.user = auth.id;
  const body = await request.json();
  const updates: Record<string, unknown> = {};
  const allowedFields = ['displayName', 'profileImage', 'bio', 'experience', 'skills', 'serviceCategories', 'startingPrice', 'location', 'workingHours', 'portfolio'];
  if (auth.role === 'Admin') allowedFields.push('verificationStatus', 'rejectionReason', 'verificationDocuments');
  for (const field of allowedFields) {
    if (Object.hasOwn(body, field)) updates[field] = body[field];
  }
  const previous = auth.role === 'Admin' && updates.verificationStatus
    ? await Provider.findOne(filter).select('user verificationStatus displayName')
    : null;
  const provider = await Provider.findOneAndUpdate(filter, updates, { new: true, runValidators: true });
  if (!provider) return error('Provider not found or not owned', 404);
  if (
    auth.role === 'Admin' &&
    previous &&
    previous.verificationStatus !== provider.verificationStatus &&
    ['Approved', 'Rejected'].includes(provider.verificationStatus)
  ) {
    const approved = provider.verificationStatus === 'Approved';
    await createNotification({
      user: provider.user,
      title: approved ? 'Provider application approved' : 'Provider application rejected',
      message: approved
        ? 'Your provider profile is verified. You can now list services and manage bookings.'
        : 'Your provider application was not approved. Review the admin feedback and submit it again.',
      type: 'provider-verification'
    });
  }
  return json({ success: true, data: provider });
}
