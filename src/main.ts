import './style.css';
import { startGame } from './game.js';
import { version } from '../package.json';
const versionLabel = document.getElementById('version');
if (versionLabel) versionLabel.textContent = version;
async function boot() {
  try {
    const engine = await import('@babylonjs/core');
    await import('@babylonjs/loaders/glTF');
    await startGame(engine);
  } catch (error) {
    console.error(error);
    const title = document.getElementById('loadtitle');
    const detail = document.getElementById('loadtext');
    if (title) title.textContent = 'Chyba při načítání enginu';
    if (detail) detail.textContent = String(error);
  }
}
void boot();
