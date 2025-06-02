// src/app/fiches-clientes/[id]/page.tsx
'use client';

import { Suspense } from 'react';
import ClientDetail from './index';
import Loading from '@/app/loading';

type PageParams = {
  params: {
    id: string;
  };
};

export default function Page({ params }: PageParams) {
  return (
    <Suspense fallback={<Loading />}>
      <ClientDetail params={{ id: params.id }} />
    </Suspense>
  );
}

// This function tells Next.js which paths to pre-render at build time
export async function generateStaticParams() {
  // For static generation, return an empty array to defer rendering to the first request
  // This allows the page to be statically optimized while still supporting dynamic routes
  return [];
}

// Enable dynamic parameters for client-side navigation
export const dynamicParams = true;

// If you need to fetch data on the server for each request:
// export const dynamic = 'force-dynamic';

// If you want to revalidate the page at most every 60 seconds:
// export const revalidate = 60;