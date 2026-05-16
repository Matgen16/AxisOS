# ⬡ Axis OS — Setup Guide

Welcome! This guide will get Axis OS running on your Mac in about 5 minutes.

---

## Step 1: Install Node.js

Node.js is what runs Electron (the engine behind Axis OS).

1. Go to **https://nodejs.org**
2. Download the **LTS** version (the big green button)
3. Open the downloaded file and follow the installer
4. When done, open **Terminal** (search for it in Spotlight with Cmd+Space)
5. Type this and press Enter to confirm it worked:
   ```
   node --version
   ```
   You should see something like `v20.x.x`

---

## Step 2: Open the Axis OS folder in Terminal

1. Open **Terminal**
2. Type `cd ` (with a space after it), then drag the `axis-os` folder into the Terminal window
3. Press Enter

---

## Step 3: Install dependencies

In Terminal, type:
```
npm install
```

This downloads Electron. It may take a minute. You'll see a progress bar.

---

## Step 4: Run Axis OS!

```
npm start
```

The app will open. Plug in your Xbox controller (or DualSense via USB or Bluetooth) and the status dot in the top-right will turn green.

---

## Controls

| Controller         | Action              |
|--------------------|---------------------|
| Left Stick / D-pad | Navigate            |
| A / Cross          | Select              |
| B / Circle         | Back                |
| LB / L1            | Previous tab        |
| RB / R1            | Next tab            |

Keyboard fallback: Arrow keys, Enter, Escape

---

## Tips

- Press **F11** to toggle fullscreen (TV mode!)
- On the YouTube tab, paste a YouTube URL or search to load videos
- The controller dot in the top-right corner shows connection status

---

## Project Structure

```
axis-os/
├── package.json       ← App config & dependencies
└── src/
    ├── main.js        ← Electron setup (the "backend")
    ├── index.html     ← The UI structure
    ├── style.css      ← All the visuals
    ├── controller.js  ← Controller input engine
    └── app.js         ← Navigation, tabs, YouTube logic
```

---

## Coming Next

- [ ] App launcher (auto-detect installed macOS apps)
- [ ] Steam launch with Big Picture mode
- [ ] Netflix / Disney+ tabs
- [ ] Custom backgrounds and themes
- [ ] Windows x86_64 build support
# AxisOS
# AxisOS
