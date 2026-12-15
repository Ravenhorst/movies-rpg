# Changelog
## 0.1.3 – úvod tech dema
- Po konci dema se dá objevit tajný závěr s Davidem.
- Web Audio přednačítá 31 OGG. Kroky vycházejí z uražené vzdálenosti, zásahy a dopady z kolizí. Světlo čepele se při zasouvání ztlumí bez změny seznamu světel ve scéně.
- Přibyly zvuky soubojů, kroků a ohňů, hudba v úvodu a znělka při příchodu Davida. Demo lze spustit bez zvuků a během hry zvuk ikonou reproduktoru vypnout i zapnout.
- Světelný meč bzučí a při kontaktu se zdí prská. Přepínání čepele je plynulejší.
- Načítání doprovázejí narážky na filmy a seriály z 80. let.
- BÉČKO: THE RPG má nové logo a přepracované úvodní menu s tlačítkem Spustit demo.
- Po kliknutí na Spustit demo ukazuje pruh pod logem průběh načítání. Rozhovor začne až po přípravě portrétů a 3D scény.
- Hotbar má nové ikony. Plameny loučí jsou užší a při dotyku světelné čepele se zdí vzniká žhavá stopa, která postupně černá.
- Hrdina mění výbavu u pasu a při pohybu se mu pohupuje culík. Čepel s bílým jádrem a volitelnou barvou záře se vysouvá, zasouvá a při švihu nechává bílou stopu.
- Hrdina začíná se světelným mečem. Na hotbaru je hod plechovkou piva (1), meč (2), světelný meč (3) a pálka (4).
- Nad ovládáním jasu si vyberete barvu světelného meče. Hra si ji zapamatuje.
- Výchozí jas je 30 %. Kárům ve tmě rudě svítí oči.
- Po každém poraženém Károvi zůstane krátký červený obláček. Po desátém přijde David od dveří. Po rozhovoru lze dál procházet síní nebo se tlačítkem Ukončit hru vrátit do menu.
- Počítadlo v rohu ukazuje postup a tlačítko Spustit demo se při najetí zvýrazní.
- Menu s logem, dialogy z intro.json a portréty tří postav. Pozastavení simulace a vstupů do potvrzení hrdinovy repliky.

## 0.1.2 – stylizovaný hrdina a modulární základ
- Potisk na hrudi hrdiny používá druhou sadu UV souřadnic. Jednotné mapování zad odstraňuje čáru při oddálení kamery.
- Tři hlídky sdílejí model NPC 01 V4 z npc01.glb a mají samostatné kostry a trasy. Opraveny váhy nohavic a pohyb paží. Po porážce se hlídky znovu objeví.
- Upravená rotace zápěstí a poloha prstů hrdiny při držení meče.
- Posuvník jasu s uložením volby, tmavší výchozí síň a vrstvené plameny nad uhlíky.
- Opraveno zablokování startu při limitu 12 uniformních bloků vrcholového shaderu. Rozdělení osvětlení podle polohy snížilo maximum z 11 na 7 světel na materiál. Načítání rozlišuje model, výstroj a přípravu scény.
- Uzavřená kamenná síň s osmi loučemi a centrálním ohništěm. Vlastní barevná a normálová textura kamene, animovaný shader plamenů, jiskry a bodová světla. Kamera podporuje tažení prostředním tlačítkem a Shift s kolečkem. Přední stěny se při otáčení skryjí se zachováním kolizí. Doplněny testy hranic, obcházení ohniště a kamery.
- Samostatná herní rekvizita Starlight ve formátu GLB se šesti PBR materiály a lokální mapou odrazů. Procedurální animace pravé ruky s navázáním na hand_r, plynulou dráhou zápěstí a návratem do postoje. Původní oblouk zůstává pro záložní model. Časování a detekce zásahů beze změny.
- Procedurální běh MPFB má cyklus 2,30 m v měřítku kostry, odvalení přes špičku, letovou fázi, protisměrný pohyb ramen a pánve a volitelné ohnutí prstů. Rychlost pohybu a GLB beze změny.
- Kompletní náhrada provizorní hranaté postavy vlastním tvarovaným modelem (42 460 trojúhelníků včetně výstroje), se samostatnou geometrií obličeje, vlasů, rukou, oděvu a kovových plátů, zaoblených bot, skládaného pláště a souvislé broušené čepele.
- Odstraněna chyba, při níž byly souřadnice některých částí brnění zadány vůči celé postavě a následně ještě posunuty nad hlavu rodičovským uzlem.
- Geometrie a hierarchie kloubů přesunuty do samostatného modulu `src/characters/`; zdrojový generátor `tools/create-hero.py` používá NumPy pouze při tvorbě assetu, nikoli při běhu hry. Vygenerovaná geometrie je přímo součástí aplikace.
- Všechny vrcholy jsou převedeny z klidové polohy do lokálních souřadnic odpovídajícího kloubu. Oddělené sloty pro hlavu, vlasy, hrudník, plášť, opasek, nohy, kalhoty, ramena, rukavice, boty a zbraně; výchozí výstroj lze skrývat po slotech. Jde o artikulovanou hierarchii meshů, nikoli o finální skinned rig ani hotový inventář.
- Základní chůze a sek zachovány, doplněna krátká animace levé ruky při Fireballu. Ability nadále nepřerušují pohyb; pravidla zásahů, navigace a nepřátelé se nemění.
- Ověřen samostatný softwarový náhled geometrie zepředu i z izometrie, odstraněny viditelné průniky plátů a vlasů v klidové poloze. Přidáno pět testů geometrie a hierarchie uzlů; celkem 31 automatických testů. Render v Babylon.js, deformace při animaci a Windows EXE nadále čekají na lokální ověření.
- Verze zůstává 0.1.2; stručné veřejné poznámky a povinné kořenové soubory Git Manageru synchronizovány.

- Připraven runtime import schváleného civilního hrdiny z `public/assets/characters/civilian-male/hero.glb` s lokální konfigurací výšky, orientace a klipů. Babylon.js core i glTF loader ve verzi 8.0.0; při nedostupnosti/selhání importu se použije původní model. Zobrazen stav modelu v HUD.
- Logika pohybu, zásahů, efektu seku a Fireballu je nezávislá na dostupnosti klipů. Import přebírá skutečné materiály a kostru; nepřidává neověřený meč, vlastní animace ani inventář. Chybějící klipy jsou vizuálně statické nebo použijí dostupné idle/walk. Celotělové klipy se střídají, nejsou vrstvené.
- Desktop používá lokální omezené schéma pro načítání veřejných assetů z dist. Přidán bezpečný aktualizační postup se zachováním lokálního Character Studia, modelu, Gitu a lockfile.
- Ověřeno 38 JS testů (31 původních, 7 nových). Reálný GLB nebyl dodán; npm registr není dostupný, build, Blender export a skutečný render zůstávají neověřené. Verze stále 0.1.2.

- Přímé sledování kurzoru každý snímek na průchozí ploše; A* zůstává pro překážky. Přesná koncová pozice při uvolnění myši, menší kolizní kroky a rychlejší natáčení. Normalizace souřadnic myši vzhledem k rozlišení vykreslovacího bufferu. Časový krok omezen na 150 ms místo 50 ms, aby pohyb při 7–20 FPS nezpomaloval úměrně FPS.
- Přidán ZJISTIT_KOSTRU.bat a tools/hero-rig-report.mjs: lokální výpis skutečné GLB kostry, rodičů, transformací a klipů bez Codexu. Nové animace zatím nevytvořeny.

- Podle skutečného výpisu MPFB kostry (53 kloubů, 0 klipů) doplněny vlastní in-place animace 23 kloubů přes propojené glTF TransformNodes. Dvoučlánková IK končetin, plynulý přechod klid/pohyb, rychlost kroku podle uražené vzdálenosti, přirozenější klidová poloha paží, samostatné vrstvy seku a Fireballu. GLB se nemění. Importované klipy mají přednost; nekompatibilní rig zůstane bezpečně statický.
- 9 nových testů se skutečnými klidovými transformacemi z výpisu (55 JS testů celkem). Ověřena matematika IK a FK, návaznost kroku, normované kvaterniony, zachování délky končetin a nezávislost pohybu na útoku. Skutečné deformace, kvalita animace a FPS v Babylon.js zatím lokálně neověřeny. Meč, úchop prstů, zásah a smrt nejsou součástí této iterace.

## 0.1.1 – izometrické ovládání a zkušební boj
- Nahrazení WASD a volné kamery pohybem myší a pevnou izometrickou perspektivou s plynulým zoomem.
- Kliknutí i držení levého tlačítka; navigace A* kolem statických překážek s vyhlazením trasy.
- Pravé tlačítko spouští provizorní sek směrem ke kurzoru, držení útok opakuje; přidán meč a vizuální efekt.
- Zachováno prostředí, nastavení kvality a den/noc. Verze v pravém dolním rohu.
- Přidán veřejný changelog a pravidla pro externí Git automatiku; testy navigace.
- Oprava registrace tlačítek myši: Pointer Events v capture fázi, podpora souběžného držení tlačítek a uvolnění mimo scénu. Zoom zachován.
- Oddělení pohybu a seku: útok neruší trasu ani neblokuje plánování a posun. Směr pohybu řídí dolní část těla, směr útoku horní část a efekt seku.
- Přidány regresní testy pohybu během útoku, souběžných vstupů a opakování seku.
- Ověření: syntaxe, automatické testy navigace, vstupu a pohybu s útokem; skutečné 3D zobrazení a EXE neověřeny.

- Přidáni tři neútočící provizorní nepřátelé; zásah mečem nebo Fireballem je skryje, po třech sekundách se znovu objeví, pokud místo neblokuje hráč.
- Detekce zásahu mečem odpovídá směru a aktivní fázi seku, respektuje překážky. Fireball letí směrem ke kurzoru a končí na prvním zásahu, překážce nebo po vypršení životnosti.
- Přidán devítimístný hotbar s ikonou Fireballu ve slotu 1, zvýrazněním stisknutého slotu a fyzickými kódy Digit1–Digit9 pro CZ/EN klávesnice; podporována numerická klávesnice. Ability neblokují pohyb.
- Přidány testy klávesových vstupů, zásahů a respawnu; skutečný render nového obsahu neověřen.

- Doplněny povinné kořenové soubory Git Manageru (`version.txt`, `changelog_web.txt`) a synchronizace veřejných kopií; kontrola shody verzí před buildem. Bez změny herních funkcí.

- Opraven formát webového changelogu podle funkčního vzoru Absolutely Tanked: holá verze, ASCII pomlčky a prázdné řádky mezi verzemi. Synchronizace ověřuje celý formát, nikoli pouze shodu hlavičky.

## 0.1.0 – první verze repozitáře
- Převzetí původní samostatné technologické demonstrace do struktury npm/Vite.
- TypeScriptový vstup, lokální import Babylon.js, původní testovací scéna v JavaScriptu.
- Desktopový obal Electron a konfigurace přenosného Windows EXE.
- BAT skripty, pravidla vývoje a Git ignore.
- Stav ověření: kontrola zdrojové syntaxe a struktury; instalace závislostí, render a Windows EXE čekají na lokální ověření.
