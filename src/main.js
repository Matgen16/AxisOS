const { app, BrowserWindow, ipcMain } = require('electron');
const { exec } = require('child_process');
const path = require('path');
const fs = require('fs');
const os = require('os');

// Keep a global reference so IPC handlers can re-focus after Steam launches
let mainWindow = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    fullscreen: false,
    width: 1280,
    height: 720,
    minWidth: 800,
    minHeight: 450,
    backgroundColor: '#080c0e',
    titleBarStyle: 'hidden',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: false,
      webviewTag: true,
      preload: path.join(__dirname, 'preload.js'),
    },
  });
  mainWindow.loadFile(path.join(__dirname, 'index.html'));
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.key === 'F11') mainWindow.setFullScreen(!mainWindow.isFullScreen());
  });
}

// ── IPC: Launch app ───────────────────────────
ipcMain.handle('launch-app', async (event, appPath) => {
  return new Promise((resolve) => {
    const isSteamUrl = appPath.startsWith('steam://');

    if (isSteamUrl) {
      // Pre-launch Steam silently (no window, no focus steal) if not already running.
      const steamBin = '/Applications/Steam.app/Contents/MacOS/steam_osx';
      const steamExists = fs.existsSync(steamBin);

      exec('pgrep -x steam_osx', (pErr) => {
        const steamRunning = !pErr;
        const openUrl = () => {
          exec(`open "${appPath}"`, (err2) => {
            // Re-focus Axis after a short delay so macOS doesn't jump to Steam's display
            setTimeout(() => {
              if (mainWindow && !mainWindow.isDestroyed()) {
                mainWindow.focus();
                mainWindow.moveTop();
              }
            }, 800);
            resolve({ ok: !err2, error: err2?.message });
          });
        };

        if (!steamRunning && steamExists) {
          // Start Steam hidden, then open the URL once it's ready
          exec(`"${steamBin}" -silent &`, () => setTimeout(openUrl, 2500));
        } else {
          openUrl();
        }
      });
      return;
    }

    const cmd = appPath.startsWith('/') ? `open "${appPath}"` : `open -a "${appPath}"`;
    exec(cmd, (err) => {
      setTimeout(() => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.focus();
          mainWindow.moveTop();
        }
      }, 600);
      resolve({ ok: !err, error: err?.message });
    });
  });
});

// ── IPC: List /Applications with icons ────────
ipcMain.handle('list-apps', async () => {
  return new Promise((resolve) => {
    exec('ls /Applications', async (err, stdout) => {
      if (err) return resolve([]);
      const appNames = stdout.split('\n').filter(f => f.endsWith('.app'));
      const apps = [];
      for (const fileName of appNames) {
        const appPath = `/Applications/${fileName}`;
        const name = fileName.replace('.app', '');
        const iconData = await extractAppIcon(appPath, name);
        apps.push({ name, path: appPath, icon: iconData });
      }
      resolve(apps);
    });
  });
});

async function extractAppIcon(appPath) {
  return new Promise((resolve) => {
    const plistPath = `${appPath}/Contents/Info.plist`;
    exec(`defaults read "${plistPath}" CFBundleIconFile 2>/dev/null`, (err, iconFile) => {
      if (err || !iconFile.trim()) return resolve(null);
      let iconName = iconFile.trim();
      if (!iconName.endsWith('.icns')) iconName += '.icns';
      const icnsPath = `${appPath}/Contents/Resources/${iconName}`;
      if (!fs.existsSync(icnsPath)) return resolve(null);
      const tmpPng = `/tmp/axis_icon_${Date.now()}.png`;
      exec(`sips -s format png "${icnsPath}" --out "${tmpPng}" --resampleWidth 128 2>/dev/null`, (err2) => {
        if (err2 || !fs.existsSync(tmpPng)) return resolve(null);
        try {
          const data = fs.readFileSync(tmpPng);
          fs.unlinkSync(tmpPng);
          resolve('data:image/png;base64,' + data.toString('base64'));
        } catch { resolve(null); }
      });
    });
  });
}

// ── IPC: Steam game library ───────────────────
// Reads installed games from all Steam library folders.
// Returns [{ appid, name, header }]
ipcMain.handle('get-steam-games', async () => {
  return new Promise((resolve) => {
    const primaryLib = path.join(
      os.homedir(), 'Library', 'Application Support', 'Steam', 'steamapps'
    );

    const libPaths = [primaryLib];

    // Also check any extra library folders the user added in Steam
    const vdfPath = path.join(primaryLib, 'libraryfolders.vdf');
    if (fs.existsSync(vdfPath)) {
      try {
        const vdf = fs.readFileSync(vdfPath, 'utf8');
        for (const m of vdf.matchAll(/"path"\s+"([^"]+)"/gi)) {
          const extra = path.join(m[1], 'steamapps');
          if (!libPaths.includes(extra) && fs.existsSync(extra)) libPaths.push(extra);
        }
      } catch (_) {}
    }

    const games = [];
    const seen  = new Set();

    for (const libPath of libPaths) {
      if (!fs.existsSync(libPath)) continue;
      let files;
      try { files = fs.readdirSync(libPath); } catch (_) { continue; }

      for (const file of files) {
        if (!file.startsWith('appmanifest_') || !file.endsWith('.acf')) continue;
        try {
          const acf = fs.readFileSync(path.join(libPath, file), 'utf8');
          const appidMatch = acf.match(/"appid"\s+"(\d+)"/i);
          const nameMatch  = acf.match(/"name"\s+"([^"]+)"/i);
          const stateMatch = acf.match(/"StateFlags"\s+"(\d+)"/i);
          if (!appidMatch || !nameMatch) continue;

          const appid = appidMatch[1];
          if (seen.has(appid)) continue;
          seen.add(appid);

          // StateFlags 4 = fully installed; skip partial installs
          const flags = stateMatch ? parseInt(stateMatch[1], 10) : 0;
          if (flags !== 4) continue;

          games.push({
            appid,
            name: nameMatch[1],
            header: `https://cdn.cloudflare.steamstatic.com/steam/apps/${appid}/header.jpg`,
          });
        } catch (_) {}
      }
    }

    games.sort((a, b) => a.name.localeCompare(b.name));
    resolve(games);
  });
});

// ── IPC: Volume ───────────────────────────────
ipcMain.handle('get-volume', async () => {
  return new Promise((resolve) => {
    exec('osascript -e "output volume of (get volume settings)"', (err, stdout) => {
      resolve(err ? 50 : parseInt(stdout.trim(), 10));
    });
  });
});
ipcMain.handle('set-volume', async (event, level) => {
  const vol = Math.max(0, Math.min(100, Math.round(level)));
  exec(`osascript -e "set volume output volume ${vol}"`);
  return vol;
});
ipcMain.handle('toggle-mute', async () => {
  return new Promise((resolve) => {
    exec('osascript -e "output muted of (get volume settings)"', (err, stdout) => {
      const muted = stdout.trim() === 'true';
      exec(`osascript -e "set volume output muted ${!muted}"`);
      resolve(!muted);
    });
  });
});

app.whenReady().then(createWindow);
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
