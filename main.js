// main.js - The Electron Shell for OMEGA
const { app, BrowserWindow } = require('electron');

function createMainWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    backgroundColor: '#0a0a0a', // Deep dark sci-fi background
    autoHideMenuBar: true,      // Hides the ugly Windows menu bar (File, Edit, etc.)
    titleBarStyle: 'hidden',    // Makes the top bar blend in like a native app
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false
    }
  });

  // IMPORTANT: Vite React app hamesha by default 5173 port par chalta hai. 
  // Agar tumhara port alag hai, toh yahan change kar lena.
  win.loadURL('http://localhost:5173'); 
  
  // win.webContents.openDevTools(); // Isko uncomment karna agar error dekhna ho
}

app.whenReady().then(createMainWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});