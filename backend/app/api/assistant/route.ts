import { NextRequest } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { connectMongo } from '@/lib/mongodb';
import { error, json } from '@/lib/http';
import { getAIRequest, getAIResponseText, type AIProvider } from '@/lib/aiProvider';
import '@/models/Category';
import Provider from '@/models/Provider';
import Service from '@/models/Service';

export async function POST(request: NextRequest) {
  let stage: 'session' | 'database' | 'AI provider' = 'session';
  try {
    const auth = await requireAuth();
    if (!auth) return error('Authentication required', 401);

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return error('Request body must be valid JSON');
    }
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return error('Request body is invalid');
    }

    const message = 'message' in body && typeof body.message === 'string' ? body.message.trim() : '';
    const language = 'language' in body && typeof body.language === 'string' ? body.language : 'English';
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
    stage = 'database';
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
    stage = 'AI provider';
    const response = await fetch(aiRequest.url, {
      method: 'POST',
      headers: aiRequest.headers,
      body: JSON.stringify(aiRequest.body)
    });
    const responseText = await response.text();
    if (!response.ok) {
      console.error(`Sahulat AI provider rejected request: ${provider} HTTP ${response.status}`);
      return error(`AI provider rejected the request (HTTP ${response.status}). Check AI_PROVIDER, AI_MODEL, key access, and quota.`, 502);
    }
    if (!responseText.trim()) {
      console.error(`Sahulat AI provider returned an empty response: ${provider}`);
      return error('AI provider returned an empty response. Check the configured model and key access.', 502);
    }

    let result: unknown;
    try {
      result = JSON.parse(responseText);
    } catch {
      console.error(`Sahulat AI provider returned invalid JSON: ${provider}`);
      return error('AI provider returned an invalid response. Check the configured model and key access.', 502);
    }
    const answer = getAIResponseText(provider, result).trim();
    if (!answer) {
      console.error(`Sahulat AI provider returned no answer text: ${provider}`);
      return error('AI provider returned no answer. Check the configured model and key access.', 502);
    }
    return json({ success: true, data: { message: answer } });
  } catch (caught) {
    console.error(`Sahulat assistant failed during ${stage}`, caught);
    if (stage === 'session') {
      return error('Could not verify your session. Sign in again; if this persists, check database connectivity.', 503);
    }
    if (stage === 'database') {
      return error('Could not load service/provider data. Check MONGODB_URI and MongoDB Atlas access.', 503);
    }
    return error('Could not reach the AI provider. Check backend logs and AI model/key configuration.', 502);
  }
}
