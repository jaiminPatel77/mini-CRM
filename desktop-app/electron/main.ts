delete process.env['ELECTRON_RUN_AS_NODE'];

import { app, BrowserWindow, ipcMain, net, protocol, safeStorage, session } from 'electron';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { pathToFileURL } from 'node:url';

const APP_SCHEME = 'app';
const APP_HOST = 'minicrm';
const DEV_SERVER_URL = 'http://localhost:4200';
const isDevMode = process.env['MINI_CRM_DEV'] === '1';

let mainWindow: BrowserWindow | null = null;

// Must be called before app.whenReady()
protocol.registerSchemesAsPrivileged([
  {
    scheme: APP_SCHEME,
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
    },
  },
]);

const gotSingleInstanceLock =
  process.env['MINI_CRM_SMOKE_TEST'] === '1' ? true : app.requestSingleInstanceLock();

if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) {
        mainWindow.restore();
      }
      mainWindow.focus();
    }
  });
}

function getAngularDistDir(): string {
  return path.join(__dirname, '..', 'dist', 'desktop-app', 'browser');
}

function registerAppProtocol(): void {
  const distDir = path.resolve(getAngularDistDir());

  protocol.handle(APP_SCHEME, (request) => {
    const url = new URL(request.url);
    if (url.hostname !== APP_HOST) {
      return new Response('Forbidden', { status: 403 });
    }

    const decodedPath = decodeURIComponent(url.pathname);
    const relativePath = decodedPath === '/' ? 'index.html' : decodedPath.replace(/^\/+/, '');
    const candidatePath = path.resolve(distDir, relativePath);

    // Prevent directory traversal outside Angular's built dist directory
    if (!candidatePath.startsWith(distDir + path.sep) && candidatePath !== distDir) {
      return new Response('Forbidden', { status: 403 });
    }

    const targetPath =
      fs.existsSync(candidatePath) && fs.statSync(candidatePath).isFile()
        ? candidatePath
        : path.join(distDir, 'index.html');

    return net.fetch(pathToFileURL(targetPath).toString());
  });
}

function configureSessionSecurity(): void {
  session.defaultSession.setPermissionRequestHandler((_webContents, _permission, callback) => {
    callback(false);
  });

  const csp = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self' data:",
    "connect-src 'self' http://localhost:* https://localhost:* ws://localhost:* wss://localhost:* https: wss:",
    "object-src 'none'",
    "base-uri 'self'",
    "frame-ancestors 'none'",
  ].join('; ');

  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    if (!isDevMode && details.url.startsWith(`${APP_SCHEME}://${APP_HOST}`)) {
      callback({
        responseHeaders: {
          ...details.responseHeaders,
          'Content-Security-Policy': [csp],
        },
      });
      return;
    }

    callback({ responseHeaders: details.responseHeaders });
  });
}

function isAllowedNavigation(targetUrl: string): boolean {
  if (isDevMode) {
    return targetUrl.startsWith(DEV_SERVER_URL);
  }
  return targetUrl.startsWith(`${APP_SCHEME}://${APP_HOST}`);
}

function createMainWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 960,
    minHeight: 640,
    title: 'Mini CRM',
    backgroundColor: '#f8fafc',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
    if (process.env['MINI_CRM_SMOKE_TEST'] === '1') {
      setTimeout(() => {
        app.quit();
      }, 500);
    }
  });

  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

  mainWindow.webContents.on('will-navigate', (event, navigationUrl) => {
    if (!isAllowedNavigation(navigationUrl)) {
      event.preventDefault();
    }
  });

  if (isDevMode) {
    void mainWindow.loadURL(DEV_SERVER_URL);
  } else {
    void mainWindow.loadURL(`${APP_SCHEME}://${APP_HOST}/index.html`);
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

/** Privileged IPC is only served to frames loaded from the app's own origin (or the dev server in dev mode). */
function isTrustedSender(event: Electron.IpcMainInvokeEvent): boolean {
  const url = event.senderFrame?.url ?? '';
  return isDevMode ? url.startsWith(DEV_SERVER_URL) : url.startsWith(`${APP_SCHEME}://${APP_HOST}/`);
}

app.whenReady().then(() => {
  if (!gotSingleInstanceLock) {
    return;
  }

  ipcMain.handle('app:get-version', () => app.getVersion());

  const sessionFilePath = path.join(app.getPath('userData'), 'session.enc');

  ipcMain.handle('auth:save-session', async (event, sessionData: unknown) => {
    if (!isTrustedSender(event)) return false;
    try {
      // Never write the refresh token to disk in plaintext: without OS encryption the session is
      // kept in memory only (the user signs in again after restarting the app).
      if (!safeStorage.isEncryptionAvailable()) {
        return false;
      }
      const raw = JSON.stringify(sessionData);
      fs.writeFileSync(sessionFilePath, safeStorage.encryptString(raw));
      return true;
    } catch (err) {
      console.error('Failed to save session:', err);
      return false;
    }
  });

  ipcMain.handle('auth:load-session', async (event) => {
    if (!isTrustedSender(event)) return null;
    try {
      if (!fs.existsSync(sessionFilePath) || !safeStorage.isEncryptionAvailable()) {
        return null;
      }
      const raw = safeStorage.decryptString(fs.readFileSync(sessionFilePath));
      return JSON.parse(raw);
    } catch (err) {
      console.error('Failed to load session:', err);
      return null;
    }
  });

  ipcMain.handle('auth:clear-session', async (event) => {
    if (!isTrustedSender(event)) return false;
    try {
      if (fs.existsSync(sessionFilePath)) {
        fs.unlinkSync(sessionFilePath);
      }
      return true;
    } catch (err) {
      console.error('Failed to clear session:', err);
      return false;
    }
  });

  ipcMain.handle('file:save-dialog', async (event, options: { defaultPath?: string; data: number[] }) => {
    if (!isTrustedSender(event)) return { success: false, canceled: false, error: 'Untrusted sender' };
    try {
      const { dialog } = await import('electron');
      const win = mainWindow ?? BrowserWindow.getFocusedWindow();
      const res = await dialog.showSaveDialog(win!, {
        title: 'Save Leads Export',
        defaultPath: options.defaultPath || 'leads_export.xlsx',
        filters: [{ name: 'Excel Workbook', extensions: ['xlsx'] }],
      });

      if (res.canceled || !res.filePath) {
        return { success: false, canceled: true };
      }

      await fs.promises.writeFile(res.filePath, Buffer.from(options.data));
      return { success: true, filePath: res.filePath, canceled: false };
    } catch (err: any) {
      console.error('Failed to save file via save-dialog:', err);
      return { success: false, canceled: false, error: err?.message };
    }
  });

  registerAppProtocol();
  configureSessionSecurity();
  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
