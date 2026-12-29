/**
 * Rendered instead of the app when required public Vite env variables are
 * missing. Each entry lists the missing key plus a short setup hint.
 */
export default function ConfigError({ missingVariables }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas p-6 text-ink">
      <div className="w-full max-w-md rounded-xl border border-frame bg-card p-6 shadow-card">
        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-lg border border-negative/25 bg-negative-soft font-mono text-lg font-bold text-negative">
          !
        </div>
        <h1 className="font-display text-lg font-extrabold tracking-tight text-ink">
          Configuration required
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Chainiva Swap can&apos;t start because required client environment
          variables are missing. Copy{" "}
          <code className="rounded border border-line bg-inset px-1 py-0.5 font-mono text-[11px] text-accent">
            .env.example
          </code>{" "}
          to{" "}
          <code className="rounded border border-line bg-inset px-1 py-0.5 font-mono text-[11px] text-accent">
            .env
          </code>{" "}
          and fill in:
        </p>
        <ul className="mt-4 space-y-2">
          {missingVariables.map(({ key, hint }) => (
            <li
              key={key}
              className="rounded-lg border border-line bg-inset px-3.5 py-2.5"
            >
              <p className="font-mono text-xs font-semibold text-negative">
                {key}
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-muted">
                {hint}
              </p>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-[11px] leading-relaxed text-muted">
          Restart the dev server after updating{" "}
          <code className="font-mono text-ink-soft">.env</code>.
        </p>
      </div>
    </div>
  );
}
