// This file contains the generateStaticParams function for dynamic routes

export async function generateStaticParams() {
  // In a real app, you would fetch the list of client IDs from your database
  // For now, we'll return an empty array since these are dynamic pages
  return [];
}

// Or if you know the client IDs in advance, you can return them directly:
// export async function generateStaticParams() {
//   return [
//     { id: 'client1' },
//     { id: 'client2' },
//     // Add more client IDs as needed
//   ];
// }
