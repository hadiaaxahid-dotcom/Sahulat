import type { NextConfig } from 'next';

const backendUrl = process.env.NODE_ENV === 'development' && !process.env.VERCEL
  ? (process.env.BACKEND_API_URL || 'http://localhost:5000').replace(/\/$/, '')
  : null;

const nextConfig: NextConfig = {
  async rewrites() {
    if (!backendUrl) return [];
    return [{
      source: '/api/:path*',
      destination: `${backendUrl}/api/:path*`
    }];
  }
};

export default nextConfig;
