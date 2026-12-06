import { requireAuth } from '@/lib/auth';
import { connectMongo } from '@/lib/mongodb';
import { error, json } from '@/lib/http';
import Provider from '@/models/Provider';

export async function GET() {
  const auth = await requireAuth();
  if (!auth || auth.role !== 'Provider') return error('Provider account required', 403);
  await connectMongo();
  const provider = await Provider.findOne({ user: auth.id })
    .select('displayName bio experience skills serviceCategories startingPrice location verificationStatus rejectionReason');
  return json({ success: true, data: provider });
}
