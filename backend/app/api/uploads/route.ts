import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { connectMongo } from '@/lib/mongodb';
import { getImageKit } from '@/lib/imagekit';
import { error, json, serverError } from '@/lib/http';
import UploadedFile from '@/models/UploadedFile';

export async function POST(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth) return error('Authentication required', 401);
  await connectMongo();
  const body = await request.json();
  if (typeof body.file !== 'string' || !body.fileName || !body.purpose) return error('Base64 file data, file name and purpose are required');
  if (!['profile', 'provider-document', 'provider-portfolio', 'service', 'review'].includes(body.purpose)) {
    return error('Invalid upload purpose');
  }
  if (body.purpose === 'provider-document' && auth.role !== 'Provider') return error('Only providers can upload verification documents', 403);
  try {
    const dataUriMatch = /^data:(image\/(?:jpeg|png|webp)|application\/pdf);base64,([A-Za-z0-9+/=]+)$/.exec(body.file);
    const rawBase64 = dataUriMatch ? dataUriMatch[2] : body.file;
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(rawBase64)) return error('File must be valid base64 data');
    const byteLength = Math.floor(rawBase64.length * 3 / 4) - (rawBase64.endsWith('==') ? 2 : rawBase64.endsWith('=') ? 1 : 0);
    if (byteLength <= 0 || byteLength > 5 * 1024 * 1024) return error('File must be smaller than 5 MB');
    const bytes = Buffer.from(rawBase64, 'base64');
    const detectedType =
      bytes.subarray(0, 5).toString('ascii') === '%PDF-' ? 'application/pdf' :
      bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff ? 'image/jpeg' :
      bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) ? 'image/png' :
      bytes.subarray(0, 4).toString('ascii') === 'RIFF' && bytes.subarray(8, 12).toString('ascii') === 'WEBP' ? 'image/webp' :
      '';
    if (!detectedType) return error('Unsupported file format');
    if (dataUriMatch && dataUriMatch[1] !== detectedType) return error('File content does not match its declared type');
    if (body.purpose !== 'provider-document' && detectedType === 'application/pdf') return error('This upload purpose accepts images only');
    const isPdf = detectedType === 'application/pdf';
    const imagekit = getImageKit();
    const result = await imagekit.files.upload({
      file: rawBase64,
      fileName: body.fileName,
      folder: `sahulat/${body.purpose}`
    });
    const uploaded = await UploadedFile.create({
      owner: auth.id,
      fileId: result.fileId,
      url: result.url,
      name: result.name,
      type: result.fileType || (isPdf ? 'non-image' : 'image'),
      purpose: body.purpose,
      private: body.purpose === 'provider-document'
    });
    return json({ success: true, data: uploaded }, 201);
  } catch (caught) {
    return serverError(caught, 'file upload');
  }
}

export async function DELETE(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth) return error('Authentication required', 401);
  await connectMongo();
  const fileId = request.nextUrl.searchParams.get('fileId');
  if (!fileId) return error('fileId is required');
  const uploaded = await UploadedFile.findOne({ fileId });
  if (!uploaded) return error('Uploaded file not found', 404);
  if (auth.role !== 'Admin' && String(uploaded.owner) !== auth.id) return error('Forbidden', 403);
  try {
    await getImageKit().files.delete(fileId);
    await UploadedFile.deleteOne({ _id: uploaded._id });
    return json({ success: true, message: 'File deleted' });
  } catch (caught) {
    return serverError(caught, 'file deletion');
  }
}
