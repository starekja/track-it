# CLAUDE.md – Track-it

> Zdroj: můj návrh flow (KISK Master Plan) + UX doplnění.
> Značka **[UX]** = doplněno/upraveno oproti původnímu návrhu.

## 1. O projektu

Osobní aplikace na evidenci odpracovaných hodin na projektech. Jediný uživatel (já), jedno zařízení (iPhone). Bez backendu a bez účtů, data zůstávají v telefonu. Výstupy (export CSV) sdílím e-mailem.

## 2. Jak se mnou pracovat (pokyny pro Claude Code)

- Komunikuj česky, UI aplikace je česky.
- Stav po malých krocích podle plánu v sekci 8. Po každém kroku krátce shrň, co se změnilo, a udělej commit.
- Co v tomto dokumentu není rozhodnuté, neřeš odhadem a zeptej se mě.
- Nepřidávej funkce, které tu nejsou. Když tě nějaká napadne, navrhni ji a počkej na souhlas.
- Mobile-first: ovládání palcem, velké dotykové plochy (min. 44 px), funguje offline.

## 3. Technologie

- **PWA**: React + Vite + TypeScript, service worker (offline, instalace na plochu iPhonu). Název aplikace v manifestu: **Track-it**.
- **Data**: IndexedDB přes knihovnu Dexie. Žádný server.
- **Datum a čas**: date-fns, locale `cs`.
- **České svátky**: počítat v kódu. Pevné svátky + Velký pátek a Velikonoční pondělí podle data Velikonoc. Bez externího API.
- **Hosting**: GitHub Pages (zdarma).
- **Timer [UX]**: ukládá se **čas startu**, ne odpočítávání. Uplynulý čas se dopočítává (`now − start`), takže timer přežije zavření aplikace i restart telefonu.

## 4. Pravidla pracovní doby

- Pracovní doba je **8,5 h přítomnosti** denně včetně 30 min oběda (např. 8:00–16:30), tedy **8 h čisté práce**.
- **Oběd se odečítá automaticky**: jednou denně 30 min, pokud součet pracovních záznamů dne přesáhne 6 h **[UX předpoklad: hranice 6 h podle zákoníku práce, nastavitelná v Nastav]**. Timer i záznamy ukazují přítomnost, souhrny a fond počítají s čistým časem.
  - *Rozhodnuto po fázi 8:* do hranice 6 h se počítá **práce + nepřítomnosti v části dne** (lékař, dovolená, nemoc, náhradní volno). Oběd se pak odečte **z práce**, nejvýš tolik, kolik je práce. Pracovní doba je tak vždy 8,5 h včetně oběda: dovolená 8–12 + práce 12–16:30 = 8 h. Celodenní nepřítomnost bez práce = 8 h, oběd se neodečítá.
- **Měsíční fond hodin** = počet pracovních dnů (Po–Pá) bez českých svátků × 8 h čisté práce.
- **Nepřítomnosti**: Dovolená, Lékař, Nemoc. Zadávají se po celých dnech (= 8 h), nebo po hodinách v rámci dne. **Všechny se započítávají do fondu jako odpracované.** Oběd se z nich samotných neodečítá (odečítá se z práce, viz pravidlo o obědu).
  - *Rozhodnuto (fáze 4):* nepřítomnost po hodinách se zadává **časem Od–Do** (jako práce), ne jen počtem hodin.
  - *Rozhodnuto (fáze 4):* **celý den** jde zadat jen do **prázdného dne**. Když už den má záznamy, aplikace odmítne a nabídne čas Od–Do. Celý den se ukládá jako 8:00 + denní úvazek.
- **Přesčasy**: saldo = (práce + nepřítomnosti) − fond. Období = **kalendářní čtvrtletí**. Co si do konce čtvrtletí nevyberu, se proplatí a saldo se vynuluje.
- **Vybrání přesčasu [UX]**: eviduje se jako typ záznamu „Náhradní volno“, který snižuje saldo.
  - *Fáze 6:* náhradní volno **vyplní den** (kalendář „NV“, den je kompletní), ale **nepočítá se do odpracovaného**, takže saldo sníží. Na Analyzuj je v kartě Přesčasy, ne v Nepřítomnostech.
  - *Rozhodnuto (fáze 6):* budoucí dny se do salda nepočítají. **Dnešek** se počítá, **jen když je navrch** (odpracováno > fond dne).
  - *Fáze 6:* saldo se počítá až **od prvního záznamu v aplikaci**, aby první čtvrtletí po instalaci neukázalo falešný schodek.

## 5. Datový model

```ts
Project   { id, name, color, archived: boolean, createdAt }
Workplace { id, name, archived: boolean }           // výchozí: Homeoffice, Kancelář
Entry {
  id,
  type: 'work' | 'vacation' | 'doctor' | 'sick' | 'comp_leave', // práce | dovolená | lékař | nemoc | náhradní volno
  projectId?,                                       // jen pro 'work'
  workplaceId?,                                     // jen pro 'work'
  start: Date, end: Date | null,                    // end = null → běžící timer
  note?: string,
  createdAt, updatedAt
}
Settings  { dailyNetHours: 8, lunchMinutes: 30, lunchThresholdHours: 6, overtimePeriod: 'quarter', lastWorkplaceId }
```

**Invarianty [UX]**
- V jednu chvíli smí běžet **nejvýš jeden** záznam (`end = null`).
- Záznamy se nesmí časově překrývat. Při ručním zadání překryvu upozornit.
- `end` musí být po `start`.
- Projekt, který má záznamy, se **archivuje**, nemaže. Smazat jde jen projekt bez záznamů. Archivované projekty zmizí z tlačítek na Pracuj, ale zůstanou v historii a exportu.

## 6. Navigace a obrazovky

**Spodní lišta**: `Pracuj` (vlevo) · velké `+` (uprostřed) · `Analyzuj` (vpravo)
**Pravý horní roh**: ozubené kolečko → `Nastav`

### 6.1 Pracuj (home screen)

Obrazovka má tři stavy **[UX]**:

**A) Nic neběží**
- Datum a měsíc (velké)
- Volba projektu (tlačítka v barvách projektů)
- Volba pracoviště: Homeoffice / Kancelář (tlačítka, předvybrané poslední použité)
- Poznámka (volitelná, sbalená)
- Hlavní tlačítko **Začít pracovat** (aktivní až po výběru projektu)
  - *Rozhodnuto po fázi 8:* když už dnes je ukončený záznam (třeba dovolená 8–12), je místo něj **Pracovně navázat od 12:00**. Práce začne přesně na konci posledního záznamu, bez hlídání minut. Pod ním je menší „Začít až teď“ (třeba po skutečné pauze). Když poslední záznam končí až v budoucnu, navázat půjde až od jeho konce.
- Seznam „Dnes“ ukazuje všechny dnešní záznamy včetně nepřítomností a „Dnes“ počítá práci i nepřítomnosti.
- Dnešní součet hodin

**B) Běží timer**
- Projekt a pracoviště, čas od začátku (živě), dnešní součet
- Poznámka (lze psát i za běhu)
- Tlačítka ostatních projektů → dialog s poznámkou, Potvrdit / Zrušit (viz flow 2)
- Tlačítko **Ukončit práci**

**Úprava ukončeného záznamu z Pracuj (stavy A i B)** *(rozhodnuto po fázi 8)*: podržení řádku v seznamu „Dnes“ (0,5 s) **zavibruje** a otevře **stejnou obrazovku Upravit záznam jako Analyzuj → den → záznam** (typ, projekt, pracoviště, čas, poznámka, Uložit změny / Smazat záznam s toastem „Zpět“ / Zrušit). Po dokončení se vrací na Pracuj. Běžící záznam se takhle neupravuje. Vibrace: Android přes Vibration API; iPhone ho nemá, proto náhradní haptika přes přepínač (iOS 18+).

**C) Prázdný stav (první spuštění) [UX]**
- Žádný projekt → text „Začni založením prvního projektu“ + tlačítko do Nastav → Projekty

### 6.2 + Přidat záznam (ruční záznam)

*[UX] V původním návrhu „přidat ručně projekt“. Ve skutečnosti se přidává **záznam času**, projekty se zakládají v Nastav.*

1. Kalendář měsíce (stejná komponenta jako v Analyzuj): u každého dne vyplněné hodiny a barvy projektů.
2. Výběr dne → formulář:
   - Typ: Práce / Dovolená / Lékař / Nemoc / Náhradní volno
   - Pro Práci: projekt, pracoviště, čas od–do, poznámka
   - Pro nepřítomnosti a Náhradní volno: celý den, nebo počet hodin
3. **Uložit** / **Zrušit**. Validace podle invariantů v sekci 5.
4. Po uložení obrazovka **Záznam uložen** s volbou „Další záznam na stejný den“ nebo „Hotovo“ (viz flow 4).

### 6.3 Analyzuj

- Kalendář měsíce: hodiny a barvy projektů v každém dni, české svátky vyznačené.
- **[UX]** Klik na den → seznam záznamů dne → **upravit / smazat**. V původním návrhu úprava existujících záznamů chyběla.
- Souhrny za měsíc: odpracováno vs. fond, hodiny po projektech, hodiny po pracovištích.
  - *Rozhodnuto (fáze 5):* hodiny po **projektech a pracovištích** jsou v čase **přítomnosti**, oběd se z nich **neodečítá**. Jejich součet proto může být vyšší než „odpracováno“ (to je čistý čas).
- Přesčasy: aktuální saldo, konec čtvrtletí, kolik se proplatí, když si je nevyberu.
- Přehled nepřítomností (dovolená, lékař, nemoc) za měsíc.
- **[po fázi 8] Přepínač Měsíc / Rok.** Rok: odpracováno vs. roční fond, 12 měsíců s pruhy (klik → měsíc), přesčasy Q1–Q4, nepřítomnosti, projekty a pracoviště za rok, export celého roku.
- **Export CSV** → výběr období → **Sdílet** (systémové menu iOS, Web Share API) → Mail. Záložní varianta: stažení souboru.
  - Příjemce: já sám (pro vlastní evidenci, otevírám v Excelu).
  - Sloupce: datum, typ, projekt, pracoviště, od, do, hodiny (desetinně), poznámka.
  - Kódování UTF-8 s BOM a oddělovač středník, aby se česká diakritika i sloupce v Excelu otevřely správně. **[UX]**

### 6.4 Nastav

- **Projekty**: přidat, upravit název, barva, archivovat / smazat (viz invarianty)
- **Pracoviště**: přidat, upravit, archivovat
- **Pracovní doba**: denní úvazek, délka oběda, hranice pro odečet oběda
- **[UX] Záloha dat**: export a import JSON. Data žijí jen v telefonu, záloha je jediná ochrana před jejich ztrátou.
- Změny se propisují do celé aplikace.

## 6.5 Vizuální styl

**Vizuální reference: složka `design/`.** Pro každou obrazovku je tam PNG (jak má vypadat) a statické HTML (přesné rozměry, barvy, odsazení). Při stavbě obrazovky si nejdřív otevři její PNG a HTML a drž se jich. Mapování obrazovek je v `design/README.md`. Barvy a typografie jako CSS proměnné jsou v `design/tokens.css`: zkopíruj je do aplikace, nevymýšlej vlastní.

Vzor: minimalistický monochromatický styl, „papír a inkoust“. Hodně bílého místa, velká typografie, jedna akcentová barva. Žádné stíny, gradienty ani ilustrace.

### Barvy (CSS proměnné)

```css
--bg:        #EFEFED;  /* pozadí aplikace, teplá světle šedá */
--surface:   #F7F7F5;  /* plochy, karty */
--ink:       #111111;  /* text, hlavní prvky, aktivní stavy */
--ink-muted: #6B6B6B;  /* sekundární text */
--line:      #D9D9D6;  /* oddělovače, budoucí část časové osy */
--accent:    #C43D22;  /* jediný akcent: štítek TEĎ, běžící timer, chyby (bílý text na něm má kontrast 4,5:1+) */
--on-ink:    #FFFFFF;  /* text na černé */
```

**Pravidla barev**
- UI je černobílé. Červený akcent se používá **jen** pro „teď“ a běžící timer (a chybové hlášky).
- **Barvy projektů [UX]**: aby nerozbily monochromatický styl, používají se jen jako malá tečka (8 px) u názvu projektu a v kalendáři. Paleta je tlumená, 8 předvoleb: `#111111 #5C5C5C #9A9A9A #3E5C76 #6B7F5A #A0785A #7A5C7A #B89B3E`. Žádné barevné plochy ani tlačítka.

### Typografie

- Font: **Inter** (zdarma, Google Fonts). Uložit přímo do projektu (self-host), aby fungoval offline. Záloha: `-apple-system, "Helvetica Neue", Arial, sans-serif`.
- Velký čas (hodiny / běžící timer): 64–72 px, weight 300 (light), `font-variant-numeric: tabular-nums`, aby čísla při běhu „neskákala“.
- Nadpis obrazovky (den, „Dnes“): 22–24 px, weight 600.
- Datum pod nadpisem: 20 px, weight 400.
- Běžný text: 16 px, weight 400, řádkování 1.35.
- Štítky (tagy): 12 px, weight 400.

### Komponenty

- **Časová osa dne** (Pracuj, pod velkým časem): vodorovný pruh přes celou šířku, rozsah pracovního dne.
  - *Rozhodnuto po fázi 8:* osa **začíná prvním záznamem dne** (bez záznamu 8:00) a **končí ve chvíli splněného úvazku**. Konec je vždy po **celé pracovní době 8,5 h** (úvazek + oběd), i když je část dne lékař nebo dovolená (dovolená 8–12 → konec 16:30; začátek 7:12 → 15:42). Jen celodenní nepřítomnost má 8 h. **Pod osou jen začátek a konec** (konec zvýrazněný), nic mezi. Nepřítomnosti jsou na ose šedě. Při práci déle se osa prodlouží a plánovaný konec zůstane vyznačený čárkou.
  - Odpracovaný čas = plná černá
  - Oběd / odečtená pauza = šrafování (diagonální černé čárky)
  - Přepnutí projektu = tenká svislá mezera
  - Budoucí část dne = `--line`
  - „Teď“ = svislá čára + červený štítek **TEĎ** (pilulka, bílé písmo, 11 px)
- **Seznam záznamů dne** pod osou: nadpis „Dnes“ + ikona `+` vpravo. Řádky oddělené tenkou linkou `--line`, bez karet a stínů. Řádek = název projektu (16 px), pod ním štítky.
- **Štítky (tagy)**: pilulka s obrysem 1 px `--ink`, průhledné pozadí, radius 999 px (např. „Homeoffice“, „Lékař“).
- **Výběr projektu / pracoviště / typu**: stejné pilulky, **výška vždy 44 px** na všech obrazovkách. Vybraná = plná černá s bílým textem.
- **Hlavní tlačítko** (Začít pracovat / Ukončit práci): plná černá pilulka přes celou šířku, výška 56 px, bílý text 17 px weight 500.
- **Spodní navigace**: světlá lišta přes celou šířku (`--surface`, nahoře linka 1 px `--line`), záměrně odlišená od černých hlavních tlačítek. Tři položky: `Pracuj` (ikona hodin) · `+` (kulaté tlačítko s černým obrysem, bez výplně) · `Analyzuj` (ikona kalendáře). Popisek 12 px. Aktivní položka: černá, weight 500, pod ní tečka 4 px. Neaktivní: `--ink-muted`.
- **Ikony**: tenké linkové (1,5 px), např. knihovna Lucide. Ozubené kolečko vpravo nahoře, stejný styl jako šipka `>` ve vzoru.
- **Zaoblení**: plochy a dialogy 16 px, tlačítka a štítky pilulka.
- **Pohyb**: jen krátké přechody 150–200 ms, žádné efekty navíc.

## 7. Scénáře (user flows)

Legenda Mermaid: `([ ])` začátek/konec · `[ ]` obrazovka · `( )` akce uživatele · `{ }` rozhodnutí · `[[ ]]` akce systému

### Flow 1 – Ráno začínám pracovat

*[UX] Výběr projektu, pracoviště a poznámky už není na samostatných obrazovkách. Je přímo na Pracuj, start je pak na 2 klepnutí.*

```mermaid
flowchart LR
  A([Otevírám appku]) --> B{Běží timer?}
  B -- Ano --> C[Pracuj: běžící timer] --> D([Pracuju dál])
  B -- Ne --> E[Pracuj: nic neběží]
  E --> F(Volím projekt, případně pracoviště a poznámku)
  F --> G(Klik: Začít pracovat)
  G --> H[[Vytvoří záznam, start = teď]]
  H --> I[Pracuj: běžící timer] --> J([Timer běží])
```

### Flow 2 – Přepínám na jiný projekt

*Rozhodnuto po fázi 8 (nahrazuje původní „bez dialogu“): klik na projekt otevře dialog, kam jde zadat poznámku k novému záznamu, a pak Potvrdit, nebo Zrušit. Po potvrzení zůstává toast „Zpět“. Pracoviště se převezme z běžícího záznamu.*

```mermaid
flowchart LR
  A([Timer běží na projektu A]) --> B[Pracuj: běžící timer]
  B --> C(Klik: projekt B)
  C --> C2[Dialog: poznámka k B]
  C2 -- Zrušit --> B
  C2 -- Potvrdit --> D[[Ukončí záznam A, end = teď; spustí B se stejným pracovištěm a poznámkou]]
  D --> E[Pracuj: běží B + toast Přepnuto · Zpět]
  E --> F{Klik Zpět do 5 s?}
  F -- Ano --> G[[Smaže B, obnoví A]] --> B
  F -- Ne --> H([Běží projekt B])
```

### Flow 3 – Končím práci

*[UX] Opravené: větev „timer neběží“ teď končí stavem „není co ukončit“ a konec flow je „Čas uložen“ místo „Timer běží“. Potvrzovací dialog nahrazuje toast „Zpět“.*

```mermaid
flowchart LR
  A([Otevírám appku]) --> B{Běží timer?}
  B -- Ne --> C[Pracuj: nic neběží] --> D([Není co ukončit])
  B -- Ano --> E[Pracuj: běžící timer]
  E --> F(Klik: Ukončit práci)
  F --> G[[Uloží záznam, end = teď]]
  G --> H[Pracuj: souhrn dne + toast Ukončeno · Zpět]
  H --> I([Čas uložen])
```

### Flow 4 – Ruční záznam

*[UX] „Ne“ u ukládání už nevede zpět do formuláře. Je to Zrušit = nic se neuloží. Přidaná validace.*

```mermaid
flowchart LR
  A([Chci doplnit čas]) --> B(Klik: +)
  B --> C[Kalendář s vyplněnými dny]
  C --> D(Výběr dne)
  D --> E[Formulář záznamu]
  E --> F{Uložit, nebo Zrušit?}
  F -- Zrušit --> G([Nic se neuloží])
  F -- Uložit --> H{Data v pořádku?}
  H -- Ne --> E
  H -- Ano --> I[Záznam uložen: souhrn dne + zbývající hodiny]
  I --> J{Další záznam, nebo Hotovo?}
  J -- Další záznam --> K[[Formulář pro stejný den, čas Od navazuje na konec posledního záznamu]] --> E
  J -- Hotovo --> L([Hodiny jsou doplněné])
%% Čas Od (i při prvním otevření formuláře): navazuje na konec posledního záznamu dne (běžící = teď),
%% zaokrouhleno nahoru na celou minutu. Timer ukládá vteřiny: konec 13:04:37 → Od 13:05. (rozhodnuto po fázi 8)
```

*[UX] Obrazovka „Záznam uložen“: potvrzení, souhrn dne (X h z 8 h, seznam záznamů) a dvě volby. Když ve dni chybí hodiny, je hlavní (černé) tlačítko „Další záznam na [datum]“ a „Hotovo“ je obrysové. Když je den kompletní, prohodí se.*

### Flow 5 – Posílám report e-mailem [UX nový]

```mermaid
flowchart LR
  A([Chci poslat report]) --> B(Klik: Analyzuj)
  B --> C[Analyzuj: měsíc]
  C --> D(Klik: Export CSV)
  D --> E[Výběr období]
  E --> F(Klik: Sdílet)
  F --> G[Systémové menu sdílení]
  G --> H(Volba Mail)
  H --> I([E-mail s CSV připraven k odeslání])
```

### Flow 6 – Zapomenutý timer [UX nový]

```mermaid
flowchart LR
  A([Otevírám appku]) --> B{Běží timer přes půlnoc nebo déle než 10 h?}
  B -- Ne --> C([Normální flow 1])
  B -- Ano --> D[Dialog: Timer běží od včera 8:12. Kdy jsi skončil?]
  D --> E(Zadám čas konce)
  E --> F[[Uloží záznam s tímto koncem]]
  F --> G([Pracuj: nic neběží])
```

### Flow 7 – Úprava záznamu [UX nový]

```mermaid
flowchart LR
  A([Našel jsem chybu]) --> B(Klik: Analyzuj) --> C(Klik na den)
  C --> D[Seznam záznamů dne] --> E(Klik na záznam)
  E --> F[Formulář záznamu]
  F --> G{Uložit / Smazat / Zrušit}
  G -- Uložit --> H([Záznam upraven])
  G -- Smazat --> I([Záznam smazán + toast Zpět])
  G -- Zrušit --> D
```

## 8. Plán stavby

1. Kostra PWA, spodní lišta, Nastav: projekty a pracoviště
2. Pracuj: start, stop, přepínání, prázdný stav
3. Zapomenutý timer (flow 6)
4. Ruční záznam + kalendář
5. Analyzuj: součty, fond hodin, české svátky, úprava záznamů
6. Přesčasy
7. Export CSV + sdílení
8. Záloha a obnova JSON, offline režim, instalace na plochu
