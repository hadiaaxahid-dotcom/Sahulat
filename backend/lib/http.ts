import { NextResponse } from 'next/server';

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status });
}

export function error(message: string, status = 400, extra: Record<string, unknown> = {}) {
  return json({ success: false, message, ...extra }, status);
}

export function serverError(caught: unknown, operation: string) {
  console.error(`Sahulat ${operation} failed`, caught);
  return error('An unexpected server error occurred', 500);
}
