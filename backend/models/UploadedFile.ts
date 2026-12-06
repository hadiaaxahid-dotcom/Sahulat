import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  fileId: { type: String, required: true, unique: true },
  url: { type: String, required: true },
  name: { type: String, required: true },
  type: { type: String, required: true },
  purpose: { type: String, enum: ['profile', 'provider-document', 'provider-portfolio', 'service', 'review'], required: true },
  private: { type: Boolean, default: false }
}, { timestamps: true });

export default mongoose.models.UploadedFile || mongoose.model('UploadedFile', schema);
