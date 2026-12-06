import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  provider: { type: mongoose.Schema.Types.ObjectId, ref: 'Provider', required: true, index: true },
  date: { type: Date, required: true },
  slots: [{ start: { type: String, required: true }, end: { type: String, required: true } }]
}, { timestamps: true });

schema.index({ provider: 1, date: 1 }, { unique: true });

export default mongoose.models.Availability || mongoose.model('Availability', schema);
