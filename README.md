# Movies RPG – 0.1.0
Technologický prototyp 3D RPG. První verze repozitáře, nikoli nová herní demonstrace: vizuální scéna vychází z předchozího samostatného sandboxu. Název hry ani obsah nejsou definitivní.

## Windows – spuštění
1. Rozbal obsah složky `movies-rpg` do lokálního klonu stejnojmenného repozitáře (nesmaž `.git`).
2. Spusť `SETUP.bat` (Node.js a npm musí být nainstalovány). První instalace vyžaduje internet a vytvoří `package-lock.json`; ten patří na Git.
3. Spusť `START.bat` pro vývoj v prohlížeči. Konzoli nech otevřenou. Ukončení Ctrl+C.
4. Volitelně `DESKTOP.bat` sestaví a otevře samostatné desktopové okno Electronu.
5. `BUILD.bat` sestaví Windows x64 portable EXE do `release/`. První build může stahovat nástroje. EXE není podepsané; Windows může zobrazit SmartScreen. Hráč po úspěšném sestavení nepotřebuje Node.js.

## Ovládání
WASD / šipky – pohyb; Shift – běh; pravá myš – rotace kamery; kolečko – zoom; C – změna perspektivy; L – den/noc; F – fullscreen. Provizorní modely a animace; nejde o finální grafiku.

## Vývoj a Git
`src/main.ts` je TypeScriptový vstup; `src/game.js` je převzatá scéna (zatím bez plného typování); `desktop/main.cjs` je Electron. Vite vytváří `dist/`; electron-builder vytváří `release/`. Verze je v `package.json`. Před prvním commitem zkontroluj `git status`, přidej i vygenerovaný `package-lock.json`; nevkládej výstupy buildu. Žádné automatické pushování v BAT souborech. `npm run check` kontroluje TS vstup a syntaxi JS, `npm run build` provede webový build, `npm run build:win` vytvoří EXE.

## Ověření a omezení
Při přípravě nebyl dostupný npm registr. Závislosti nejsou nainstalované, lockfile nebyl uměle vytvořen, skutečný build, render a EXE ještě nebyly otestovány. Babylon.js 8.0.0 byl zachován kvůli kompatibilitě se starým sandboxem; nejde o tvrzení, že jde o nejnovější verzi. V této etapě není příběh ani herní obsah. Použité nástroje jsou open source; při distribuci zachovej jejich licenční oznámení.
