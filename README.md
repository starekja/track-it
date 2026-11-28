# Track-it

Osobní PWA na evidenci odpracovaných hodin. Data zůstávají v telefonu (IndexedDB), bez serveru a bez účtu.
Zadání a pravidla: [CLAUDE.md](CLAUDE.md).

## Vývoj

```powershell
npm install
npm run dev      # vývojový server, adresa i pro iPhone ve stejné Wi-Fi (Network: http://192.168.x.x:5173)
npm test         # testy (svátky, fond, oběd, přesčasy, CSV, záloha)
npm run build    # produkční build do dist/
npm run preview  # vyzkoušení buildu včetně offline režimu
npm run icons    # znovu vygenerovat ikony z public/icon.svg
```

## Nasazení na GitHub Pages (jednou)

1. Na GitHubu založ nový repozitář, např. `track-it` (může být soukromý jen s placeným účtem; pro bezplatné Pages musí být veřejný – data v něm ale nejsou, jen kód).
2. V repozitáři: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. Propoj složku s repozitářem a nahraj kód:
   ```powershell
   git remote add origin https://github.com/<tvuj-ucet>/track-it.git
   git push -u origin main
   ```
4. V záložce **Actions** se spustí „Nasazení na GitHub Pages“ (testy, build, nasazení). Za 1–2 minuty je aplikace na
   `https://<tvuj-ucet>.github.io/track-it/`.

Každý další `git push` aplikaci znovu nasadí. Na iPhonu se nová verze načte při příštím otevření aplikace.

## Přidání na plochu iPhonu

1. Otevři adresu aplikace v **Safari** (ne v Chromu, jen Safari umí instalaci).
2. Klepni na **Sdílet** (čtverec se šipkou) → **Přidat na plochu** → **Přidat**.
3. Spouštěj Track-it **z ikony na ploše**. Běží pak na celou obrazovku a funguje i offline.

**Důležité k datům:**
- Data uložená v Safari a data v aplikaci z plochy jsou **oddělená**. Používej jen aplikaci z plochy.
- Data jsou jen v telefonu. Pravidelně dělej **Nastavení → Záloha dat → Zálohovat data** a ulož soubor do Souborů (iCloud Drive), nebo si ho pošli e-mailem.
- Při přechodu na nový telefon: na starém zálohuj, na novém nainstaluj aplikaci a dej **Obnovit ze zálohy**.
