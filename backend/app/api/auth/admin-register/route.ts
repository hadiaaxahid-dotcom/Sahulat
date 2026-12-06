import crypto from 'crypto';
import { NextRequest } from 'next/server';
import { connectMongo } from '@/lib/mongodb';
import { createToken } from '@/lib/auth';
import { registerSchema } from '@/lib/validations';
import { error, json, serverError } from '@/lib/http';
import AdminInvite from '@/models/AdminInvite';
import User from '@/models/User';
import Wallet from '@/models/Wallet';
import { rateLimit } from '@/lib/rateLimit';

export async function POST(request: NextRequest) {
  const limited = rateLimit(request, 'admin-register', 3, 60 * 60 * 1000);
  if (limited) return limited;
  try {
    const body = await request.json();
    const parsed = registerSchema.omit({ role: true }).safeParse(body);
    if (!parsed.success || typeof body.inviteCode !== 'string') return error('Valid account details and invite code are required', 400);
    await connectMongo();
    const email = parsed.data.email.toLowerCase();
    if (await User.exists({ email })) return error('Email already registered', 409);
    const codeHash = crypto.createHash('sha256').update(body.inviteCode).digest('hex');
    const invite = await AdminInvite.findOneAndUpdate(
      { codeHash, usedAt: null, expiresAt: { $gt: new Date() } },
      { usedAt: new Date() },
      { new: true }
    );
    if (!invite) return error('Invite code is invalid, expired or already used', 400);
    try {
      const user = await User.create({
        name: parsed.data.name,
        email,
        password: parsed.data.password,
        phone: parsed.data.phone || '',
        role: 'Admin',
        emailVerified: true
      });
      invite.usedBy = user._id;
      await invite.save();
      await Wallet.create({ user: user._id, balance: 0 });
      const response = json({ success: true, data: { id: user._id, name: user.name, email: user.email, role: user.role } }, 201);
      response.cookies.set('sahulat_token', createToken(user), {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60 * 24 * 7
      });
      return response;
    } catch (caught) {
      invite.usedAt = null;
      invite.usedBy = null;
      await invite.save();
      throw caught;
    }
  } catch (caught) {
    return serverError(caught, 'administrator registration');
  }
}
