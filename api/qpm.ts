import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { neon } from '@neondatabase/serverless';
import type { NeonQueryFunction } from '@neondatabase/serverless';
import { z } from 'zod';
import { snapshotSchema } from '../src/lib/records.ts';
import { defaultSurahs } from '../src/types/quran.ts';

const cookieName = 'qpm_admin';
const sessionSeconds = 8 * 60 * 60;
const credentials = z.object({ username: z.string().max(128), password: z.string().max(256) });

const digest = (value: string) => createHash('sha256').update(value).digest();

function json(body: unknown, status = 200, cookie?: string) {
  const headers = new Headers({ 'Cache-Control': 'no-store' });
  if (cookie) headers.set('Set-Cookie', cookie);
  return Response.json(body, { status, headers });
}

function sessionCookie(request: Request, token: string, maxAge: number) {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return `${cookieName}=${token}; Path=/api/qpm; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`;
}

function readCollection(sql: NeonQueryFunction<false, false>) {
  return sql`SELECT revision, surahs FROM qpm_collection WHERE id = true`;
}

export default {
  async fetch(request: Request) {
    const method = request.method;
    if (!['GET', 'POST', 'PUT', 'DELETE'].includes(method)) {
      return json({ error: 'Method not allowed' }, 405);
    }
    if (method !== 'GET' && request.headers.get('origin') !== new URL(request.url).origin) {
      return json({ error: 'Invalid origin' }, 403);
    }
    const connectionString = process.env.DATABASE_URL;
    const password = process.env.QPM_ADMIN_PASSWORD;
    if (!connectionString || !password || password.length < 20) return json({ error: 'Database unavailable' }, 503);

    const sql = neon(connectionString);
    const token = request.headers.get('cookie')?.match(/(?:^|;\s*)qpm_admin=([\w-]{43})(?:;|$)/)?.[1];
    const tokenHash = token ? digest(token).toString('hex') : null;

    try {
      if (method === 'POST') {
        const parsed = credentials.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return json({ error: 'Invalid credentials' }, 401);
        const passwordMatches = timingSafeEqual(digest(parsed.data.password), digest(password));
        if (parsed.data.username !== (process.env.QPM_ADMIN_USERNAME || 'Naufal') || !passwordMatches) {
          return json({ error: 'Invalid credentials' }, 401);
        }
        const nextToken = randomBytes(32).toString('base64url');
        const nextHash = digest(nextToken).toString('hex');
        const [collection] = await sql.transaction([
          readCollection(sql),
          sql`DELETE FROM qpm_admin_session WHERE expires_at <= now() OR token_hash = ${tokenHash}`,
          sql`INSERT INTO qpm_admin_session (token_hash, expires_at)
              VALUES (${nextHash}, now() + make_interval(secs => ${sessionSeconds}))`,
        ]);
        return json({ ...(collection[0] ?? { revision: 0, surahs: defaultSurahs }), isAdmin: true },
          200, sessionCookie(request, nextToken, sessionSeconds));
      }

      if (method === 'DELETE') {
        if (tokenHash) await sql`DELETE FROM qpm_admin_session WHERE token_hash = ${tokenHash}`;
        return json({ isAdmin: false }, 200, sessionCookie(request, '', 0));
      }

      const session = tokenHash && await sql`SELECT 1 FROM qpm_admin_session
        WHERE token_hash = ${tokenHash} AND expires_at > now()`;
      const isAdmin = Boolean(session && session.length);

      if (method === 'GET') {
        const [collection] = await readCollection(sql);
        return json({ ...(collection ?? { revision: 0, surahs: defaultSurahs }), isAdmin });
      }
      if (!isAdmin) return json({ error: 'Admin sign-in required' }, 401);

      const parsed = snapshotSchema.safeParse(await request.json().catch(() => null));
      if (!parsed.success) return json({ error: 'Invalid records' }, 400);
      const { revision, surahs } = parsed.data;
      const records = JSON.stringify(surahs);
      const [row] = revision === 0
        ? await sql`INSERT INTO qpm_collection (id, revision, surahs)
            VALUES (true, 1, ${records}::jsonb) ON CONFLICT (id) DO NOTHING RETURNING revision`
        : await sql`UPDATE qpm_collection SET revision = revision + 1, surahs = ${records}::jsonb
            WHERE id = true AND revision = ${revision} RETURNING revision`;
      if (!row) return json({ error: 'Records changed in another session' }, 409);
      return json({ revision: row.revision, surahs });
    } catch (error) {
      console.error('QPM database request failed', error instanceof Error ? error.name : 'Unknown error');
      return json({ error: 'Database request failed' }, 500);
    }
  },
};
