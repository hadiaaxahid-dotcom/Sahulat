import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  provider: { type: mongoose.Schema.Types.ObjectId, ref: 'Provider', required: true }
}, { timestamps: true });

schema.index({ customer: 1, provider: 1 }, { unique: true });

export default mongoose.models.Favourite || mongoose.model('Favourite', schema);
