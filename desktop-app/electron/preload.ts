import { contextBridge, ipcRenderer } from 'electron';

export interface StoredSession {
  refreshToken: string;
  user: {
    id: string;
    email: string;
    fullName: string;
    role: string;
    companyId: string | null;
    companyName: string | null;
    isPlatformOwner: boolean;
  };
}

export interface MiniCrmBridge {
  readonly platform: NodeJS.Platform;
  getAppVersion(): Promise<string>;
  auth: {
    saveSession(session: StoredSession): Promise<boolean>;
    loadSession(): Promise<StoredSession | null>;
    clearSession(): Promise<boolean>;
  };
  file: {
    saveExcel(options: { defaultPath: string; data: number[] }): Promise<{ success: boolean; filePath?: string; canceled: boolean; error?: string }>;
  };
}

const miniCrmApi: MiniCrmBridge = {
  platform: process.platform,
  getAppVersion: () => ipcRenderer.invoke('app:get-version') as Promise<string>,
  auth: {
    saveSession: (session: StoredSession) => ipcRenderer.invoke('auth:save-session', session) as Promise<boolean>,
    loadSession: () => ipcRenderer.invoke('auth:load-session') as Promise<StoredSession | null>,
    clearSession: () => ipcRenderer.invoke('auth:clear-session') as Promise<boolean>,
  },
  file: {
    saveExcel: (options) => ipcRenderer.invoke('file:save-dialog', options),
  },
};

contextBridge.exposeInMainWorld('miniCrm', miniCrmApi);
