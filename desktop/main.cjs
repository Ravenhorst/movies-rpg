const { app, BrowserWindow, Menu, protocol, net } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { resolveBundlePath } = require('./bundle-path.cjs');
// A standard local origin for modules, fetch and GLB requests; no insecure
// file access flags, network listener, or Node access from the renderer.
protocol.registerSchemesAsPrivileged([{scheme:'movies-rpg',privileges:{standard:true,secure:true,supportFetchAPI:true,corsEnabled:true,stream:true}}]);
function createWindow() {
  const win = new BrowserWindow({ width: 1440, height: 900, minWidth: 800, minHeight: 600, backgroundColor: '#131a22', webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true } });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event) => event.preventDefault());
  win.loadURL('movies-rpg://bundle/index.html').catch(console.error);
}
app.whenReady().then(() => {
  const dist=path.join(__dirname,'..','dist');
  protocol.handle('movies-rpg',async request=>{
    const file=resolveBundlePath(dist,request.url);
    if(!file || !['GET','HEAD'].includes(request.method))return new Response('Not found',{status:404});
    try{return await net.fetch(pathToFileURL(file).href,{method:request.method});}catch{return new Response('Not found',{status:404});}
  });
  app.setAppUserModelId('local.moviesrpg.game');Menu.setApplicationMenu(null);createWindow();app.on('activate',()=>{if(!BrowserWindow.getAllWindows().length)createWindow();});
});
app.on('window-all-closed',()=>{if(process.platform!=='darwin')app.quit();});
