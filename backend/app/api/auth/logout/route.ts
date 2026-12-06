import { json } from '@/lib/http';

export async function POST() {
  const response = json({ success: true, message: 'Logged out' });
  response.cookies.set('sahulat_token', '', { httpOnly: true, path: '/', maxAge: 0 });
  return response;
}
