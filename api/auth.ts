import { metric } from '@vercel/functions';
import { getAuth } from '../server/auth.js';
import { ensureAppSchema } from '../server/db.js';
import { buildApiSecurityHeaders } from '../server/security.js';

async function handleAuthRequest(request: Request): Promise<Response> {
  const startedAt = performance.now();
  const fallbackOrigin =
    request.headers.get('origin') ||
    (request.headers.get('host')
      ? `${request.headers.get('x-forwarded-proto') || 'https'}://${request.headers.get('host')}`
      : 'https://ligent-machines.vercel.app');
  const incomingUrl = new URL(request.url, fallbackOrigin);
  const baPath = incomingUrl.searchParams.get('__ba_path');

  const targetUrl = new URL(incomingUrl.toString());
  if (baPath !== null) {
    targetUrl.searchParams.delete('__ba_path');
    const cleanSubpath = baPath.replace(/^\/+/, '');
    targetUrl.pathname = cleanSubpath ? `/api/auth/${cleanSubpath}` : '/api/auth';
  }

  const routeSegment = targetUrl.pathname.replace(/^\/api\/auth\/?/, '') || 'root';
  let outcome = 'success';

  try {
    await ensureAppSchema();

    let targetRequest = request;
    if (baPath !== null) {
      const hasBody = !['GET', 'HEAD'].includes(request.method.toUpperCase());
      const bodyBuffer = hasBody ? await request.arrayBuffer() : undefined;
      targetRequest = new Request(targetUrl.toString(), {
        method: request.method,
        headers: request.headers,
        body: bodyBuffer && bodyBuffer.byteLength > 0 ? bodyBuffer : undefined,
      });
    }

    const auth = getAuth();
    const response = await auth.handler(targetRequest);

    const headers = new Headers(response.headers);
    const secHeaders = buildApiSecurityHeaders({
      clearSiteData: routeSegment.startsWith('sign-out'),
    });
    for (const [key, val] of Object.entries(secHeaders)) {
      if (key.toLowerCase() === 'vary') {
        const existingVary = headers.get('Vary');
        headers.set('Vary', existingVary ? `${existingVary}, ${val}` : val);
      } else {
        headers.set(key, val);
      }
    }

    if (response.status >= 400) {
      outcome = response.status >= 500 ? 'error' : 'rejected';
    }

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  } catch (err) {
    outcome = 'error';
    console.error('[Auth API] Handler failure:', err);
    return Response.json(
      { error: 'Authentication service temporarily unavailable' },
      { status: 500, headers: buildApiSecurityHeaders() }
    );
  } finally {
    const action = routeSegment.split('/')[0] || 'unknown';
    metric('auth.request', 1, { action, outcome });
    metric('auth.duration_ms', performance.now() - startedAt, { action, outcome });
  }
}

export default {
  fetch: handleAuthRequest,
};
