import { loadEnv, type Connect, type Plugin } from 'vite';

type Handler = (request: Request) => Promise<Response>;

async function toRequest(req: Connect.IncomingMessage): Promise<Request> {
  const { method = 'GET' } = req;
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (value !== undefined) headers.set(key, Array.isArray(value) ? value.join(', ') : value);
  }
  return new Request(`http://${req.headers.host ?? 'localhost'}${req.originalUrl ?? '/'}`, {
    method,
    headers,
    body: method === 'GET' || method === 'HEAD' ? undefined : Buffer.concat(chunks)
  });
}

const FUNCTIONS = [
  'account',
  'city-preview',
  'contact',
  'news',
  'push-check',
  'rain-map',
  'rain-tile',
  'send-emails',
  'space-weather',
  'unsubscribe'
];

/** Runs the functions the app calls under `npm run dev`, where there's no Vercel to serve them. */
export function devApiPlugin(): Plugin {
  return {
    name: 'skyhood-dev-api',
    apply: 'serve',
    configureServer(server) {
      const env = loadEnv(server.config.mode, server.config.envDir || server.config.root, [
        'RESEND_',
        'CONTACT_',
        'SUPABASE_SECRET_KEY',
        'PUSH_CHECK_SECRET',
        'VAPID_',
        'VITE_VAPID_',
        'VITE_SUPABASE_'
      ]);
      for (const [key, value] of Object.entries(env)) process.env[key] ??= value;

      for (const name of FUNCTIONS) {
        server.middlewares.use(`/api/${name}`, (req, res, next) => {
          const handle = async () => {
            const handlers = (await server.ssrLoadModule(`/api/${name}.ts`)) as Partial<
              Record<string, Handler>
            >;
            const handler = handlers[req.method ?? 'GET'];
            if (!handler) {
              res.writeHead(405).end();
              return;
            }
            const response = await handler(await toRequest(req));
            res.writeHead(response.status, Object.fromEntries(response.headers));
            res.end(Buffer.from(await response.arrayBuffer()));
          };
          handle().catch((error: unknown) => {
            // The browser cancelled the request, as it does with map tiles: nobody waits for it.
            if (!req.socket.destroyed) next(error);
          });
        });
      }
    }
  };
}
