/// <reference types="vite/client" />

declare global {
  const __APP_VERSION__: string;
  const __APP_RELEASE_LABEL__: string;
  interface Window {
    mealphaDesktop?: {
      openExternal: (url: string) => Promise<void>;
      getFullscreen: () => Promise<boolean>;
      setFullscreen: (enabled: boolean) => Promise<boolean>;
    };
  }
}

export {};
