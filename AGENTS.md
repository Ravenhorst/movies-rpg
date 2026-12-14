# Movies RPG – pravidla vývoje
- Projekt: soukromý repozitář movies-rpg; pracovní název není definitivní název hry.
- Uživatel rozhoduje o příběhu, postavách, světě, pravidlech a vizuálním směru. Bez schválení nevymýšlej nové herní systémy ani obsah.
- Stack: Babylon.js, Vite, TypeScript (stávající sandbox je převzatý JavaScript), Electron pro Windows x64. Používej open-source nástroje bez povinných poplatků.
- Verzování: package.json je jediný zdroj verze; každá schválená vydaná změna zvýší verzi; MINOR jen u zásadních systémů, PATCH jinak. Záznam do CHANGELOG.md; synchronizuj package-lock.json.
- Do Gitu patří zdrojový kód, potřebné herní assety, dokumentace a package-lock.json. Nepřidávej node_modules, dist, release, ZIP, EXE, pomocné rendery a screenshoty. Velké assety řeš před commitem (GitHub limit 100 MB na soubor, případně LFS po schválení).
- Nezaměňuj kontrolu syntaxe za funkční test. Před potvrzením funkčnosti spusť npm run check, npm run build a reálný 3D test, případně Windows build. Zaznamenej chyby i neprovedené testy.
- První cíl: ověřit lokální spuštění, kameru, pohyb, kolize, osvětlení, kvalitu a výkon; zatím bez příběhu a soubojů.
- Žádné závislosti na vlastním hostingu, runtime CDN ani PIPNI. První npm instalace a první balení vyžadují internet.
- Git: změny commituj a pushuj pouze podle instrukcí uživatele. Nepřepisuj existující historii a neukládej přístupové údaje do repozitáře.
