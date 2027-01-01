import { Hono } from 'hono';
import {
  createRequireStudioAuth,
  type AppBindings,
  type CfAccessAuthOptions,
} from './middleware/cfAccessAuth';
import { securityHeadersMiddleware } from './middleware/securityHeaders';
import { createPublicRoutes } from './routes/publicRoutes';
import { createStudioRoutes } from './routes/studioRoutes';
import { runAvatarSyncJob } from './services/avatarSyncService';
import type { Env } from './types';

export interface AppOptions extends CfAccessAuthOptions {
  externalFetcher?: typeof fetch;
}

export function createApp(options: AppOptions = {}) {
  const app = new Hono<AppBindings>();

  app.use('*', securityHeadersMiddleware);

  app.use('*', async (c, next) => {
    const reqUrl = new URL(c.req.url);
    if (reqUrl.hostname.toLowerCase() === 'www.ths04.id.vn') {
      const target = new URL(c.req.url);
      target.protocol = 'https:';
      target.hostname = 'ths04.id.vn';
      target.port = '';
      target.pathname = target.pathname.replace(/^\/+/, '/');
      return c.redirect(target.toString(), 301);
    }
    await next();
  });

  const studioAuth = createRequireStudioAuth(options);
  app.use('/api/studio', studioAuth);
  app.use('/api/studio/*', studioAuth);

  app.get('/api/studio/health', (c) => {
    return c.json({
      ok: true,
      user: c.get('studioUser') ?? null,
    });
  });

  app.route('/api/studio', createStudioRoutes({ externalFetcher: options.externalFetcher }));
  app.route('/', createPublicRoutes({ externalFetcher: options.externalFetcher }));

  return app;
}

export const app = createApp();

export default {
  fetch: app.fetch,
  scheduled: async (_controller, env, ctx) => {
    ctx.waitUntil(runAvatarSyncJob(env));
  },
} satisfies ExportedHandler<Env>;
