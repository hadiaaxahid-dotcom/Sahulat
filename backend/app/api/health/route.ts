import { json } from '@/lib/http';

export async function GET() {
  return json({ success: true, status: 'ok', service: 'Sahulat Next.js API' });
}
