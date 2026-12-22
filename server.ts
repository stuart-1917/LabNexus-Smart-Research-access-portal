import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createPortalDatabase, HttpError } from './server/db.ts';

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';
const SESSION_COOKIE = 'optimusprime_session';

const portalDb = createPortalDatabase(process.env.SQLITE_DB_PATH);

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) result[key] = decodeURIComponent(val);
  }
  return result;
}

function extractToken(req: express.Request): string {
  const auth = req.headers.authorization;
  if (auth && typeof auth === 'string') {
    const m = auth.match(/^(?:Token|Bearer)\s+(.+)$/i);
    if (m && m[1].trim()) return m[1].trim();
  }
  const cookies = parseCookies(req.headers.cookie);
  return cookies[SESSION_COOKIE] || '';
}

function setSessionCookie(res: express.Response, token: string): void {
  const maxAgeSec = 7 * 24 * 60 * 60;
  const attrs = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSec}`,
  ];
  if (IS_PROD) attrs.push('Secure');
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function clearSessionCookie(res: express.Response): void {
  const attrs = [
    `${SESSION_COOKIE}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
  ];
  if (IS_PROD) attrs.push('Secure');
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function sendError(res: express.Response, err: unknown): void {
  if (err instanceof HttpError) {
    res.status(err.status).json({
      error: err.message,
      message: err.message,
      code: err.code,
    });
    return;
  }
  console.error('[OptimusPrime API]', err);
  res.status(500).json({
    error: 'An unexpected server error occurred.',
    message: 'An unexpected server error occurred.',
  });
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // ---- Health ----
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, database: 'sqlite', contract: 'optimusprime-rest-v1' });
  });

  // ---- Auth (DRF + Spring compatible endpoints) ----
  app.post('/api/auth/register', (req, res) => {
    try {
      const body = req.body ?? {};
      const { token, user } = portalDb.registerUser({
        username: body.username,
        fullName: body.fullName ?? body.name ?? body.username,
        email: body.email,
        password: body.password,
        role: body.role,
        department: body.department,
      });
      setSessionCookie(res, token);
      res.status(201).json({ token, role: user.role, user });
    } catch (err) {
      sendError(res, err);
    }
  });

  app.post('/api/auth/login', (req, res) => {
    try {
      const body = req.body ?? {};
      const { token, user } = portalDb.loginUser({
        username: body.username ?? body.email,
        password: body.password,
      });
      setSessionCookie(res, token);
      res.json({ token, role: user.role, user });
    } catch (err) {
      sendError(res, err);
    }
  });

  // Non-erroring session probe for SPA boot (avoids console 401 noise for guest visitors)
  app.get('/api/auth/session', (req, res) => {
    try {
      const token = extractToken(req);
      const user = portalDb.getUserByToken(token);
      if (!user) {
        res.json({ authenticated: false, user: null });
        return;
      }
      res.json({ authenticated: true, user });
    } catch (err) {
      sendError(res, err);
    }
  });

  app.get('/api/auth/me', (req, res) => {
    try {
      const token = extractToken(req);
      const user = portalDb.getUserByToken(token);
      if (!user) {
        clearSessionCookie(res);
        res.status(401).json({ error: 'Not authenticated.', message: 'Not authenticated.' });
        return;
      }
      res.json(user);
    } catch (err) {
      sendError(res, err);
    }
  });

  app.post('/api/auth/logout', (req, res) => {
    try {
      const token = extractToken(req);
      if (token) portalDb.revokeToken(token);
      clearSessionCookie(res);
      res.json({ ok: true });
    } catch (err) {
      sendError(res, err);
    }
  });

  // ---- Equipment ----
  app.get('/api/equipment', (req, res) => {
    try {
      const search = typeof req.query.search === 'string' ? req.query.search : undefined;
      const status = typeof req.query.status === 'string' ? req.query.status : undefined;
      const department =
        typeof req.query.department === 'string' ? req.query.department : undefined;
      res.json(portalDb.listEquipment({ search, status, department }));
    } catch (err) {
      sendError(res, err);
    }
  });

  app.get('/api/equipment/:id', (req, res) => {
    try {
      res.json(portalDb.getEquipmentById(req.params.id));
    } catch (err) {
      sendError(res, err);
    }
  });

  app.post('/api/equipment', (req, res) => {
    try {
      const actor = portalDb.getUserByToken(extractToken(req));
      const created = portalDb.createEquipment(actor, req.body ?? {});
      res.status(201).json(created);
    } catch (err) {
      sendError(res, err);
    }
  });

  app.put('/api/equipment/:id', (req, res) => {
    try {
      const actor = portalDb.getUserByToken(extractToken(req));
      const updated = portalDb.updateEquipment(actor, req.params.id, req.body ?? {});
      res.json(updated);
    } catch (err) {
      sendError(res, err);
    }
  });

  app.patch('/api/equipment/:id', (req, res) => {
    try {
      const actor = portalDb.getUserByToken(extractToken(req));
      const updated = portalDb.updateEquipment(actor, req.params.id, req.body ?? {});
      res.json(updated);
    } catch (err) {
      sendError(res, err);
    }
  });

  app.delete('/api/equipment/:id', (req, res) => {
    try {
      const actor = portalDb.getUserByToken(extractToken(req));
      portalDb.deleteEquipment(actor, req.params.id);
      res.status(204).end();
    } catch (err) {
      sendError(res, err);
    }
  });

  // ---- Bookings ----
  app.get('/api/bookings', (req, res) => {
    try {
      const actor = portalDb.getUserByToken(extractToken(req));
      const status = typeof req.query.status === 'string' ? req.query.status : undefined;
      const equipmentId =
        typeof req.query.equipmentId === 'string' ? req.query.equipmentId : undefined;
      res.json(portalDb.listBookings(actor, { status, equipmentId }));
    } catch (err) {
      sendError(res, err);
    }
  });

  app.post('/api/bookings', (req, res) => {
    try {
      const actor = portalDb.getUserByToken(extractToken(req));
      const body = req.body ?? {};
      const booking = portalDb.createBooking(actor, {
        equipmentId: body.equipmentId ?? body.equipment_id ?? body.equipment,
        startTime: body.startTime ?? body.start_time,
        endTime: body.endTime ?? body.end_time,
        purpose: body.purpose,
      });
      res.status(201).json(booking);
    } catch (err) {
      sendError(res, err);
    }
  });

  app.post('/api/bookings/:id/approve', (req, res) => {
    try {
      const actor = portalDb.getUserByToken(extractToken(req));
      const note = typeof req.body?.note === 'string' ? req.body.note : undefined;
      res.json(portalDb.approveBooking(actor, req.params.id, note));
    } catch (err) {
      sendError(res, err);
    }
  });

  app.post('/api/bookings/:id/reject', (req, res) => {
    try {
      const actor = portalDb.getUserByToken(extractToken(req));
      const note = typeof req.body?.note === 'string' ? req.body.note : undefined;
      res.json(portalDb.rejectBooking(actor, req.params.id, note));
    } catch (err) {
      sendError(res, err);
    }
  });

  app.post('/api/bookings/:id/cancel', (req, res) => {
    try {
      const actor = portalDb.getUserByToken(extractToken(req));
      res.json(portalDb.cancelBooking(actor, req.params.id));
    } catch (err) {
      sendError(res, err);
    }
  });

  // ---- Analytics ----
  app.get('/api/analytics', (req, res) => {
    try {
      const actor = portalDb.getUserByToken(extractToken(req));
      res.json(portalDb.getAnalytics(actor));
    } catch (err) {
      sendError(res, err);
    }
  });

  // Unknown API route -> JSON 404
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.', message: 'API endpoint not found.' });
  });

  // Mount Vite middleware in dev, serve dist/ in production
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(500).send('Production build not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`OptimusPrime portal server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start OptimusPrime server:', err);
  portalDb.close();
  process.exit(1);
});
