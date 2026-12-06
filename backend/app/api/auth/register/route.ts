import crypto from 'crypto';
import { NextRequest } from 'next/server';
import { connectMongo } from '@/lib/mongodb';
import { createToken } from '@/lib/auth';
import { registerSchema } from '@/lib/validations';
import { error, json, serverError } from '@/lib/http';
import User from '@/models/User';
import Wallet from '@/models/Wallet';
import { emailIsConfigured, sendAccountEmail } from '@/lib/email';
import { rateLimit } from '@/lib/rateLimit';

export async function POST(request: NextRequest) {
  const limited = rateLimit(request, 'register', 5, 60 * 60 * 1000);
  if (limited) return limited;
  try {
    const body = await request.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) return error('Validation failed', 400, { errors: parsed.error.flatten() });
    await connectMongo();
    const email = parsed.data.email.toLowerCase();
    if (await User.exists({ email })) return error('Email already registered', 409);
    const role = parsed.data.role || 'Customer';
    if (process.env.NODE_ENV === 'production' && !emailIsConfigured()) {
      return error('Email verification is not configured', 503);
    }
    const verificationToken = crypto.randomBytes(32).toString('hex');
    const user = await User.create({
      name: parsed.data.name,
      email,
      password: parsed.data.password,
      role,
      phone: parsed.data.phone || '',
      emailVerificationTokenHash: crypto.createHash('sha256').update(verificationToken).digest('hex'),
      emailVerificationExpires: new Date(Date.now() + 24 * 60 * 60 * 1000)
    });
    await Wallet.create({ user: user._id, balance: 0 });
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
    const delivered = await sendAccountEmail(
      email,
      'Verify your Sahulat account',
      `Verify your account using this link: ${appUrl}/verify-email?token=${verificationToken}`
    );
    const response = json({
      success: true,
      data: { id: user._id, name: user.name, email: user.email, role: user.role },
      message: 'Registration successful. Verify your email before logging in.'
    }, 201);
    if (!delivered && process.env.NODE_ENV !== 'production') {
      response.headers.set('X-Development-Verification-Token', verificationToken);
    }
    return response;
  } catch (caught) {
    return serverError(caught, 'registration');
  }
}
