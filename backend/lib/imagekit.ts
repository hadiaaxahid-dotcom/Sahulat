import ImageKit from '@imagekit/nodejs';

export function getImageKit() {
  if (!process.env.IMAGEKIT_PUBLIC_KEY || !process.env.IMAGEKIT_PRIVATE_KEY || !process.env.IMAGEKIT_URL_ENDPOINT) {
    throw new Error('ImageKit environment variables are not configured');
  }
  return new ImageKit({ privateKey: process.env.IMAGEKIT_PRIVATE_KEY });
}
