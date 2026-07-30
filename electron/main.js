import { app, BrowserWindow, ipcMain, systemPreferences, session } from 'electron';
import { fork } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Register Protocol
if (process.defaultApp) {
    if (process.argv.length >= 2) {
        app.setAsDefaultProtocolClient('kreo', process.execPath, [path.resolve(process.argv[1])]);
    }
} else {
    app.setAsDefaultProtocolClient('kreo');
}

function createWindow() {
    const win = new BrowserWindow({
        width: 1280,
        height: 800,
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            nodeIntegration: false,
            contextIsolation: true,
        },
    });

    // In development, load from the Vite dev server
    // In production, load the built index.html
    const isDev = !app.isPackaged;

    if (isDev) {
        win.loadURL('http://localhost:3000');
        // Open DevTools in development
        // win.webContents.openDevTools();
    } else {
        // In production, load from the local server (to support Firebase Auth domain)
        const loadURLWithRetry = (url, retries = 10) => {
            if (!win || win.isDestroyed()) {
                console.error('Window was destroyed, cannot load URL');
                return;
            }
            win.loadURL(url).catch(err => {
                if (retries > 0 && !win.isDestroyed()) {
                    setTimeout(() => loadURLWithRetry(url, retries - 1), 500);
                } else {
                    console.error('Failed to load app:', err);
                }
            });
        };
        loadURLWithRetry('http://localhost:3001');
    }
}

let serverProcess = null;

app.whenReady().then(() => {
    // Start Server in Production
    if (app.isPackaged) {
        try {
            // Server.js is unpacked in app.asar.unpacked alongside node_modules
            const serverPath = path.join(process.resourcesPath, 'app.asar.unpacked', 'server.js');
            const userDataPath = app.getPath('userData');
            const resourcesPath = process.resourcesPath;

            console.log('[Kreo] Starting backend server...');
            console.log('[Kreo] Server path:', serverPath);
            console.log('[Kreo] User data path:', userDataPath);
            console.log('[Kreo] Resources path:', resourcesPath);

            // Check if server.js exists
            const fs = require('fs');
            if (!fs.existsSync(serverPath)) {
                console.error('[Kreo] ERROR: server.js not found at:', serverPath);
                return;
            }

            // Fork the server process
            serverProcess = fork(serverPath, [userDataPath, resourcesPath], {
                cwd: path.join(resourcesPath, 'app.asar.unpacked'),
                env: {
                    ...process.env,
                    NODE_ENV: 'production'
                },
                stdio: ['pipe', 'pipe', 'pipe', 'ipc']
            });

            // Capture server output
            serverProcess.stdout.on('data', (data) => {
                console.log('[Server]', data.toString().trim());
            });

            serverProcess.stderr.on('data', (data) => {
                console.error('[Server Error]', data.toString().trim());
            });

            serverProcess.on('error', (error) => {
                console.error('[Kreo] Failed to start server:', error);
            });

            serverProcess.on('exit', (code, signal) => {
                console.log(`[Kreo] Server process exited with code ${code} and signal ${signal}`);
                serverProcess = null;
            });

            console.log('[Kreo] Server process started with PID:', serverProcess.pid);
        } catch (error) {
            console.error('[Kreo] Exception while starting server:', error);
        }
    }

    // Handle Touch ID
    ipcMain.handle('auth-biometric', async () => {
        if (process.platform === 'darwin' && systemPreferences.canPromptTouchID()) {
            try {
                await systemPreferences.promptTouchID('Authenticate to access Kreo');
                return true;
            } catch (e) {
                console.error('Touch ID failed:', e);
                return false;
            }
        }
        return false; // Not supported or failed
    });

    // Handle Permission Requests
    session.defaultSession.setPermissionRequestHandler((webContents, permission, callback) => {
        if (permission === 'media' || permission === 'geolocation') {
            callback(true);
        } else {
            callback(false);
        }
    });

    createWindow();

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            createWindow();
        }
    });
});

// Handle Deep Links (macOS)
app.on('open-url', (event, url) => {
    event.preventDefault();
    console.log("Received deep link:", url);
    // Expected format: kreo://auth?token=...
    if (url.startsWith('kreo://auth')) {
        const urlObj = new URL(url);
        const token = urlObj.searchParams.get('token');
        if (token) {
            const wins = BrowserWindow.getAllWindows();
            if (wins.length > 0) {
                wins[0].webContents.send('deep-link-auth', token);
                if (wins[0].isMinimized()) wins[0].restore();
                wins[0].focus();
            }
        }
    }
});

// Cleanup server process on quit
app.on('before-quit', () => {
    if (serverProcess) {
        console.log('[Kreo] Terminating server process...');
        serverProcess.kill();
        serverProcess = null;
    }
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});
