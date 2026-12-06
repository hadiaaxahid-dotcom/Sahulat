import { NextRequest, NextResponse } from 'next/server';

type RateLimitEntry = { count: number; resetAt: number };

declare global {
  var sahulatRateLimits: Map<string, RateLimitEntry> | undefined;
}

const entries = global.sahulatRateLimits || new Map<string, RateLimitEntry>();
global.sahulatRateLimits = entries;

export function rateLimit(
  request: NextRequest,
  scope: string,
  maximum: number,
  windowMs: number
): NextResponse | null {
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  const clientIp = forwarded || request.headers.get('x-real-ip') || 'unknown';
  const key = `${scope}:${clientIp}`;
  const now = Date.now();
  for (const [entryKey, entry] of entries) {
    if (entry.resetAt <= now) entries.delete(entryKey);
  }
  const entry = entries.get(key);
  if (!entry || entry.resetAt <= now) {
    entries.set(key, { count: 1, resetAt: now + windowMs });
    return null;
  }
  if (entry.count >= maximum) {
    return NextResponse.json(
      { success: false, message: 'Too many requests. Please try again later.' },
      { status: 429, headers: { 'Retry-After': String(Math.ceil((entry.resetAt - now) / 1000)) } }
    );
  }
  entry.count += 1;
  return null;
}
