import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  codeHash: { type: String, required: true, unique: true, index: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  usedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  usedAt: { type: Date, default: null },
  expiresAt: { type: Date, required: true, index: true }
}, { timestamps: true });

export default mongoose.models.AdminInvite || mongoose.model('AdminInvite', schema);
