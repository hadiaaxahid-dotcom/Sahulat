import bcrypt from 'bcryptjs';
import { NextRequest } from 'next/server';
import { connectMongo } from '@/lib/mongodb';
import { createToken } from '@/lib/auth';
import { loginSchema } from '@/lib/validations';
import { error, json, serverError } from '@/lib/http';
import User from '@/models/User';
import { rateLimit } from '@/lib/rateLimit';

export async function POST(request: NextRequest) {
  const limited = rateLimit(request, 'login', 10, 15 * 60 * 1000);
  if (limited) return limited;
  try {
    const parsed = loginSchema.safeParse(await request.json());
    if (!parsed.success) return error('Validation failed', 400);
    await connectMongo();
    const user = await User.findOne({ email: parsed.data.email.toLowerCase() }).select('+password');
    if (!user || !(await bcrypt.compare(parsed.data.password, user.password))) {
      return error('Invalid email or password', 401);
    }
    if (
      process.env.NODE_ENV === 'production' &&
      user.email.endsWith('@sahulat.local') &&
      process.env.ENABLE_DEMO_ACCOUNTS !== 'true'
    ) {
      return error('Demo accounts are disabled', 403);
    }
    if (!user.isActive) return error('Account is suspended', 403);
    if (!user.emailVerified) return error('Verify your email before logging in', 403);
    const response = json({ success: true, data: { id: user._id, name: user.name, email: user.email, role: user.role } });
    response.cookies.set('sahulat_token', createToken(user), {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7
    });
    return response;
  } catch (caught) {
    return serverError(caught, 'login');
  }
}
