// This file contains the generateStaticParams function for dynamic routes
import { getClientIds } from '@/lib/firebase-admin-ssr';

// Fetch client IDs from Firestore at build time
export async function generateStaticParams() {
  if (process.env.NODE_ENV !== 'production') {
    // In development, return an empty array to avoid Firestore access
    return [];
  }

  try {
    const clientIds = await getClientIds();
    return clientIds.map(({ id }) => ({
      id,
    }));
  } catch (error) {
    console.error('Error in generateStaticParams:', error);
    return [];
  }
}
