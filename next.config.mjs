import { networkInterfaces } from 'node:os';

// Dev only: let this machine's own LAN addresses load the dev server (used by `npm run dev:lan`).
const lan = Object.values(networkInterfaces()).flat().filter((n) => n && n.family === 'IPv4' && !n.internal).map((n) => n.address);

/** @type {import('next').NextConfig} */
// NEXT_DIST_DIR lets the e2e build live beside (not on top of) your dev server's .next folder.
const nextConfig = { reactStrictMode: true, distDir: process.env.NEXT_DIST_DIR || '.next', allowedDevOrigins: ['127.0.0.1', ...lan] };
export default nextConfig;
