/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Where the API is, when it isn't on the app's own origin. Defaults to "/api". */
  readonly VITE_API_BASE_URL?: string;
}
