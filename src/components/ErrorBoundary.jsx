// src/components/ErrorBoundary.jsx
import React from "react";
import { LuRefreshCw, LuTriangleAlert } from "react-icons/lu";

/**
 * Root-level error boundary. Catches render errors in the app tree and offers
 * two recovery paths: re-render the children ("Try again", useful for transient
 * errors) or reload the page entirely.
 */
export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("ErrorBoundary caught:", error, errorInfo);
  }

  /** Clears the error state so the children render again. */
  resetErrorState = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-canvas p-6 font-sans text-ink">
          <div className="w-full max-w-md rounded-xl border border-frame bg-card p-8 text-center shadow-card">
            <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-xl border border-negative/25 bg-negative-soft">
              <LuTriangleAlert
                className="h-7 w-7 text-negative"
                aria-hidden="true"
              />
            </div>

            <h1 className="font-display text-xl font-extrabold tracking-tight text-ink">
              Something went wrong
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              The app hit an unexpected error. Reloading usually fixes it.
            </p>

            {this.state.error?.message && (
              <div className="mt-4 rounded-lg border border-negative/25 bg-negative-soft px-4 py-3 text-left">
                <p className="break-words font-mono text-xs leading-relaxed text-negative">
                  {this.state.error.message}
                </p>
              </div>
            )}

            <div className="mt-6 flex gap-2.5">
              <button
                type="button"
                onClick={this.resetErrorState}
                className="flex-1 rounded-lg border border-frame bg-card py-3 text-sm font-bold text-ink transition-colors hover:bg-inset"
              >
                Try again
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-brand py-3 text-sm font-bold text-white transition-colors hover:bg-brand-strong"
              >
                <LuRefreshCw className="h-4 w-4" aria-hidden="true" />
                Reload page
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
