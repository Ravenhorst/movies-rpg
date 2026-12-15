SEM vlož schválený export hero.glb. Žádný zástupný GLB není součástí archivu.
Volitelně přilož equipment.json (zatím pouze metadata, ne runtime přepínání výstroje).
hero.config.json: height = herní výška v metrech, yawDegrees = otočení kolem svislé osy;
např. 180, pokud postava chodí pozpátku. clips mapuje idle/walk/slash/cast na přesné názvy animací.
Export: GLB, pouze postava, kostra a animace; bez světel, kamer a podlahy, textury uvnitř GLB.
Nepoužívej Draco/Meshopt/KTX2 kompresi vyžadující externí dekodéry.
Pro výchozí test spusť START.bat z kořene. Pro EXE po přidání assetu znovu spusť BUILD.bat.

Pokud je GLB bez klipu a odpovida dodane MPFB kostre, hra pouzije vlastni animace. Soubor hero.glb se aktualizaci nemeni.
