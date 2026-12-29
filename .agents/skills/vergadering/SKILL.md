---
name: vergadering
description: >-
  Voer het gestructureerde 6-fasen Shamata Unified Team vergaderprotocol
  (/vergadering) uit voor ontwerp-, architectuur-, roadmap- of post-release
  vergaderingen met parallelle read-only specialist-grills, Concept-Toets, een
  verplichte open rondvraag over alle niet-bevraagde disciplines (GUI + Engine),
  conflictbeslechting, Scope-Guard, formele besluitenmatrix en borging in
  SHAMATA_CONCEPT.md, ROADMAP.md en team-playbooks.
---

# Shamata Unified Team — Formeel Vergaderprotocol (`/vergadering`)

Activeer dit runbook zodra de gebruiker `/vergadering` noemt of een formele teamvergadering, ontwerp-grill of post-release review inlast.

> [!IMPORTANT]
> **Hard anti-nep-consensus principe:** Claim **nooit** dat "alle teams het eens zijn" of "unaniem akkoord" voordat **alle** betrokken specialisten (inclusief de open rondvraag in Fase 3) daadwerkelijk zijn bevraagd en hun antwoorden zijn verwerkt.

---

## Fase 1 — Opening, Context & Agenda-Intake (`shamata-app-pm` + `shamata-pm`)
1. Stel vast:
   - **Doel** van de vergadering (bijv. UX-/architectuurkeuze, roadmap-herijking, post-release grill, release go/no-go).
   - **Scope:** `GUI` (15 specialisten), `Engine` (11 specialisten) of `Unified 26-Team`.
   - **Agenda:** maximaal `3–5` scherpe agendapunten met duidelijke vraagstelling per punt.
2. Lees **read-only** de actuele context: `SHAMATA_CONCEPT.md` (GUI) en `..\Shamata-NNUE\Docs\CONCEPT.md` (Engine) fungeren altijd als het **zuivere, canonieke Concept-Kompas** waarop alle 26 specialisten geënt zijn — daarnaast `ROADMAP.md`, `.agents/skills/visual-designer/DESIGN_PLAYBOOK.md`, `.agents/skills/visual-designer/design-memory.json` en `..\Shamata-NNUE\Docs\ROADMAP.md` / `PM_LESSONS.md` bij `Unified`-scope.
3. Controleer lopende achtergrondtaken (`dist:win`, Playwright, `datagen`, `train_gpu.py`, `fastchess`): **verstoor ze nooit** en verbied zware shell-commando's in subagents.

## Fase 2 — Parallelle Specialist-Grill (Strict Read-Only)
1. Roep de **primaire** specialisten voor de agendapunten parallel aan via `invoke_subagent`.
2. Geef elke subagent het expliciete mandaat: *strict read-only, geen bestandswijzigingen, geen zware shell-commando's*.
3. Eis een vast, compact antwoordformat (max `250` woorden per specialist):
   - **Risico's & valkuilen:** concrete breekpunten, UX-fricties, contrast-/overflow- of protocolconflicten.
   - **Oordeel per punt:** strikt `KEEP`, `MODIFY` of `CUT` met 1-zins onderbouwing.
   - **Nieuwe ideeën:** `1–2` hoog-ROI toevoegingen die nog niet op de agenda stonden.

## Fase 3 — Verplichte Open Rondvraag (Alle Overige Disciplines)
Roep **alle nog niet bevraagde disciplines** parallel aan voor een korte open rondvraag (*max `120` woorden, direct ter zake, read-only*):
- **GUI-disciplines (`.agents/agents/`):** `shamata-app-pm`, `shamata-design-lead`, `shamata-product-designer`, `shamata-design-systems`, `shamata-interaction-motion`, `shamata-data-viz`, `shamata-ux-researcher`, `shamata-ux-writer`, `shamata-accessibility`, `shamata-chess-domain-expert`, `shamata-visual-designer`, `shamata-design-qa`, `shamata-bug-hunter`, `shamata-github-lead`, `shamata-community-comms`.
- **Engine-disciplines (bij `Engine` / `Unified`-scope, `..\Shamata-NNUE\.agents\agents\`):** `shamata-pm`, `shamata-bug-hunter`, `shamata-search-architect`, `shamata-nnue-scientist`, `shamata-simd-perf`, `shamata-datagen-trainer`, `shamata-sprt-qa`, `shamata-uci-gui-bridge`, `shamata-lichess-bot`, `shamata-github-release`, `shamata-community-manager`.

Vraag iedere discipline expliciet: *"Welke blinde vlek, ontbrekende kwaliteitspoort, afhankelijkheid of kans missen we nog?"*

## Fase 4 — Synthese, Conflictbeslechting & Scope-Guard (`shamata-app-pm` + `shamata-pm`)
1. Verzamel alle outputs uit Fase 2 en Fase 3 pas **nadat** iedere uitgenodigde subagent gereageerd heeft.
2. Voer een expliciete **Concept-Toets** uit: botst een voorstel met onze kernidentiteit, *Zero Wall of Data* (`SHAMATA_CONCEPT.md`), de 10 Gouden Principes (`..\Shamata-NNUE\Docs\CONCEPT.md`) of UCI-statelessness? Zo ja: aanpassen of schrappen.
3. Benoem expliciete meningsverschillen of trade-offs (bijv. datadichtheid vs `1280×720`-rust, rijkdom vs `App.tsx < 2.000`, Elo vs NPS) en hak de knoop door met duidelijke reden.
4. Stel een harde **Scope-Guard** op:
   - Welke ideeën worden bewust **geschrapt (`CUT`)**?
   - Welke ideeën schuiven naar een latere release of **`Post-v2.x` / `Post-v1.0`**?

## Fase 5 — Formele Notulen & Besluitenlijst
Presenteer aan de gebruiker één helder, scanbaar overzicht:
1. **Besluitenmatrix:** `| Onderwerp | Besluit (KEEP/MODIFY/CUT) | Eigenaar | Mijlpaal | Verificatiepoort |`
2. **Oogst uit de Open Rondvraag:** concrete toevoegingen per discipline (geen vage instemming).
3. **Scope-Guard & Open Trade-offs:** expliciete grenzen en eventuele keuzes voor de gebruiker.
4. **Verplichte Teamvergadering & Autonome Technische Besluitvorming:** Elke nieuwe feature of strategische koersaanvulling loopt **altijd** eerst via `/vergadering` (sla het designteam nooit eenzijdig over). Technische, architecturale, UX- en documentatiekeuzes binnen de vergadering worden vervolgens **direct en autonoom door het team beslist** (`shamata-pm` + `shamata-app-pm` + specialisten) — val de gebruiker niet lastig met technische goedkeuringsvragen. Vraag uitsluitend expliciet akkoord vóór onomkeerbare externe acties (`git push`, publieke GitHub-tags/releases), betaalde diensten (bijv. Apple Developer) of een koerswijziging op productvisie.

## Fase 6 — Borging & Archivering
Direct aansluitend bij het sluiten van de vergadering (automatisch, zonder extra akkoordvraag voor docs/roadmaps):
1. Werk `ROADMAP.md` (`- [x]` / `- [ ]`) bij en synchroniseer `SHAMATA_CONCEPT.md` (en bij `Unified`-besluiten `..\Shamata-NNUE\Docs\CONCEPT.md`) zodra identiteit, architectuur of principes wijzigen, zodat het Concept-Kompas altijd 100% zuiver en actueel blijft.
2. Leg maximaal `1–2` scherpe, herbruikbare anti-pattern regels vast in de relevante playbooks/memory-files (`pm-memory.json` / `PM_PLAYBOOK.md`, `design-memory.json` / `DESIGN_PLAYBOOK.md`, `hunt-memory.json` / `HUNT_PLAYBOOK.md`) — voorkom prompt-bloat.
3. Archiveer indien gewenst de volledige notulen als `docs/archive/TEAM_GRILL_YYYY-MM-DD_<onderwerp>.md`.
