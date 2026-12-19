/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** API base URL (e.g. http://localhost:5080), set in .env */
  readonly VITE_API_URL: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
