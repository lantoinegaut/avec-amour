import { NextResponse } from 'next/server';

// Required for static exports
export const dynamic = 'force-static';
export const revalidate = false;

// This API route is not available with static exports
export async function GET() {
  return NextResponse.json(
    { 
      error: 'This API route is not available with static exports. Please use client-side Firebase SDK instead.',
      message: 'For dynamic data, please use the Firebase Web SDK directly in your client components.'
    },
    { 
      status: 400,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'public, s-maxage=1, stale-while-revalidate=59'
      }
    }
  );
}
