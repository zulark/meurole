import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { NextConfig } from 'next';

// O monorepo tem um único .env na raiz; o Next só lê o da própria pasta.
const rootEnvFile = fileURLToPath(new URL('../../.env', import.meta.url));
if (existsSync(rootEnvFile)) process.loadEnvFile(rootEnvFile);

const nextConfig: NextConfig = {
  cacheComponents: true,
  // Em desenvolvimento o Next só hidrata páginas abertas pelo host conhecido; libera o 127.0.0.1 também.
  allowedDevOrigins: ['127.0.0.1'],
  partialPrefetching: true,
  transpilePackages: ['@meurole/brand', '@meurole/api-client'],
  // Fliers ficam no Supabase Storage (bucket público).
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: '**.supabase.co', pathname: '/storage/v1/object/public/**' },
    ],
  },
  experimental: {
    // Upload do flier passa por Server Action; a API também limita a 5 MB.
    serverActions: { bodySizeLimit: '6mb' },
  },
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
};

export default nextConfig;
