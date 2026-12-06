import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { connectMongo } from '@/lib/mongodb';
import { error, json } from '@/lib/http';
import { getAIRequest, getAIResponseText, type AIProvider } from '@/lib/aiProvider';
import Provider from '@/models/Provider';
import Service from '@/models/Service';

export async function POST(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth) return error('Authentication required', 401);
  const body = await request.json();
  const message = typeof body.message === 'string' ? body.message.trim() : '';
  const language = typeof body.language === 'string' ? body.language : 'English';
  if (!message) return error('Message is required');
  if (!process.env.AI_API_KEY) {
    return error('AI assistant is not configured', 503);
  }
  const providerName = (process.env.AI_PROVIDER || 'gemini').toLowerCase();
  if (providerName !== 'gemini' && providerName !== 'openai') {
    return error('AI provider must be gemini or openai', 503);
  }
  const provider = providerName as AIProvider;
  const model = process.env.AI_MODEL || (provider === 'gemini' ? 'gemini-3.5-flash-lite' : 'gpt-4o-mini');
  await connectMongo();
  const [services, providers] = await Promise.all([
    Service.find({ active: true }).populate('category', 'name').limit(20),
    Provider.find({ verificationStatus: 'Approved' }).select('displayName experience startingPrice skills averageRating reviewCount location').limit(20)
  ]);
  const records = {
    services: services.map((item) => ({
      name: item.name,
      price: item.price,
      location: item.location,
      category: (item.category as any)?.name
    })),
    providers: providers.map((item) => ({
      name: item.displayName,
      experience: item.experience,
      startingPrice: item.startingPrice,
      skills: item.skills,
      averageRating: item.averageRating,
      reviewCount: item.reviewCount,
      location: item.location
    }))
  };
  const systemPrompt = `You are Sahulat AI. Respond in ${language} and only use these MongoDB records. Never invent prices, ratings or availability:\n${JSON.stringify(records)}`;
  const aiRequest = getAIRequest(provider, model, process.env.AI_API_KEY, systemPrompt, message);
  const response = await fetch(aiRequest.url, {
    method: 'POST',
    headers: aiRequest.headers,
    body: JSON.stringify(aiRequest.body)
  });
  if (!response.ok) {
    console.error(`Sahulat AI provider rejected request: ${provider} HTTP ${response.status}`);
    return error(`AI provider rejected the request (HTTP ${response.status}). Check AI_PROVIDER, AI_MODEL, key access, and quota.`, 502);
  }
  const result: unknown = await response.json();
  return json({ success: true, data: { message: getAIResponseText(provider, result) } });
}
