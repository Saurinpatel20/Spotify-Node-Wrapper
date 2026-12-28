import type { SpotifyClient } from './client.js';
import { SpotifyError } from './errors.js';
import type { PlaybackState } from './generated/models.js';

export interface WatchPlaybackOptions {
  intervalMs?: number;
  idleIntervalMs?: number;
  signal?: AbortSignal;
  onChange(state: PlaybackState | null, previous: PlaybackState | null | undefined): void;
  onError?(error: unknown): void;
}

export interface PlaybackWatcher {
  refresh(): Promise<void>;
  stop(): void;
}

function changed(prev: PlaybackState | null | undefined, next: PlaybackState | null, elapsed: number): boolean {
  if (prev === undefined) return true;
  if (!prev || !next) return prev !== next;
  if (prev.item?.uri !== next.item?.uri || prev.is_playing !== next.is_playing || prev.device?.id !== next.device?.id
    || prev.device?.volume_percent !== next.device?.volume_percent || prev.shuffle_state !== next.shuffle_state
    || prev.repeat_state !== next.repeat_state || prev.context?.uri !== next.context?.uri) return true;
  const expected = (prev.progress_ms ?? 0) + (prev.is_playing ? elapsed : 0);
  return Math.abs((next.progress_ms ?? 0) - expected) > 2500;
}

export function watchPlayback(client: Pick<SpotifyClient, 'player'>, options: WatchPlaybackOptions): PlaybackWatcher {
  const { intervalMs = 5000, idleIntervalMs = 15000, onChange, onError } = options;
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running: Promise<void> | undefined;
  let last: PlaybackState | null | undefined;
  let lastAt = 0;
  let failures = 0;

  const stop = () => { controller.abort(); clearTimeout(timer); };
  if (options.signal?.aborted) stop();
  else options.signal?.addEventListener('abort', stop, { once: true });

  const poll = async () => {
    clearTimeout(timer);
    let delay = intervalMs;
    try {
      const state = await client.player.state({ signal: controller.signal, additional_types: 'episode' });
      if (controller.signal.aborted) return;
      failures = 0;
      const now = Date.now();
      const previous = last;
      const didChange = changed(previous, state, now - lastAt);
      last = state;
      lastAt = now;
      if (!state?.is_playing) delay = idleIntervalMs;
      else if (state.item) delay = Math.max(1000, Math.min(intervalMs, state.item.duration_ms - (state.progress_ms ?? 0) + 300));
      if (didChange) onChange(state, previous);
    } catch (e) {
      if (controller.signal.aborted) return;
      failures++;
      delay = Math.min(intervalMs * 2 ** failures, 120000);
      if (e instanceof SpotifyError) {
        if (e.retryAfter) delay = Math.max(delay, e.retryAfter * 1000);
        if (e.code === 'reauth_required' || e.code === 'unauthorized' || e.code === 'forbidden') stop();
      }
      onError?.(e);
    } finally {
      // setTimeout overflows above 2^31-1 ms.
      if (!controller.signal.aborted) timer = setTimeout(refresh, Math.min(delay, 2 ** 31 - 1));
    }
  };
  const refresh = () => {
    if (controller.signal.aborted) return Promise.resolve();
    return (running ??= poll().finally(() => { running = undefined; }));
  };
  void refresh();
  return { refresh, stop };
}
