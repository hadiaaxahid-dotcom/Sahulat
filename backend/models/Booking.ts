import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  provider: { type: mongoose.Schema.Types.ObjectId, ref: 'Provider', required: true, index: true },
  service: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', required: true },
  date: { type: Date, required: true, index: true },
  time: { type: String, required: true, match: /^\d{2}:\d{2}$/ },
  startAt: { type: Date, required: true, index: true },
  endAt: { type: Date, required: true },
  address: { type: String, required: true, select: false },
  details: { type: String, maxlength: 3000, default: '' },
  emergency: { type: Boolean, default: false, index: true },
  priority: { type: String, enum: ['Normal', 'Priority'], default: 'Normal' },
  amount: { type: Number, required: true, min: 0 },
  status: { type: String, enum: ['Pending', 'Accepted', 'Rejected', 'Provider on the way', 'In progress', 'Completed', 'Cancelled'], default: 'Pending', index: true },
  trackingNumber: { type: String, required: true, unique: true, index: true },
  publicTrackingId: { type: String, required: true, unique: true, select: false, index: true },
  statusHistory: [{
    previousStatus: { type: String, required: true },
    newStatus: { type: String, required: true },
    changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    note: { type: String, maxlength: 500, default: '' },
    changedAt: { type: Date, default: Date.now }
  }]
}, { timestamps: true });

schema.index({ provider: 1, date: 1, status: 1 });
schema.index({ provider: 1, startAt: 1, endAt: 1, status: 1 });
schema.index(
  { provider: 1, date: 1, time: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: ['Pending', 'Accepted', 'Provider on the way', 'In progress'] }
    }
  }
);

export default mongoose.models.Booking || mongoose.model('Booking', schema);
