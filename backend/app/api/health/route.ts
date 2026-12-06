import { error, json } from '@/lib/http';
import { connectMongo } from '@/lib/mongodb';

export async function GET() {
  try {
    await connectMongo();
    return json({ success: true, status: 'ok', service: 'Sahulat Next.js API', database: 'connected' });
  } catch (caught) {
    console.error('Sahulat health check database connection failed', caught);
    return error(
      process.env.MONGODB_URI || process.env.MONGO_URI
        ? 'Database connection failed. Check MongoDB Atlas network access and credentials.'
        : 'Database is not configured. Set MONGODB_URI in the backend service environment.',
      503,
      { service: 'Sahulat Next.js API', database: 'disconnected' }
    );
  }
}
