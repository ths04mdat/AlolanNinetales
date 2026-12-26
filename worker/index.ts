import { Hono } from 'hono';
import {
  createRequireStudioAuth,
  type AppBindings,
  type CfAccessAuthOptions,
} from './middleware/cfAccessAuth';
import { securityHeadersMiddleware } from './middleware/securityHeaders';
import { publicRoutes } from './routes/publicRoutes';
import type { Env } from './types';

export function createApp(options: CfAccessAuthOptions = {}) {
  const app = new Hono<AppBindings>();

  app.use('*', securityHeadersMiddleware);

  const studioAuth = createRequireStudioAuth(options);
  app.use('/api/studio', studioAuth);
  app.use('/api/studio/*', studioAuth);

  app.get('/api/studio/health', (c) => {
    return c.json({
      ok: true,
      user: c.get('studioUser') ?? null,
    });
  });

  app.route('/', publicRoutes);

  return app;
}

export const app = createApp();

export default {
  fetch: app.fetch,
} satisfies ExportedHandler<Env>;
