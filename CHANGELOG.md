# Changelog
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
