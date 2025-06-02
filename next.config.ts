import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: 'export',
  typescript: {
    ignoreBuildErrors: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  // Handle static generation files
  pageExtensions: ['tsx', 'ts', 'jsx', 'js', 'static.ts'],
  images: {
    unoptimized: true,
    domains: [
      'lh3.googleusercontent.com',
      'firebasestorage.googleapis.com',
    ],
  },
  // Handle dynamic routes
  exportPathMap: async function() {
    return {
      '/': { page: '/' },
      '/fiches-clientes': { page: '/fiches-clientes' },
      '/fiches-clientes/nouveau': { page: '/fiches-clientes/nouveau' },
      '/bons-cadeaux': { page: '/bons-cadeaux' },
      '/finances': { page: '/finances' },
      '/statistiques': { page: '/statistiques' },
    };
  },
  // Handle API routes for development
  async headers() {
    return [
      {
        // Matching all API routes
        source: "/api/:path*",
        headers: [
          { key: "Access-Control-Allow-Credentials", value: "true" },
          { key: "Access-Control-Allow-Origin", value: "*" },
          { key: "Access-Control-Allow-Methods", value: "GET,DELETE,PATCH,POST,PUT" },
          { key: "Access-Control-Allow-Headers", value: "X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version" },
        ]
      }
    ]
  }
};

export default nextConfig;
