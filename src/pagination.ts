import { invalid } from './errors.js';
import type { Page } from './generated/models.js';

export interface AnyPage<T> {
  items: T[];
  next: string | null;
  limit?: number;
  offset?: number;
  total?: number;
}

export interface CollectOptions {
  maxItems?: number;
  concurrency?: number;
}

interface Source<P> {
  first(override?: { limit?: number; offset?: number }): Promise<P>;
  next(url: string): Promise<P>;
  maxLimit: number;
  limit?: number;
  offset?: number;
  parallel: boolean;
  maxOffset?: number;
  concurrency: number;
}

export class PagedRequest<T, P extends AnyPage<T> = Page<T>> implements PromiseLike<P>, AsyncIterable<T> {
  private pending: Promise<P> | undefined;
  constructor(private readonly source: Source<P>) {}

  then<A = P, B = never>(onFulfilled?: ((page: P) => A | PromiseLike<A>) | null, onRejected?: ((reason: unknown) => B | PromiseLike<B>) | null): Promise<A | B> {
    return (this.pending ??= this.source.first()).then(onFulfilled, onRejected);
  }

  catch<B = never>(onRejected?: ((reason: unknown) => B | PromiseLike<B>) | null): Promise<P | B> {
    return this.then(undefined, onRejected);
  }

  finally(onFinally?: (() => void) | null): Promise<P> {
    return (this.pending ??= this.source.first()).finally(onFinally);
  }

  private start(maxItems: number): { page: Promise<P>; limit: number } {
    const limit = this.source.limit ?? Math.max(1, Math.min(this.source.maxLimit, maxItems));
    return { limit, page: this.pending ?? this.source.first(this.source.limit === undefined ? { limit } : undefined) };
  }

  async *pages(): AsyncGenerator<P, void, undefined> {
    let page = await this.start(Infinity).page;
    const seen = new Set<string>();
    for (;;) {
      yield page;
      if (!page.next || seen.has(page.next)) return;
      seen.add(page.next);
      page = await this.source.next(page.next);
    }
  }

  async *[Symbol.asyncIterator](): AsyncGenerator<T, void, undefined> {
    for await (const page of this.pages()) yield* page.items ?? [];
  }

  async all({ maxItems = Infinity, concurrency = this.source.concurrency }: CollectOptions = {}): Promise<T[]> {
    if (!(maxItems >= 0) || !(concurrency >= 1)) throw invalid('maxItems must be >= 0 and concurrency >= 1');
    if (maxItems === 0) return [];
    const { page, limit: asked } = this.start(maxItems);
    const first = await page;
    const out = [...(first.items ?? [])];
    if (!first.next || out.length >= maxItems) return out.slice(0, maxItems);

    const limit = first.limit ?? asked;
    if (!this.source.parallel || concurrency === 1 || typeof first.total !== 'number' || !(limit > 0)) {
      const seen = new Set<string>();
      for (let next: string | null = first.next; next && out.length < maxItems && !seen.has(next);) {
        seen.add(next);
        const p = await this.source.next(next);
        for (const item of p.items ?? []) out.push(item);
        next = p.next;
      }
      return out.slice(0, maxItems);
    }

    const startOffset = (first.offset ?? this.source.offset ?? 0) + limit;
    const end = Math.min(first.total, startOffset + (maxItems - out.length), (this.source.maxOffset ?? Infinity) + 1);
    const count = Math.max(0, Math.ceil((end - startOffset) / limit));
    const results: T[][] = new Array(count);
    let cursor = 0;
    let failed = false;
    const worker = async () => {
      while (cursor < count && !failed) {
        const i = cursor++;
        try {
          results[i] = (await this.source.first({ limit, offset: startOffset + i * limit })).items ?? [];
        } catch (e) { failed = true; throw e; }
      }
    };
    await Promise.all(Array.from({ length: Math.min(concurrency, count) }, worker));
    for (const items of results) for (const item of items) out.push(item);
    return out.slice(0, maxItems);
  }
}
