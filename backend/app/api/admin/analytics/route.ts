import { requireAuth } from '@/lib/auth';
import { connectMongo } from '@/lib/mongodb';
import { error, json } from '@/lib/http';
import User from '@/models/User';
import Provider from '@/models/Provider';
import Booking from '@/models/Booking';
import Transaction from '@/models/Transaction';

export async function GET() {
  const auth = await requireAuth();
  if (!auth || auth.role !== 'Admin') return error('Administrator access required', 403);
  await connectMongo();
  const [totalUsers, totalProviders, verifiedProviders, pendingProviders, totalBookings, completedBookings, cancelledBookings, transactionVolume, monthlyBookings, popularServices] =
    await Promise.all([
      User.countDocuments(),
      Provider.countDocuments(),
      Provider.countDocuments({ verificationStatus: 'Approved' }),
      Provider.countDocuments({ verificationStatus: 'Pending' }),
      Booking.countDocuments(),
      Booking.countDocuments({ status: 'Completed' }),
      Booking.countDocuments({ status: 'Cancelled' }),
      Transaction.aggregate([{ $match: { status: 'Successful', type: 'Payment' } }, { $group: { _id: null, total: { $sum: '$amount' } } }]),
      Booking.aggregate([
        { $group: {
          _id: { year: { $year: '$createdAt' }, month: { $month: '$createdAt' } },
          count: { $sum: 1 }
        }},
        { $sort: { '_id.year': 1, '_id.month': 1 } }
      ]),
      Booking.aggregate([
        { $group: { _id: '$service', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 10 },
        { $lookup: { from: 'services', localField: '_id', foreignField: '_id', as: 'service' } },
        { $unwind: '$service' },
        { $project: { name: '$service.name', count: 1 } }
      ])
    ]);
  return json({ success: true, data: {
    totalUsers,
    totalProviders,
    verifiedProviders,
    pendingProviders,
    totalBookings,
    completedBookings,
    cancelledBookings,
    transactionVolume: transactionVolume[0]?.total || 0,
    monthlyBookings,
    popularServices
  } });
}
