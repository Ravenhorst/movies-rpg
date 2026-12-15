# Movies RPG – schválený model a herní integrace

Codex slouží pro modely, animace a export z Blenderu; ChatGPT připravuje hru. Použij START_CODEX.txt jako zadání exportu. Aktuální lokální schválený model není přiložen; Character Studio v tomto archivu obsahuje starší V14 jako zálohu.

Pro existující repozitář rozbal ZIP mimo něj a spusť AKTUALIZOVAT.bat. Zachová novější Character Studio, existující soubory modelu, .git a package-lock.json. Před přepsáním ostatních souborů vytvoří zálohu. Vlož hero.glb do public/assets/characters/civilian-male/. Pak SETUP.bat a START.bat.

Při existujícím novějším Character Studiu mají jeho skutečné soubory přednost před staršími instrukcemi V14. V kořeni hry platí AGENTS.md. Žádné automatické Git operace ani změna verze.

Animace klidu, pohybu, seku a Fireballu nyní vznikají přímo ve hře pomocí známé kostry z dodaného výpisu. Codex nemusí upravovat GLB ani herní kód.
