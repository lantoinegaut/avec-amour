// src/app/fiches-clientes/[id]/page.tsx
'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import ClientDetail from './index';

type PageParams = {
  params: {
    id: string;
  };
};

export default function Page({ params }: PageParams) {
  // This component will be rendered on the client side
  // and will handle the dynamic data fetching
  return <ClientDetail params={{ id: params.id }} />;
}

// This function generates static params for the dynamic route
export async function generateStaticParams() {
  // In a real app, you might want to fetch this from your database
  // For now, we'll return an empty array and handle dynamic rendering on the client
  return [];
}

export const dynamicParams = true; // Enable dynamic parameters

export const dynamic = 'force-dynamic'; // Force dynamic rendering