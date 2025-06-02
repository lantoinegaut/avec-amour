// src/app/fiches-clientes/[id]/page.tsx
import ClientPage from './client-page';

type PageParams = {
  params: {
    id: string;
  };
};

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

export default function Page({ params }: PageParams) {
  return <ClientPage params={params} />;
}