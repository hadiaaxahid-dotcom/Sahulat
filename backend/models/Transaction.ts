import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  wallet: { type: mongoose.Schema.Types.ObjectId, ref: 'Wallet', required: true, index: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  type: { type: String, enum: ['Deposit', 'Payment', 'Refund', 'Reward redemption'], required: true },
  amount: { type: Number, required: true, min: 0 },
  status: { type: String, enum: ['Pending', 'Successful', 'Failed', 'Refunded'], default: 'Successful' },
  booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', default: null },
  idempotencyKey: { type: String, required: true, unique: true },
  receiptNumber: { type: String, unique: true, sparse: true }
}, { timestamps: true });

schema.index(
  { booking: 1, type: 1 },
  { unique: true, partialFilterExpression: { type: 'Payment' } }
);

export default mongoose.models.Transaction || mongoose.model('Transaction', schema);
