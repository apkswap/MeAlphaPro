/// <reference types="vite/client" />

declare const __APP_VERSION__: string;
declare const __APP_RELEASE_LABEL__: string;

declare global {
  interface Window {
    mealphaDesktop?: {
      openExternal: (url: string) => Promise<void>;
      getFullscreen: () => Promise<boolean>;
      setFullscreen: (enabled: boolean) => Promise<boolean>;
    };
  }
}

export {};
