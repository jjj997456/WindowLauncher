const { app, BrowserWindow, ipcMain, shell } = require('electron');
const fs = require('fs');
const path = require('path');
const { Client } = require('minecraft-launcher-core');
const { Auth } = require('msmc');

const FORGE = { '1.20.1': '47.2.0', '1.19.4': '45.1.0' };
let win, account, busy = false;
const root = () => path.join(app.getPath('appData'), '.windowlauncher');
const instance = id => path.join(root(), 'instances', id);
const send = text => win && !win.isDestroyed() && win.webContents.send('status', text);

async function get(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error('Не удалось скачать: ' + url);
  return r;
}

async function login() {
  const xbox = await new Auth('select_account').launch('electron');
  account = await xbox.getMinecraft();
  if (!account.profile || !account.profile.name) throw new Error('На аккаунте нет Minecraft Java');
  return account.profile.name;
}

async function loaderOptions(mc, loader) {
  if (loader === 'Fabric') {
    const base = 'https://meta.fabricmc.net/v2/versions/loader/' + mc;
    const list = await (await get(base)).json();
    const profile = await (await get(`${base}/${list[0].loader.version}/profile/json`)).json();
    const dir = path.join(root(), 'versions', profile.id);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, profile.id + '.json'), JSON.stringify(profile));
    return { version: { number: mc, type: 'release', custom: profile.id } };
  }
  const v = `${mc}-${FORGE[mc]}`;
  const jar = path.join(root(), 'forge', `forge-${v}-installer.jar`);
  if (!fs.existsSync(jar)) {
    send('Скачиваю Forge…');
    const r = await get(`https://maven.minecraftforge.net/net/minecraftforge/forge/${v}/forge-${v}-installer.jar`);
    fs.mkdirSync(path.dirname(jar), { recursive: true });
    fs.writeFileSync(jar, Buffer.from(await r.arrayBuffer()));
  }
  return { version: { number: mc, type: 'release' }, forge: jar };
}

ipcMain.handle('login', login);
ipcMain.handle('play', async (_e, { mc, loader, ram }) => {
  if (busy) return;
  busy = true;
  try {
    if (!account) await login();
    const id = `${mc}-${loader}`;
    fs.mkdirSync(path.join(instance(id), 'mods'), { recursive: true });
    send('Готовлю файлы…');
    const client = new Client();
    client.on('progress', p => send(`Загрузка ${p.type}: ${p.task}/${p.total}`));
    client.on('debug', t => console.log(t));
    client.on('data', t => console.log(t));
    client.on('close', code => { busy = false; send(code ? `Игра закрылась с ошибкой (код ${code})` : ''); });
    const proc = await client.launch({
      ...(await loaderOptions(mc, loader)),
      authorization: account.mclc(),
      root: root(),
      memory: { max: ram + 'G', min: '1G' },
      overrides: { gameDirectory: instance(id) }
    });
    if (!proc) throw new Error('Не запустилось. Проверь, что установлена Java 17');
    send('Игра запущена');
  } catch (e) {
    busy = false;
    send('Ошибка: ' + (e.message || e));
  }
});
ipcMain.handle('mods', (_e, id) => {
  const dir = path.join(instance(id), 'mods');
  fs.mkdirSync(dir, { recursive: true });
  return fs.readdirSync(dir).filter(f => f.endsWith('.jar'));
});
ipcMain.handle('openMods', (_e, id) => {
  const dir = path.join(instance(id), 'mods');
  fs.mkdirSync(dir, { recursive: true });
  return shell.openPath(dir);
});
ipcMain.on('window', (_e, a) => {
  if (a === 'min') win.minimize();
  else if (a === 'max') win.isMaximized() ? win.unmaximize() : win.maximize();
  else win.close();
});

app.whenReady().then(() => {
  win = new BrowserWindow({
    width: 1280, height: 720, minWidth: 1000, minHeight: 640, frame: false,
    backgroundColor: '#15161d',
    webPreferences: { preload: path.join(__dirname, 'preload.js') }
  });
  win.loadFile('index.html');
});
app.on('window-all-closed', () => app.quit());
