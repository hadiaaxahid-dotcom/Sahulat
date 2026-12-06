import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  balance: { type: Number, required: true, min: 0, default: 0 }
}, { timestamps: true });

export default mongoose.models.Wallet || mongoose.model('Wallet', schema);
