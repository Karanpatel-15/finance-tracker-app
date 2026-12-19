import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Finance Tracker',
    short_name: 'Finance',
    description: 'Local budgets and credit card benefits tracker',
    start_url: '/',
    display: 'standalone',
    background_color: '#f6f6f6',
    theme_color: '#3f3fb5',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
  };
}
