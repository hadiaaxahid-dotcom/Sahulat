import { NextRequest } from 'next/server';
import { connectMongo } from '@/lib/mongodb';
import { requireAuth } from '@/lib/auth';
import { error, json } from '@/lib/http';
import Provider from '@/models/Provider';
import UploadedFile from '@/models/UploadedFile';
import Category from '@/models/Category';
import User from '@/models/User';
import { createNotification } from '@/lib/notifications';

export async function GET(request: NextRequest) {
  await connectMongo();
  const params = request.nextUrl.searchParams;
  const filter: Record<string, unknown> = { verificationStatus: 'Approved' };
  if (params.get('category')) filter.serviceCategories = params.get('category');
  if (params.get('location')) filter['location.area'] = { $regex: params.get('location')!, $options: 'i' };
  const page = Math.max(Number(params.get('page') || 1), 1);
  const limit = Math.min(Math.max(Number(params.get('limit') || 20), 1), 100);
  const [items, total] = await Promise.all([
    Provider.find(filter)
      .select('displayName profileImage bio experience skills serviceCategories startingPrice location.area averageRating reviewCount verificationStatus')
      .populate('user', 'name profileImage')
      .skip((page - 1) * limit)
      .limit(limit),
    Provider.countDocuments(filter)
  ]);
  return json({ success: true, data: items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
}

export async function POST(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth || auth.role !== 'Provider') return error('Provider account required', 403);
  await connectMongo();
  const body = await request.json();
  if (typeof body.displayName !== 'string' || body.displayName.trim().length < 2) {
    return error('A provider display name is required');
  }
  const existing = await Provider.findOne({ user: auth.id });
  if (existing && existing.verificationStatus !== 'Rejected') {
    return error('A provider application already exists', 409);
  }
  const documentIds: string[] = Array.isArray(body.documentFileIds)
    ? body.documentFileIds.filter((fileId: unknown): fileId is string => typeof fileId === 'string')
    : [];
  if (!documentIds.length) return error('Upload at least one verification document');
  const categoryIds: string[] = [];
  if (Array.isArray(body.serviceCategories)) {
    for (const id of body.serviceCategories) {
      if (typeof id === 'string' && !categoryIds.includes(id)) categoryIds.push(id);
    }
  }
  if (!categoryIds.length) return error('Choose at least one service category');
  const categories = await Category.find({ _id: { $in: categoryIds }, active: true }).select('_id');
  if (categories.length !== categoryIds.length) return error('One or more service categories are invalid', 400);
  const documents = await UploadedFile.find({
    fileId: { $in: documentIds },
    owner: auth.id,
    purpose: 'provider-document'
  }).select('fileId url name');
  if (documents.length !== documentIds.length) return error('One or more verification documents are invalid', 400);
  const application = {
    user: auth.id,
    displayName: body.displayName.trim(),
    bio: typeof body.bio === 'string' ? body.bio.trim() : '',
    experience: Number(body.experience) || 0,
    skills: Array.isArray(body.skills) ? body.skills.filter((skill: unknown): skill is string => typeof skill === 'string').map((skill: string) => skill.trim()).filter(Boolean).slice(0, 20) : [],
    serviceCategories: categoryIds,
    startingPrice: Number(body.startingPrice) || 0,
    location: typeof body.location?.area === 'string' ? { area: body.location.area.trim() } : {},
    workingHours: body.workingHours || {},
    verificationStatus: 'Pending',
    rejectionReason: '',
    verificationDocuments: documents.map((file) => ({
      fileId: file.fileId,
      url: file.url,
      name: file.name
    }))
  };
  const provider = existing
    ? await Provider.findByIdAndUpdate(existing._id, application, { new: true, runValidators: true })
    : await Provider.create(application);
  const admins = await User.find({ role: 'Admin', isActive: true }).select('_id');
  await Promise.all(admins.map((admin) => createNotification({
    user: admin._id,
    title: 'New provider application',
    message: `${provider?.displayName || 'A provider'} submitted documents for review.`,
    type: 'provider-verification'
  })));
  return json({ success: true, data: provider }, existing ? 200 : 201);
}
