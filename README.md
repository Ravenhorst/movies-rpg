# Movies RPG – 0.1.1
Technologický prototyp 3D RPG. Vizuální scéna vychází z předchozího sandboxu. Ovládání je nyní ve stylu klasických izometrických ARPG. Název hry ani obsah nejsou definitivní.

## Windows – spuštění
1. Rozbal obsah složky `movies-rpg` do lokálního klonu stejnojmenného repozitáře (nesmaž `.git`).
2. Spusť `SETUP.bat` (Node.js a npm musí být nainstalovány). První instalace vyžaduje internet a vytvoří `package-lock.json`; ten patří na Git.
3. Spusť `START.bat` pro vývoj v prohlížeči. Konzoli nech otevřenou. Ukončení Ctrl+C.
4. Volitelně `DESKTOP.bat` sestaví a otevře samostatné desktopové okno Electronu.
5. `BUILD.bat` sestaví Windows x64 portable EXE do `release/`. První build může stahovat nástroje. EXE není podepsané; Windows může zobrazit SmartScreen. Hráč po úspěšném sestavení nepotřebuje Node.js.

## Ovládání
Levé tlačítko – pohyb na cíl, při držení sledování kurzoru; pravé tlačítko – sek směrem ke kurzoru, při držení opakování; kolečko – zoom; L – den/noc; F – fullscreen. Sek ani jiné budoucí ability nesmí zastavit pohyb; sek lze provádět i za chůze. Klávesy 1–9 aktivují sloty hotbaru bez ohledu na české či anglické rozložení (bez Shift); 1 vystřelí Fireball směrem ke kurzoru, 2–9 jsou volné. Sloty lze také rozkliknout myší. Pokud kurzor není dostupný, Fireball letí ve směru postavy. Tři neútočící testovací nepřátelé po zásahu mečem nebo Fireballem zmizí a po třech sekundách se znovu objeví (pokud u nich nestojí hráč). Bez HP, AI a odměn. Provizorní modely a animace; nejde o finální grafiku.

## Vývoj a Git
`src/main.ts` je TypeScriptový vstup; `src/game.js` je převzatá scéna (zatím bez plného typování); `desktop/main.cjs` je Electron. Vite vytváří `dist/`; electron-builder vytváří `release/`. Verze je v `package.json`. Před prvním commitem zkontroluj `git status`, přidej i vygenerovaný `package-lock.json`; nevkládej výstupy buildu. Pro commity a tagy používej existující externí automatizační nástroj s poznámkami z kořenového `changelog_web.txt` a verzí z kořenového `version.txt`. Žádné automatické pushování v BAT souborech. Po přepsání projektu zachovej svůj lockfile a spusť `npm install --package-lock-only --ignore-scripts --offline`, aby se synchronizovala verze; při chybě spusť příkaz bez `--offline`. `npm run check` kontroluje TS vstup a syntaxi JS, `npm run build` provede webový build, `npm run build:win` vytvoří EXE.

## Ověření a omezení
Při přípravě nebyl dostupný npm registr. Závislosti nejsou nainstalované, lockfile nebyl uměle vytvořen, skutečný build, render a EXE ještě nebyly otestovány. Babylon.js 8.0.0 byl zachován kvůli kompatibilitě se starým sandboxem; nejde o tvrzení, že jde o nejnovější verzi. V této etapě není příběh ani finální herní obsah. Navigace má samostatné automatické testy; reálný 3D test je stále nutný. Použité nástroje jsou open source; při distribuci zachovej jejich licenční oznámení.

## Synchronizace pro Git Manager
Kořenový `changelog_web.txt` je zdroj veřejných poznámek. Po každé změně spusť `npm run sync:release`; z `package.json` se vytvoří `version.txt` a obě veřejné kopie v `public/`. `npm run check:release` ověří shodu. Skript nezvyšuje verzi a neprovádí žádné Git operace.

Formát Git Manageru podle funkčního vzoru Absolutely Tanked: `version.txt` obsahuje `Alpha 0.1.1`; `changelog_web.txt` začíná `0.1.1` bez prefixu. Každý bod má předponu `- `, bloky verzí odděluje prázdný řádek. UTF-8 bez BOM, LF. Nepoužívej `---` ani typografické odrážky.
