import { Component, type ReactNode } from 'react';

type State = { failed: boolean };

/** Last-resort screen for unexpected crashes. Never shows technical details to the user. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="mx-auto flex min-h-svh max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
        <h1 className="text-xl font-semibold">Something went wrong</h1>
        <p className="text-slate-600">
          The page hit an unexpected problem. Anything already saved is safe. Please reload and try again.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="min-h-11 rounded-lg bg-slate-900 px-5 font-semibold text-white"
        >
          Reload
        </button>
      </main>
    );
  }
}
