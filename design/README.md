# Design reference – Track-it

Každá obrazovka má dva soubory se stejným názvem:
- `screens/<Název>.png`: jak má obrazovka vypadat (iPhone, šířka 390 px, retina 2×)
- `screens/<Název>.html`: statický mockup, ze kterého lze vyčíst přesné barvy, velikosti a odsazení

Data v mockupech (projekty, hodiny, data) jsou **jen ukázková**. Aplikace bere vše z databáze.

| Soubor | Obrazovka v CLAUDE.md | Poznámka |
|---|---|---|
| `Main` | 6.1 Pracuj – stav A (nic neběží) | Časová osa dne prázdná, štítek TEĎ |
| `Running` | 6.1 Pracuj – stav B (běží timer) | Odpracováno černě, plánovaný oběd šrafovaně |
| `PridatZaznam` | 6.2 + Přidat záznam | Celoobrazovkový formulář, bez spodní lišty |
| `ZaznamUlozen` | 6.2 bod 4 / flow 4 | Hlavní tlačítko podle toho, jestli den je kompletní |
| `Analyzuj` | 6.3 Analyzuj | Obrazovka se scrolluje, PNG ukazuje celou výšku |
| `ZapomenutyTimer` | Flow 6 | Spodní panel přes ztmavenou obrazovku Pracuj |

Obrazovka **Nastav** (6.4) a úprava záznamu (flow 7) mockup nemají. Postav je ve stejném stylu ze stejných komponent: seznamy s linkami, pilulky, formulářová pole jako v `PridatZaznam`.

Barvy a typografie: `tokens.css`.
