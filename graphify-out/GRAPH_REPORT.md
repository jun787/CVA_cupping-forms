# Graph Report - CVA_cupping-forms

## Corpus Check
- 17 files · ~6,423 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 95 nodes · 178 edges · 8 communities (6 shown, 2 thin omitted)
- Extraction: 89% EXTRACTED · 11% INFERRED · 0% AMBIGUOUS · INFERRED: 19 edges (avg confidence: 0.89)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- model.ts
- App()
- Library.tsx
- main.tsx
- 資料安全
- core.mjs
- Props
- vite-env.d.ts

## God Nodes (most connected - your core abstractions)
1. `App()` - 18 edges
2. `Drawer()` - 11 edges
3. `plan()` - 10 edges
4. `Props` - 7 edges
5. `createSample()` - 7 edges
6. `Legacy()` - 6 edges
7. `Modal()` - 6 edges
8. `named()` - 6 edges
9. `pack()` - 6 edges
10. `connect()` - 6 edges

## Surprising Connections (you probably didn't know these)
- `杯測` --documents--> `App()`  [INFERRED]
  README.md → src/main.tsx
- `杯測` --documents--> `score()`  [INFERRED]
  README.md → src/model.ts
- `資料安全` --documents--> `pack()`  [INFERRED]
  README.md → src/model.ts
- `資料安全` --documents--> `plan()`  [INFERRED]
  README.md → src/model.ts
- `資料安全` --documents--> `legacyRecords()`  [INFERRED]
  README.md → src/storage.ts

## Import Cycles
- None detected.

## Communities (8 total, 2 thin omitted)

### Community 0 - "model.ts"
Cohesion: 0.14
Nodes (16): impressions, Props, Results(), archive, aromas, attributes, cups, defects (+8 more)

### Community 1 - "App()"
Cohesion: 0.20
Nodes (10): Card(), App(), ask(), change(), navigate(), open(), save(), start() (+2 more)

### Community 2 - "Library.tsx"
Cohesion: 0.23
Nodes (12): Drawer(), group(), move(), read(), send(), pack(), plan(), combine() (+4 more)

### Community 3 - "main.tsx"
Cohesion: 0.23
Nodes (9): labels(), Page, Legacy(), remove(), Modal(), root, Library, legacyRecords() (+1 more)

### Community 4 - "資料安全"
Cohesion: 0.17
Nodes (5): CVA 杯測評估, 杯測, 資料安全, connect(), save()

### Community 5 - "core.mjs"
Cohesion: 0.25
Nodes (6): a, b, db, empty, g, t

## Knowledge Gaps
- **2 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.