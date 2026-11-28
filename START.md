# Jak začít s Claude Code – Track-it

## 1. Příprava (jednou)

1. Rozbal tuhle složku do `C:\Projekty\track-it\` (mimo OneDrive).
2. Nainstaluj si:
   - **Node.js LTS** (nodejs.org): potřebuje ho React/Vite
   - **Git for Windows** (git-scm.com)
3. Otevři složku v Claude Code. Buď v desktopové aplikaci Claude → záložka **Code** → vyber složku, nebo v terminálu:
   ```powershell
   cd C:\Projekty\track-it
   claude
   ```

## 2. Prompty po fázích

Zadávej je postupně. Další fázi pusť až ve chvíli, kdy předchozí funguje a máš ji vyzkoušenou.

**Fáze 0: kontrola zadání**
> Přečti CLAUDE.md a design/README.md a prohlédni si obrázky v design/screens. Shrň mi vlastními slovy, co budeme stavět, a vypiš, co je ti nejasné. Zatím nic neprogramuj.

**Fáze 1: kostra**
> Začni fází 1 podle plánu v CLAUDE.md: založ projekt (React + Vite + TypeScript + PWA), inicializuj git, převezmi design/tokens.css, udělej spodní lištu a obrazovku Nastav s projekty a pracovišti. Řiď se design/screens. Na konci mi napiš, jak to spustit a vyzkoušet.

**Fáze 2: Pracuj**
> Pokračuj fází 2: obrazovka Pracuj ve všech třech stavech (nic neběží, běží timer, prázdný stav), start, stop a přepínání projektu s toastem „Zpět“. Vzor je design/screens/Main a Running.

**Fáze 3: zapomenutý timer**
> Fáze 3: dialog Zapomenutý timer podle flow 6 a design/screens/ZapomenutyTimer.

**Fáze 4: ruční záznam**
> Fáze 4: + Přidat záznam, obrazovka Záznam uložen a validace podle flow 4. Vzor je design/screens/PridatZaznam a ZaznamUlozen.

**Fáze 5: Analyzuj**
> Fáze 5: Analyzuj s kalendářem, fondem hodin, českými svátky (spočítej je v kódu a napiš na ně testy) a úpravou a mazáním záznamů (flow 7).

**Fáze 6: přesčasy**
> Fáze 6: přesčasy po kalendářních čtvrtletích podle sekce 4. Napiš testy na výpočet fondu, oběda a salda.

**Fáze 7: export**
> Fáze 7: export CSV (UTF-8 s BOM, středník) a sdílení přes Web Share API.

**Fáze 8: dokončení**
> Fáze 8: záloha a obnova JSON, offline režim a ikona aplikace. Pak mi napiš, jak aplikaci nahrát na GitHub Pages a přidat na plochu iPhonu.

## 3. Tipy

- Testuj na telefonu průběžně. Na konci každé fáze si nech poradit, jak otevřít vývojovou verzi na iPhonu ve stejné Wi-Fi.
- Když se ti něco nelíbí, popiš to konkrétně, ideálně se screenshotem: „tlačítko je moc nízko, má být jako na Main.png“.
- Když změníš pravidlo nebo rozhodnutí, nech Clauda zapsat ho i do CLAUDE.md, ať platí i v dalších sezeních.
