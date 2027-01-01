# Strategische `/vergadering` — De Ziel van Shamata & `v3.3`-Koers (n.a.v. Chess Engines Diary Quote)

> **Datum:** `2027-01-01` · **Deelnemers:** 7 kernspecialisten (`app-pm`, `design-lead`, `chess-domain-expert`, `data-viz`, `ux-researcher`, `community-comms`, `product-designer`)  
> **Aanleiding:** De **Chess Engines Diary (CED)** quote op `Inectha/Shamata-NNUE`:  
> *"Shamata is an interesting chess engine project written in Rust. ... Its development includes a special human-oriented mode intended to provide information about the practical difficulty of positions and moves. The project also explores tools for chess commentary and broadcast analysis, making it an unusual addition to the computer chess landscape."*

---

## 1. Strategisch Anker
- **Geloofwaardigheid > Elo-wedstrijd:** Opname in CEDR/CCRL-bundels geeft onafhankelijke geloofwaardigheid, maar Shamata jaagt géén Elo-oorlog na.
- **De ziel van Shamata (`v3.3` = ~65% ziel / ~35% geloofwaardigheid):**
  1. **Menselijke analyselaag** (`SHAMATA_JSON v2`, praktische moeilijkheid, `ObjWDL` vs. `HumanWDL`)
  2. **Broadcast- & commentaarlaag** (`Move Story`, Secondant, live uitzendingen, puur-witte PDF)
  3. **Menselijke sparringpartner** (adaptieve Elo, `HumanPacing`, Blunder Coach, `SparringFocus`)

---

## 2. Besluitenmatrix (`v3.3` Prioriteiten)

| Pijler / Feature | Status | Eigenaar | Kernwaarde |
| :--- | :---: | :--- | :--- |
| **1. Human Analysis — *Split-Intent Strip*, *Only-Move & Cliff-Edge Badge* & *Obj vs. Human*-kloof** | **`PRIMARY`** | `design-lead` + `chess-domain-expert` + `data-viz` | Eén micro-duel boven *Move Story* (`■` Best vs. `○` Human + *"Scherp offer"* / *"Praktisch veiliger"*), `threat_move`, `#1/#2`-marge & duidelijke kloof-indicator (*"Engine ziet winst, mens voelt risico"*). |
| **2. Broadcast & Commentary — *Mijnenveld-band* & *Tension/Piece-Activity Arc*** | **`PRIMARY`** | `data-viz` + `chess-domain-expert` + `product-designer` | Klikbare drama-glyphs in `EvalGraphPanel` (*Smalle ontsnapping*, *Valstrik*, *Tijdnood-explosie*) + 1-klik *"Waarom nu spannend?"*-kaart op `LiveBroadcastStrip` (`tension_cp`-pieken & `piece_eval`-sprongen) → puur-witte PDF in 3 klikken. |
| **3. Seamless Bridge — *"Neem dit keerpunt over"* (`Broadcast → Arena → Move Story`)** | **`PRIMARY`** | `product-designer` + `ux-researcher` | 1-klik *Speel vanaf hier* vanuit Broadcast/keerpunten naar Arena (spoiler-locked!), gevolgd door *GM-zet vs. jouw zet vs. menselijke valstrik* + inline ontsnappingsactie op `board-lock-pill`. |
| **4. Human Sparring — *Practical-Pressure Opponent* & *Post-Sparring Blunder DNA*** | **`SECONDARY`** | `chess-domain-expert` + `app-pm` | Gebruik `sparring_focus` + `DynamicContempt` voor realistische, spanningsvolle stellingen i.p.v. random blunders + 1-klik *"Herhaal jouw 3 moeilijkste posities"*. |
| **5. CEDR/CCRL Credibility — Afgebakende `v3.3` Publish Kit & Tijdcontroles** | **`SECONDARY` (afgebakend)** | `app-pm` + `community-comms` | Fase 1 (`timeControl.ts`, `contenderKey`, `pairId`-SPRT, Threads/Hash, losse adjudicatie, Ponder/Clear Hash) is **klaar**. Afronden met EPD/PGN-suite, `Ordo`/`BayesElo`-schone PGN, *Export Diagnostics* en 1-klik Online Ratinglijsten — daarna **stoppen** met uitbouwen. |

---

## 3. Harde `CUT`-lijst
- **Geen multi-core `match_w{n}` worker-pool / parallelle toernooi-engine** (bouwt CuteChess/Banksia-complexiteit voor een niche die al goed bediend is).
- **Geen Multi-Engine telemetry-/KPI-zijbalk in Broadcast-mode** (houdt `1280×720` rustig en voedt geen Elo-oorlog).
- **Geen random-blunder-sparring** en **geen ondiepe scherpte-/`?!`-ruis** op `ply <= 6`, terugnames of `< -350 cp` verloren stellingen.
- **Geen Elo-opschepperij of feature-dumps** in community-posts: laat de neutrale CED-quote voor zich spreken.
