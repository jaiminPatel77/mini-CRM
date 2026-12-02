import { Injectable } from '@angular/core';

export interface StoredSession {
  refreshToken: string;
  user: {
    id: string;
    userId?: string;
    email: string;
    fullName: string;
    role: string;
    companyId: string | null;
    companyName: string | null;
    isPlatformOwner: boolean;
  };
}

export interface MiniCrmDesktopBridge {
  readonly platform: string;
  getAppVersion(): Promise<string>;
  auth?: {
    saveSession(session: StoredSession): Promise<boolean>;
    loadSession(): Promise<StoredSession | null>;
    clearSession(): Promise<boolean>;
  };
  file?: {
    saveExcel(options: { defaultPath: string; data: number[] }): Promise<{ success: boolean; filePath?: string; canceled: boolean; error?: string }>;
  };
}

declare global {
  interface Window {
    miniCrm?: MiniCrmDesktopBridge;
  }
}

@Injectable({ providedIn: 'root' })
export class ElectronBridgeService {
  readonly isElectron = typeof window !== 'undefined' && Boolean(window.miniCrm);

  /**
   * Fallback when the main process refuses to persist the session (OS encryption unavailable):
   * keep it for this run only, so token refresh still works until the app is closed.
   */
  private memorySession: StoredSession | null = null;

  get platform(): string {
    return window.miniCrm?.platform ?? 'browser';
  }

  async getAppVersion(): Promise<string> {
    if (!window.miniCrm) {
      return 'web-dev';
    }
    return window.miniCrm.getAppVersion();
  }

  async saveSession(session: StoredSession): Promise<boolean> {
    if (window.miniCrm?.auth) {
      const persisted = await window.miniCrm.auth.saveSession(session);
      this.memorySession = persisted ? null : session;
      return persisted;
    }
    // Web fallback for local development if running outside Electron
    try {
      sessionStorage.setItem('mini_crm_web_session', JSON.stringify(session));
      return true;
    } catch {
      return false;
    }
  }

  async loadSession(): Promise<StoredSession | null> {
    if (window.miniCrm?.auth) {
      return (await window.miniCrm.auth.loadSession()) ?? this.memorySession;
    }
    // Web fallback for local development if running outside Electron
    try {
      const raw = sessionStorage.getItem('mini_crm_web_session');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  async clearSession(): Promise<boolean> {
    if (window.miniCrm?.auth) {
      this.memorySession = null;
      return window.miniCrm.auth.clearSession();
    }
    try {
      sessionStorage.removeItem('mini_crm_web_session');
      return true;
    } catch {
      return false;
    }
  }

  async saveExcel(defaultPath: string, buffer: ArrayBuffer): Promise<{ success: boolean; filePath?: string; canceled: boolean }> {
    if (window.miniCrm?.file) {
      const data = Array.from(new Uint8Array(buffer));
      return window.miniCrm.file.saveExcel({ defaultPath, data });
    }
    return { success: false, canceled: false };
  }
}
