import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', default: null },
  subject: { type: String, required: true },
  description: { type: String, required: true, maxlength: 3000 },
  status: { type: String, enum: ['Open', 'In review', 'Resolved', 'Closed'], default: 'Open' }
}, { timestamps: true });

export default mongoose.models.Complaint || mongoose.model('Complaint', schema);
