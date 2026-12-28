import type { SpotifyClient } from './client.js';
import { invalid } from './errors.js';
import type { SearchAllOptions, SearchOptions, SpotifyApi } from './generated/api.js';
import type { Page, SearchPages, SearchResult, SearchType } from './generated/models.js';
import { operations } from './generated/operations.js';
import type { AnyPage, PagedRequest } from './pagination.js';
import type { CallOptions } from './transport.js';

export { watchPlayback, type WatchPlaybackOptions, type PlaybackWatcher } from './watch.js';

type Paths<T> = { [K in keyof T & string]: T[K] extends (...a: never[]) => unknown ? K : `${K}.${keyof T[K] & string}` }[keyof T & string];
type Fn<P extends string> = P extends `${infer N}.${infer M}`
  ? N extends keyof SpotifyApi ? (M extends keyof SpotifyApi[N] ? SpotifyApi[N][M] : never) : never
  : P extends keyof SpotifyApi ? SpotifyApi[P] : never;

export type OperationName = Paths<SpotifyApi>;
type Args<P extends string> = P extends 'search' ? [query: string, types: SearchType | readonly SearchType[], options?: SearchOptions]
  : P extends 'searchAll' ? [query: string, type: SearchType, options?: SearchAllOptions]
  : Fn<P> extends (...a: infer A) => unknown ? A : never;
type Result<P extends string> = P extends 'search' ? Partial<SearchResult>
  : P extends 'searchAll' ? Page<SearchPages[SearchType]>
  : Fn<P> extends (...a: never[]) => infer R ? Awaited<R> : never;
export type PagedOperationName = { [P in OperationName]: Fn<P> extends (...a: never[]) => PagedRequest<infer _T, infer _P> ? P : never }[OperationName];

type Strip<T> = T extends readonly unknown[] ? T : T extends object ? Omit<T, keyof CallOptions> : T;
type MapArgs<A> = A extends unknown[] ? { [I in keyof A]: Strip<A[I]> } : never;
export type QueryArgs<P extends string> = MapArgs<Args<P>>;

type PageParam = number | string | undefined;

export function createQueries(client: SpotifyClient, { scope = 'default' }: { scope?: string } = {}) {
  const all = ['spotify', scope] as const;

  function run<T>(name: string, args: readonly unknown[], signal: AbortSignal | undefined, extra?: Record<string, unknown>): Promise<T> {
    const op = operations[name];
    if (!op) throw invalid(`Unknown operation: ${name}`);
    const params: Record<string, unknown> = { ...(args[op.args.length] as object | undefined), ...extra };
    op.args.forEach((a, i) => { params[a] = args[i]; });
    return Promise.resolve(client.call<T>(name, params, { signal }));
  }

  return {
    all,
    key: <P extends OperationName>(name: P, ...args: Partial<QueryArgs<P>>) => [...all, name, ...args],

    query<P extends OperationName>(name: P, ...args: QueryArgs<P>) {
      return {
        queryKey: [...all, name, ...args],
        queryFn: ({ signal }: { signal: AbortSignal }) => run<Result<P>>(name, args, signal),
      };
    },

    infinite<P extends PagedOperationName>(name: P, ...args: QueryArgs<P>) {
      const op = operations[name];
      if (!op?.page) throw invalid(`${name} is not a paginated operation`);
      const cursor = !!op.page.cursor;
      return {
        queryKey: [...all, name, ...args, 'infinite'],
        initialPageParam: undefined as PageParam,
        queryFn: ({ signal, pageParam }: { signal: AbortSignal; pageParam: PageParam }) =>
          run<Result<P>>(name, args, signal, pageParam === undefined ? undefined : cursor ? (JSON.parse(String(pageParam)) as Record<string, unknown>) : { offset: pageParam }),
        getNextPageParam(last: Result<P>): PageParam {
          const page = last as AnyPage<unknown>;
          if (!page.next) return undefined;
          if (!cursor) return (page.offset ?? 0) + (page.limit ?? page.items.length);
          const q = new URL(page.next).searchParams;
          return JSON.stringify({ after: q.get('after'), before: q.get('before') });
        },
      };
    },

    mutation<P extends OperationName>(name: P) {
      return {
        mutationKey: [...all, name],
        mutationFn: (args: QueryArgs<P>) => run<Result<P>>(name, args, undefined),
      };
    },
  };
}

export type SpotifyQueries = ReturnType<typeof createQueries>;
