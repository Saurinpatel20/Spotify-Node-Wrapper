import type { Middleware } from './transport.js';

type Attributes = Record<string, string | number | boolean>;

export interface SpanLike {
  setAttribute(key: string, value: string | number | boolean): unknown;
  setStatus(status: { code: number; message?: string }): unknown;
  recordException(exception: Error | string): unknown;
  end(): unknown;
}

export interface TracerLike {
  startSpan(name: string, options?: { kind?: number; attributes?: Attributes }): SpanLike;
}

export interface MeterLike {
  createHistogram(name: string, options?: { unit?: string; description?: string }): { record(value: number, attributes?: Attributes): void };
}

const CLIENT_SPAN = 2;
const ERROR_STATUS = 2;

export function otelMiddleware({ tracer, meter }: { tracer?: TracerLike; meter?: MeterLike }): Middleware {
  const duration = meter?.createHistogram('http.client.request.duration', { unit: 's', description: 'Duration of Spotify API requests' });
  return async (req, next) => {
    const url = new URL(req.url);
    const attributes: Attributes = {
      'http.request.method': req.method,
      'server.address': url.hostname,
      'url.template': req.path,
      'spotify.operation': req.operation,
    };
    if (req.attempt > 0) attributes['http.request.resend_count'] = req.attempt;
    // Query strings can carry user search terms, so only the path is recorded.
    const span = tracer?.startSpan(`spotify ${req.operation}`, { kind: CLIENT_SPAN, attributes: { ...attributes, 'url.full': url.origin + url.pathname } });
    try {
      const res = await next();
      if (res.status !== undefined) {
        attributes['http.response.status_code'] = res.status;
        span?.setAttribute('http.response.status_code', res.status);
      }
      if (res.error !== undefined || (res.status ?? 0) >= 400) {
        const err = res.error instanceof Error ? res.error : undefined;
        attributes['error.type'] = err ? ((err as { code?: string }).code ?? err.name) : String(res.status);
        span?.setAttribute('error.type', attributes['error.type']);
        if (err) span?.recordException(err);
        span?.setStatus({ code: ERROR_STATUS, message: err?.message });
      }
      duration?.record(res.durationMs / 1000, attributes);
      return res;
    } finally {
      span?.end();
    }
  };
}
