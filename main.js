const { app, BrowserWindow, Tray, Menu, globalShortcut, clipboard, nativeImage, screen } = require('electron');
const path = require('path');

let tray = null;
let win = null;

app.whenReady().then(() => {
  // 不在 Dock 显示
  app.dock?.hide();

  createTray();
  createWindow();

  // 全局快捷键：Command+Shift+Y 唤出/隐藏窗口
  globalShortcut.register('CommandOrControl+Shift+Y', () => {
    if (win.isVisible()) {
      win.hide();
    } else {
      showWindowNearCursor();
    }
  });
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});

// 防止所有窗口关闭时退出
app.on('window-all-closed', (e) => e.preventDefault());

function createTray() {
  // 用文字图标
  const icon = nativeImage.createFromDataURL(makeTrayIcon());
  tray = new Tray(icon);
  tray.setToolTip('言之有理 - AI沟通优化 (⌘⇧Y)');

  const menu = Menu.buildFromTemplate([
    {
      label: '打开优化窗口',
      accelerator: 'CommandOrControl+Shift+Y',
      click: () => showWindowNearCursor(),
    },
    { type: 'separator' },
    {
      label: '退出',
      click: () => {
        tray.destroy();
        app.exit(0);
      },
    },
  ]);

  tray.setContextMenu(menu);
  tray.on('click', () => {
    if (win.isVisible()) {
      win.hide();
    } else {
      showWindowNearCursor();
    }
  });
}

function createWindow() {
  win = new BrowserWindow({
    width: 400,
    height: 560,
    show: false,
    frame: false,
    resizable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    vibrancy: 'under-window',
    visualEffectState: 'active',
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
    },
  });

  win.loadFile(path.join(__dirname, 'index.html'));

  win.on('blur', () => {
    win.hide();
  });
}

function showWindowNearCursor() {
  const { x, y } = screen.getCursorScreenPoint();
  const display = screen.getDisplayNearestPoint({ x, y });
  const { width: sw, height: sh } = display.workAreaSize;
  const wx = display.workArea.x;
  const wy = display.workArea.y;

  const winW = 400;
  const winH = 560;

  let posX = x - winW / 2;
  let posY = y - winH - 10;

  // 边界检查
  if (posX < wx) posX = wx + 8;
  if (posX + winW > wx + sw) posX = wx + sw - winW - 8;
  if (posY < wy) posY = y + 20;

  win.setPosition(Math.round(posX), Math.round(posY));
  win.show();
  win.focus();
}

// 供渲染进程调用——读剪贴板
const { ipcMain } = require('electron');

ipcMain.handle('get-clipboard', () => clipboard.readText());
ipcMain.handle('set-clipboard', (_, text) => {
  clipboard.writeText(text);
  return true;
});
ipcMain.handle('hide-window', () => win.hide());

// 简单内联生成菜单栏图标 (16x16 PNG base64)
function makeTrayIcon() {
  // 返回一个 16x16 的蓝色 ✦ 图标 base64
  // 使用 Canvas 绘制
  const { createCanvas } = (() => {
    try { return require('canvas'); } catch { return null; }
  })() || {};

  if (createCanvas) {
    const c = createCanvas(16, 16);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#1366EC';
    ctx.font = 'bold 13px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('✦', 8, 8);
    return c.toDataURL();
  }

  // 备用：1x1透明像素，图标会自动用toolTip显示
  return 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
}
