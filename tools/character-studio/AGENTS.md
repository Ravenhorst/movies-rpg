# Character Studio – lokální modelování a export

Aktuálně je civilní model uživatelem vizuálně schválený. Přiložený V14 je pouze starší záloha. Pokud lokálně existuje novější schválený projekt, nikdy ho nepřepisuj tímto archivem ani znovu neměň vzhled bez souhlasu. Codex má pracovat na skutečném modelu v Blenderu, kostře, animacích a exportu; herní kód připravuje ChatGPT.

Výstup: `public/assets/characters/civilian-male/hero.glb` (relativně ke kořeni hry), pouze postava s vloženými texturami, kostrou, volitelnými animacemi in-place idle/walk/slash/cast. Bez kamer, světel, pomocných objektů, externích dekodérů a cizích assetů. Volitelně `equipment.json`; export ověř renderem, vypiš názvy kostí a klipů, orientaci a měřítko. Neprováděj commit/push ani změnu čísla hry. Výstupní GLB patří do public, pracovní rendery a .blend do ignorovaných složek studia.

Původní instrukce pro vývoj V14 → V15 jsou níže pouze pro historický kontext, nikoliv další aktivní úkol. Řiď se aktuálním kořenovým AGENTS.md.

---

# Movies RPG — předání modelování Codexu

## Úkol a hranice práce
Vytvoř skutečný model civilního hrdiny V15 na základě generátoru V14. Pracuj uvnitř repozitáře movies-rpg, výhradně v `tools/character-studio/`. Nejprve přečti také kořenový AGENTS.md. Tato složka je samostatná pracovní laboratoř modelu, nikoli integrace do hry. Uživatel neumí Blender a nechce provádět ruční modelování. Samostatně upravuj kód, spouštěj Blender, kontroluj skutečné rendery a opravuj zjištěné nedostatky. Na konci předej zdrojový generátor, .blend a rendery. Komunikuj česky.

Hra je 3D izometrické ARPG v Babylon.js inspirované Diablem I/II. Současný civilní muž se propadne do světa osmdesátkových béčkových filmů. Verze hry je Alpha 0.1.2. V15 označuje pouze iteraci modelu. **NENAVYŠUJ verzi hry ani patch, nedělej Git commit, tag, push, ani integraci do hry.** Nezasahuj do souborů mimo `tools/character-studio/` (zejména src/, assets/, public/, package.json, version.txt a kořenové instrukce). Changelog hry zde neměň: žádná změna hry není součástí tohoto úkolu.

## Co je v balíku a co je ověřené
- `generator/` je přesný obsah odevzdaného V14: create_hero.py, groom.py, garment_pattern.py, equipment.py, testy a BAT soubory.
- `backup/original-v14.zip` je nezměněný původní archiv; V13 je přiložen pro návrat a porovnání.
- `baseline/V13/` obsahuje skutečný Blender soubor, registr výstroje, zdroje a čtyři skutečné rendery V13. V13 má uživatelem schválené vousy, ale účes podle hrnce a divný tvar obličeje.
- `baseline/V8-body/` jsou starší rendery V8 pro kontext střihu a siluety oděvu. Nejsou to aktuální rendery hlavy.
- `reference/01-head-target.png` je schválená výtvarná reference hlavy; `02-full-body-target.png` je doplňková vizuální reference celého těla. Obě jsou AI concept art, NE výsledek Blenderu ani zdroj skutečné geometrie. Nepoužívej je jako textury ani jako náhradu modelu.
- Poslední V14 uživatel nemohl poslat kvůli limitu nahrávání. Jeho vizuální kvalita ani lokální výstup nejsou v balíku potvrzeny. Jako první V14 skutečně vyrenderuj. Pokud je přítomen lokální výstup v `baseline/V14-local/`, prohlédni i ten. Nepředpokládej, že V14 je lepší než V13.
- 33 původních jednotkových testů V14 prošlo při přípravě předání. Neověřují vizuální kvalitu.

## Vzhled — pořadí priorit
1. Účes: dospělý muž s hnědými delšími vlasy česanými dozadu a staženými do culíku. Odstraň hrncový obrys, rovnoměrnou čepici, ostrou hranu vlasů, plastové nudle a případné díry či plovoucí kořínky. Cílem je souvislý, objemný a přirozeně vrstvený účes: dominantní objem vpředu/nahoře, plynulý přechod kratších boků, organická vlasová linie, měkké přechody, směr od kořínků do gumičky. Jemné asymetrie, ne náhodný chaos. Culík už byl uživatelem hodnocen dobře — zachovej jeho délku a základní tvar. Ověř napojení na hlavu.
2. Obličej: dospělý muž, nikoli dětské proporce. Podle reference uprav především tvář, nos, lícní kosti, čelist, bradu, nadočnicové oblouky a proporce kolem očí a rtů. Přirozená klidná mimika. Vyhni se grotesknímu zvětšování rysů; zachovej modré oči. Lokální morfy musí držet oční víčka a oční bulvy bez průniků. Posuď zepředu i z profilu.
3. **Vousy jsou schválené od V13.** Zachovej střih krátkého plnovousu, knír, hustotu, hnědou paletu a úzké kotlety. Neměň algoritmus vousů ani jeho parametry bez prokazatelné nutnosti. Při změně anatomie pouze přizpůsob kořínky novému povrchu. Pokud V14 vzhled vousů zhorší, srovnej s V13 a obnov schválený charakter. Barva a materiál vlasů a vousů mají působit jednotně; neupravuj kvůli tomu schválený materiál vousů, přizpůsob vlasy.
4. Zachovej černé tričko, tmavě šedé cargo kraťasy s bočními kapsami, černé tenisky, ponožky, existující tělo a kostru. Neprováděj další výtvarné změny oblečení, pokud neřešíš regresi způsobenou vlastní úpravou. Referenční celotělový obrázek není povolení k přestavbě těla.

## Git a hranice pracovního prostoru
- V repozitáři mají být později verzovatelné pouze zdrojové skripty, testy, BAT a dokumentace tohoto nástroje. Lokální `.gitignore` v této složce už chrání reference, baseline, zálohy, výstupy, rendery, reporty z pokusů, ZIPy a Blender soubory. Neměň kořenový `.gitignore` ani neobcházej ignoraci pomocí `git add -f`.
- Nevytvářej commit, tag, push ani novou větev. Na začátku a na konci zkontroluj `git status --short` z kořene; respektuj uživatelovy existující změny. Nikdy nepoužívej reset --hard, clean ani checkout k odstranění uživatelových změn.
- Nezaměňuj starý herní generátor `tools/create-hero.py` za nový Blender generátor `tools/character-studio/generator/create_hero.py`. Starý zatím neměň. Žádné npm buildy ani synchronizace release nejsou potřeba pro izolovanou studii modelu.
- Archiv pro předání V15 a výsledný .blend zůstávají lokální v ignorované složce delivery/. Až uživatel schválí model a integraci, bude zvlášť rozhodnuto, které finální herní assety patří do Gitu. Nevkládej pracovní reference do runtime ani nepřidávej je do distribučního balíku hry.

## Technická pravidla
- MPFB pouze anatomický základ a vestavěná herní kostra. Vše ostatní vlastní geometrie, procedurální materiály a textury. Žádné cizí asset packy, modely, placené nástroje, stahování textur nebo obrázků. Žádné další generování concept artu. Pracuj se skutečnou geometrií Blenderu.
- Zachovej samostatné sloty a `equipment.py`: chest, legs, feet, hair, beard, eyes, brows. Zachovej jména/ID, pokud to jde; nové díly správně zařaď do registru. Při změně vlasových objektů ověř nově vygenerovaný equipment.json. Oblečení nesmí být napevno sloučené s tělem. Masky těla musí být vratné; odstranění equipu má obnovit příslušnou anatomii. Kostra a skin weights musí zůstat funkční. Výhledově budou i ženské postavy, nevytvářej je teď.
- Výsledek musí být reproducibilní skriptem, ne pouze ruční editací .blend. Zachovej deterministický seed, nebo jej dokumentuj.
- Prohlédni `groom.py` (morfy, hairline, density, sweep, taper) a relevantní úseky `create_hero.py` (generování vlasů, vousů, přenos vah a render). Nekopíruj slepě dosavadní algoritmus: změň geometrii a rozložení pramenů, pokud stávající postup selhává. Sleduj počty polygonů; vysokodetailní geometrie pro studii není automaticky vhodná pro hru. GLB export, pečení shaderů a runtime swapping zatím nejsou hotové ani součástí tohoto úkolu.

## Lokální iterace (Windows)
Blender 5.3.1 + MPFB jsou již nainstalovány. Cesta:
`C:\Program Files\Blender Foundation\Blender 5.3\blender.exe`

1. Ověř přístup k Blenderu, MPFB a lokálním obrázkům. Nepoužívej `--factory-startup`, zachovej nastavení uživatele a aktivaci MPFB. Neinstaluj další doplňky bez souhlasu.
2. Vytvoř kontrolní render V14 bez změny zdrojů, například z `tools/character-studio/` příkazem `cmd /c RENDER_CODEX.bat head`. Skript nečeká na klávesu. Výstupy jsou v `generator/vystup/YYYYMMDD-HHMMSS/`, log v `generator/vystup/codex-render.log`. První výstup označ v poznámkách jako baseline V14. Nezaměň ho s V13.
3. Skutečně si prohlédni čtyři obrázky `04-face.png`, `11-face-profile.png`, `13-face-three-quarter.png`, `09-hair-back.png` dostupným nástrojem pro čtení lokálních obrázků. Pokud to dané prostředí neumožňuje, řekni to a nevymýšlej vizuální zhodnocení. Porovnej se schválenou referencí, vyber konkrétní odchylky.
4. Uprav generátor v `generator/`, zálohuj předchozí pokus mimo zdrojové soubory. Znovu spusť head render ze složky `tools/character-studio/`. Po každé významné úpravě prohlédni výsledky; pokud je nový pokus horší, vrať změnu. Pracuj v několika cílených iteracích podle výsledků, nikoli jen podle počtu testů. Neprohlašuj za hotové na základě kompilace.
5. Testy: z `generator/` spusť `python -m unittest discover -v` nebo odpovídající lokální Python, případně `python -m py_compile create_hero.py groom.py equipment.py garment_pattern.py`. Ověř úspěšný běh Blenderu a existenci výstupu, registr, vazby na rig, chybějící materiály, průniky, normály, kořínky vlasů, kontinuitu vousů a okolí očí. Testuj i krátké vychýlení kostry (bez destrukce klidové pózy). Pokud to nedokážeš ověřit, výslovně uveď.
6. Finální render celé postavy: `cmd /c RENDER_CODEX.bat full`. Prohlédni především přirozený postoj, celotělový přední/zadní pohled a herní vzdálenost; nedopusť regresi oděvu, průniky nebo rozpad vah. Zkontroluj také, že odstranění/výměna slotů v Blenderu neovlivní nesouvisející části těla.

## Výstup V15
- Uprav README generátoru pro V15, stručně popiš skutečné změny a zbývající nedostatky.
- Vytvoř `delivery/V15/` se spustitelným generátorem (všechny potřebné .py a BAT, bez __pycache__), výsledným `civilian-hero.blend`, `equipment.json`, `asset-sources.txt`, skutečnými rendery a `REPORT.md` v češtině. Zabal jej jako `delivery/movies-rpg-civilni-hrdina-v15.zip`. Nezahrnuj do finálního balíčku neúspěšné výstupy nebo další kopie baseline, ponech je v pracovním prostoru pro srovnání.
- REPORT: konkrétní úpravy, skutečně spuštěné testy, cesta k poslednímu renderu, srovnání s V13/V14 a referencí, nedostatky a skutečnosti, které se nepodařilo ověřit. Rozlišuj rendery Blenderu od concept artu. Nevydávej cílový vzhled za dosažený, pokud tomu tak není.
- Žádné zásahy do hry, commit ani změna herní verze.
