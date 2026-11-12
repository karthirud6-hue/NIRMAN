import { useCallback, useEffect, useState } from 'react';
import { friendlyError } from './errors';

type AsyncState<T> =
  | { status: 'loading'; data: undefined; error: null }
  | { status: 'error'; data: undefined; error: string }
  | { status: 'ready'; data: T; error: null };

/**
 * Runs `load` when `deps` change; `reload()` re-runs it. `load` should throw
 * (e.g. a Supabase error) on failure; the message shown is made safe.
 */
export function useAsync<T>(load: () => Promise<T>, deps: unknown[]) {
  const [state, setState] = useState<AsyncState<T>>({ status: 'loading', data: undefined, error: null });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setState({ status: 'loading', data: undefined, error: null });
    load().then(
      (data) => !cancelled && setState({ status: 'ready', data, error: null }),
      (e: unknown) => !cancelled && setState({ status: 'error', data: undefined, error: friendlyError(e) }),
    );
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { ...state, reload };
}

/** Unwraps a Supabase `{ data, error }` result, throwing on error. */
export function must<T>(result: { data: T; error: unknown }): NonNullable<T> {
  if (result.error) throw result.error;
  if (result.data === null) throw new Error('No data returned');
  return result.data as NonNullable<T>;
}
