const { app, BrowserWindow, ipcMain, shell, BrowserView } = require('electron');
const path = require('path');
const fs = require('fs');

const linksDataPath = path.join(app.getPath('userData'), 'links.json');
let mainWindow;
let view;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false
    }
  });

  mainWindow.loadFile('index.html');

  // יצירת והגדרת ה-BrowserView
  view = new BrowserView();
  mainWindow.setBrowserView(view);
  
  const sidebarWidth = 300; // רוחב התפריט כפי שמוגדר ב-CSS
  const contentBounds = mainWindow.getContentBounds();
  
  // *** התיקון כאן: x מתחיל אחרי רוחב התפריט ***
  view.setBounds({ x: sidebarWidth, y: 0, width: contentBounds.width - sidebarWidth, height: contentBounds.height });
  view.setAutoResize({ width: true, height: true });

  view.webContents.loadURL('https://www.google.com');

  // טיפול בחלונות קופצים (כמו התחברות OAuth)
  view.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  // התאמת המיקום של ה-BrowserView בעת שינוי גודל החלון
  mainWindow.on('resize', () => {
    const contentBounds = mainWindow.getContentBounds();
    // *** וגם כאן ***
    view.setBounds({ x: sidebarWidth, y: 0, width: contentBounds.width - sidebarWidth, height: contentBounds.height });
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
    view = null;
  });
}

// --- מאזיני IPC ---
ipcMain.on('navigate-to', (event, url) => {
  if (view) {
    view.webContents.loadURL(url);
  }
});

ipcMain.handle('get-links', async () => {
  try {
    const data = fs.readFileSync(linksDataPath, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    const defaultData = [];
    fs.writeFileSync(linksDataPath, JSON.stringify(defaultData, null, 2));
    return defaultData;
  }
});

ipcMain.handle('save-links', async (event, links) => {
  try {
    fs.writeFileSync(linksDataPath, JSON.stringify(links, null, 2));
    return { success: true };
  } catch (error) {
    console.error('Failed to save links:', error);
    return { success: false, error: error.message };
  }
});

// --- מחזור החיים של האפליקציה ---
app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
    }
});