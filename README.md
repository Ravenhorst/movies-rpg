# BÉČKO: THE RPG – Alpha 0.1.3
Technologický prototyp 3D RPG. Vizuální scéna vychází z předchozího sandboxu. Ovládání je nyní ve stylu klasických izometrických ARPG. Název hry ani obsah nejsou definitivní.

## Windows – spuštění
1. Rozbal archiv do samostatné složky. Pro aktualizaci existujícího klonu spusť `AKTUALIZOVAT.bat` (výchozí cíl `C:\Git\movies-rpg`); před kopírováním se zeptá, zálohuje přepisované soubory a zachová celé existující Character Studio i lokální model. Pro nový projekt můžeš použít rozbalenou složku přímo.
2. Spusť `SETUP.bat` (Node.js a npm musí být nainstalovány). První instalace vyžaduje internet a vytvoří `package-lock.json`; ten patří na Git.
3. Spusť `START.bat` pro vývoj v prohlížeči. Konzoli nech otevřenou. Ukončení Ctrl+C.
4. Volitelně `DESKTOP.bat` sestaví a otevře samostatné desktopové okno Electronu.
5. `BUILD.bat` sestaví Windows x64 portable EXE do `release/`. První build může stahovat nástroje. EXE není podepsané; Windows může zobrazit SmartScreen. Hráč po úspěšném sestavení nepotřebuje Node.js.

## Ovládání
Levé tlačítko – pohyb na cíl, při držení sledování kurzoru; pravé tlačítko – sek směrem ke kurzoru, při držení opakování; kolečko – zoom; L – den/noc; F – fullscreen. Sek ani jiné budoucí ability nesmí zastavit pohyb; sek lze provádět i za chůze. Klávesy 1–9 aktivují sloty hotbaru bez ohledu na české či anglické rozložení (bez Shift); 1 vystřelí Fireball směrem ke kurzoru, 2–9 jsou volné. Sloty lze také rozkliknout myší. Pokud kurzor není dostupný, Fireball letí ve směru postavy. Tři neútočící testovací nepřátelé po zásahu mečem nebo Fireballem zmizí a po třech sekundách se znovu objeví (pokud u nich nestojí hráč). Bez HP, AI a odměn. Provizorní modely a animace; nejde o finální grafiku.

## Vývoj a Git
`src/main.ts` je TypeScriptový vstup; `src/game.js` je převzatá scéna (zatím bez plného typování); `desktop/main.cjs` je Electron. Vite vytváří `dist/`; electron-builder vytváří `release/`. Verze je v `package.json`. Před prvním commitem zkontroluj `git status`, přidej i vygenerovaný `package-lock.json`; nevkládej výstupy buildu. Pro commity a tagy používej existující externí automatizační nástroj s poznámkami z kořenového `changelog_web.txt` a verzí z kořenového `version.txt`. Žádné automatické pushování v BAT souborech. Po aktualizaci projektu zachovej svůj lockfile a spusť SETUP.bat (`npm install`), protože byla přidána závislost @babylonjs/loaders ve stejné verzi jako core. `npm run check` kontroluje TS vstup a syntaxi JS, `npm run build` provede webový build, `npm run build:win` vytvoří EXE.

## Ověření a omezení
Při přípravě nebyl dostupný npm registr. Závislosti nejsou nainstalované, lockfile nebyl uměle vytvořen, skutečný build, render a EXE ještě nebyly otestovány. Babylon.js 8.0.0 byl zachován kvůli kompatibilitě se starým sandboxem; nejde o tvrzení, že jde o nejnovější verzi. V této etapě není příběh ani finální herní obsah. Navigace má samostatné automatické testy; reálný 3D test je stále nutný. Použité nástroje jsou open source; při distribuci zachovej jejich licenční oznámení.

## Synchronizace pro Git Manager
Kořenový `changelog_web.txt` je zdroj veřejných poznámek. Po každé změně spusť `npm run sync:release`; z `package.json` se vytvoří `version.txt` a obě veřejné kopie v `public/`. `npm run check:release` ověří shodu. Skript nezvyšuje verzi a neprovádí žádné Git operace.

Formát Git Manageru podle funkčního vzoru Absolutely Tanked: `version.txt` obsahuje `Alpha 0.1.2`; `changelog_web.txt` začíná `0.1.2` bez prefixu. Každý bod má předponu `- `, bloky verzí odděluje prázdný řádek. UTF-8 bez BOM, LF. Nepoužívej `---` ani typografické odrážky.

## Záložní model hrdiny
Tvarovaná geometrie je v `src/characters/hero-geometry.js`, načítání kloubů a samostatných slotů v `src/characters/hero.js`. Případná regenerace modelu: `python tools/create-hero.py` (vyžaduje NumPy); hra samotná Python nepotřebuje. Meshy mají lokální souřadnice, klouby mají správné relativní pivoty. `setEquipmentVisible(slot, visible)` umožňuje samostatně skrýt výchozí vizuál slotu; plnohodnotný systém itemů, skinned animace a inventář zatím nejsou hotové. Model byl zkontrolován samostatným softwarovým náhledem v klidové poloze, nikoli běžící hrou.

## Schválený model – zapojení GLB
1. Zkopíruj skutečný schválený export do `public/assets/characters/civilian-male/hero.glb`. Žádný falešný ani provizorní GLB není přiložen.
2. Volitelně přilož `equipment.json` s popisem výstroje (zatím pouze metadata, není to herní inventář).
3. Spusť SETUP.bat a START.bat. Vpravo nahoře `Model: GLB + animace` znamená, že běží vlastní animace kostry; `Model: GLB` znamená načtený export bez našeho procedurálního ovladače; `Model: záložní` znamená chybějící nebo nekompatibilní export. Podrobnosti jsou v konzoli (F12). V režimu EXE asset přidej před BUILD.bat, aby se dostal do dist a EXE.
4. Pokud postava chodí pozpátku, nastav `yawDegrees` na 180 v `hero.config.json`, případně podle exportu na 90/-90. Výchozí herní výška 1,82 m, měřítko je stejné ve všech osách. Podlaha je automaticky srovnána podle nejnižšího bodu exportu. Export musí obsahovat jen postavu; žádné pomocné objekty, kamery nebo světla.
5. Animace jsou volitelné. Automaticky hledáme Idle, Walk, Slash/Attack, Cast/Fireball. Přesný název klipu lze zadat v objektu `clips`, např. `{"idle":"MyIdle","walk":"MyWalk"}`. Export bez klipů se známou MPFB kostrou používá vlastní procedurální animace ze `src/characters/hero-rig-animation.js` (23 kloubů z 53, odvozeno z dodaného výpisu). Neznámá kostra zůstane statická. Naše animace vrství pohyb, sek pravou rukou a Fireball levou rukou. Rychlost kroku vychází ze skutečné uražené vzdálenosti. Zatím je běžná rychlost hry 3,35 m/s; pomalejší krok se projeví při nižší rychlosti, samostatný přepínač chůze zatím není. Pokud budoucí export obsahuje vlastní klipy, použijí se přednostně; celotělové klipy nejsou vrstvené. Připojení meče, úchop prstů, reakce na zásah, smrt a runtime výměna výstroje zůstávají v backlogu.
6. Exportuj samostatný GLB s texturami uvnitř, bez Draco, Meshopt a KTX2 komprese. Vite kopíruje veřejné assety do dist. Desktop používá omezené lokální schéma movies-rpg://bundle místo file://, aby bylo možné načítat i model a JSON bez vypínání webSecurity.

## Character Studio – lokální Blender vývoj
Přiložené zdroje V14 a referenční podklady jsou záloha pro případ nového klonu. Novější lokální práci Codexu nepřepisuj. Codex má pracovat na skutečných modelech, kostrách a animacích; podrobné instrukce viz `START_CODEX.txt`. Nástroj má vlastní `.gitignore`; pracovní rendery a .blend soubory nejsou součástí runtime hry. Blender 5.3.1 a MPFB se používají lokálně. V14 ani následné iterace modelu nejsou číslem vydání hry.

## Pohyb a příprava animací
Po aktualizaci drž levé tlačítko pro okamžité sledování kurzoru na volné ploše. Kliknutí nadále určuje cíl, navigace kolem překážek je zachována. Pokud hrdina jde bokem nebo pozpátku, zkontroluj yawDegrees v hero.config.json.
Spusť ZJISTIT_KOSTRU.bat v kořeni hry; vytvoří hero-rig-report.txt ze skutečného hero.glb. Zkopíruj jeho obsah do chatu pro přípravu animací. Soubor GLB se nemění.

## První animace skutečné kostry
Dodaný výpis: 135 uzlů, 1 skin, 53 kloubů, 81 skinned mesh uzlů, 0 klipů. Hra používá lokální transformace načteného GLB a inverzní kinematiku končetin. Nemění GLB, jeho materiály ani geometrii. Testovací sekvence ověřují délky kostí, normalizaci kvaternionů, kontakt chodidla a nezávislost nohou na schopnostech. Ověř v běžící hře: klidový postoj, rozběh, zastavení, pohyb v různých směrech, sek za běhu, Fireball za běhu, obě schopnosti současně; sleduj průniky oblečení, skluz chodidel, natočení končetin a orientaci. Počet skutečných FPS a deformace modelu nelze potvrdit pouze z výpisu kostry.
