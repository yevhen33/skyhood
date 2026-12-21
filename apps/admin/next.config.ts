import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { NextConfig } from 'next';

// One .env.local in the repository root serves every app (see CLAUDE.md); variables already set win.
// Vercel sets real variables and has no such file.
const ROOT_ENV = fileURLToPath(new URL('../../.env.local', import.meta.url));
if (existsSync(ROOT_ENV)) process.loadEnvFile(ROOT_ENV);

// The Content-Security-Policy needs a fresh nonce per request, so it is set in src/proxy.ts.
const SECURITY_HEADERS = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'no-referrer' },
  {
    key: 'Permissions-Policy',
    value: 'geolocation=(), camera=(), microphone=(), payment=(), usb=(), interest-cohort=()'
  },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  // Staff pages are nobody's search result.
  { key: 'X-Robots-Tag', value: 'noindex, nofollow' }
];

const config: NextConfig = {
  poweredByHeader: false,
  // The project's rules live in CLAUDE.md; Next would otherwise write an AGENTS.md on every start
  // (agentRules and experimental.agentUpgrade).
  agentRules: false,
  // Its badge styles itself inline, which our CSP blocks even in development.
  devIndicators: false,
  experimental: { optimizePackageImports: ['@skyhood/ui'], agentUpgrade: false },
  reactStrictMode: true,
  // The design system ships TypeScript sources; this also keeps its barrel from pulling client-only
  // components into server code.
  transpilePackages: ['@skyhood/ui'],
  headers: async () => [{ source: '/(.*)', headers: SECURITY_HEADERS }]
};

export default config;
