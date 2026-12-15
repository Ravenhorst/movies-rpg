MOVIES RPG – Civilní hrdina V14 (samostatná studie)

Rozbal do nové složky. VLASY_A_VOUSY.bat vytvoří model a čtyři detailní rendery hlavy.
START.bat vytvoří kompletní sadu renderů. Používá již nainstalovaný Blender a MPFB.
Žádné stahování modelů, textur ani doplňků.

V14 vychází z V13:
- Asymetrická silueta delších vlasů nahoře, vyšší přirozené kouty a zřetelně kratší boky.
- Rozšířený postupný přechod krátkých vlasů; prameny mají společný boční směr do culíku.
- Upravené lícní kosti, oblast tváří, oboční oblouk, nosní hřbet a mírně méně vystouplé rty.
- Algoritmus vousů, jejich hustota, tvar, paleta, materiály a culík jsou převzaty beze změny. Vousy se znovu usadí na upravený obličej.
- Oblečení, obuv, rig, registr výstroje a masky zachovány.

Výstup: civilian-hero.blend, equipment.json, obrázky, asset-sources.txt.
Hra zůstává Alpha 0.1.2; žádný zásah do repozitáře, commit ani tag.
Ověření: syntaxe Pythonu a jednotkové testy. Blender/MPFB není dostupný v prostředí autora;
spuštění, výsledek renderu, shodu s referencí ani export herního modelu zde nelze potvrdit.
Procedurální materiály a průhledné kořínky je nutné před GLB exportem ověřit nebo zapéct.
Runtime výměna equipů není implementována.
