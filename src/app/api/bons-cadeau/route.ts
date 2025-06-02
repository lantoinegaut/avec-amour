import { NextResponse } from 'next/server';

// This API route is not available with static exports
export async function GET() {
  return NextResponse.json(
    { error: 'This API route is not available with static exports. Please use client-side Firebase SDK instead.' },
    { status: 400 }
  );
}
