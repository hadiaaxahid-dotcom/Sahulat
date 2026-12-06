import { requireAuth } from '@/lib/auth';
import { connectMongo } from '@/lib/mongodb';
import { error, json } from '@/lib/http';
import Wallet from '@/models/Wallet';
import Transaction from '@/models/Transaction';

export async function GET() {
  const auth = await requireAuth();
  if (!auth) return error('Authentication required', 401);
  await connectMongo();
  let wallet = await Wallet.findOne({ user: auth.id });
  if (!wallet) wallet = await Wallet.create({ user: auth.id, balance: 0 });
  return json({ success: true, data: { balance: wallet.balance } });
}
