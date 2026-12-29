// Client-side environment values. Everything exported from `clientEnv` is
// bundled into the browser, so only public identifiers belong here. Provider
// secrets (Moralis, 1inch) are read on the server in server/api.js.

const alchemyKey = (import.meta.env.VITE_ALCHEMY_KEY || "").trim();
const walletConnectProjectId = (import.meta.env.VITE_WC_PROJECT_ID || "").trim();

export const clientEnv = {
  alchemyKey,
  walletConnectProjectId,
};

// Values that must be present before the app can render. Each entry carries a
// hint shown on the configuration error screen.
const REQUIRED_CLIENT_ENV = [
  {
    key: "VITE_ALCHEMY_KEY",
    value: alchemyKey,
    hint: "Create a Base RPC app in the Alchemy dashboard and paste the API key.",
  },
  {
    key: "VITE_WC_PROJECT_ID",
    value: walletConnectProjectId,
    hint: "Create a project at https://cloud.reown.com and paste the project id.",
  },
];

/** Returns the required client env vars that are missing/empty. */
export function getMissingClientEnv() {
  return REQUIRED_CLIENT_ENV.filter(({ value }) => !value).map(
    ({ key, hint }) => ({ key, hint }),
  );
}
