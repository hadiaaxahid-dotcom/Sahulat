import { requireAuth } from '@/lib/auth';
import { getImageKit } from '@/lib/imagekit';
import { error, json } from '@/lib/http';

export async function GET() {
  const auth = await requireAuth();
  if (!auth) return error('Authentication required', 401);
  try {
    const imagekit = getImageKit();
    return json({ success: true, data: imagekit.helper.getAuthenticationParameters() });
  } catch (caught) {
    return error(caught instanceof Error ? caught.message : 'ImageKit is not configured', 500);
  }
}
