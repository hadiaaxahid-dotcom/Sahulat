import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  nameUrdu: { type: String, default: '' },
  description: { type: String, required: true, maxlength: 5000 },
  descriptionUrdu: { type: String, maxlength: 5000, default: '' },
  category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
  provider: { type: mongoose.Schema.Types.ObjectId, ref: 'Provider', required: true, index: true },
  price: { type: Number, required: true, min: 0 },
  estimatedDurationMinutes: { type: Number, required: true, min: 1 },
  image: { type: String, default: '' },
  location: { type: String, default: '', index: true },
  featured: { type: Boolean, default: false, index: true },
  active: { type: Boolean, default: true, index: true }
}, { timestamps: true });

schema.index({ name: 'text', description: 'text', location: 'text' });

export default mongoose.models.Service || mongoose.model('Service', schema);
