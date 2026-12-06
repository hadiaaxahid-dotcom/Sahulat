import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
  displayName: { type: String, required: true, trim: true },
  profileImage: { type: String, default: '' },
  bio: { type: String, maxlength: 3000, default: '' },
  experience: { type: Number, min: 0, default: 0 },
  skills: [{ type: String, trim: true }],
  serviceCategories: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Category' }],
  startingPrice: { type: Number, min: 0, default: 0 },
  location: { area: String, address: String },
  workingHours: { type: Map, of: [{ start: String, end: String }], default: {} },
  portfolio: [{ fileId: String, url: String, name: String }],
  verificationStatus: { type: String, enum: ['Pending', 'Approved', 'Rejected', 'Suspended'], default: 'Pending', index: true },
  verificationDocuments: { type: [{ fileId: String, url: String, name: String }], select: false, default: [] },
  rejectionReason: { type: String, default: '' },
  averageRating: { type: Number, min: 0, max: 5, default: 0 },
  reviewCount: { type: Number, min: 0, default: 0 }
}, { timestamps: true });

export default mongoose.models.Provider || mongoose.model('Provider', schema);
