# Development workflow

Prioritize correctness over token savings. Keep lookups focused and avoid redundant reads.

1. Use Graphify first from the project root with `tools/graphify query "<symbol or topic>"`.
   You may skip the initial lookup only for simple tasks with a known location, clear impact, and no cross-module dependencies.
   Use `tools/graphify explain score`, `tools/graphify path Results score`, or
   `graphify-out/GRAPH_REPORT.md` as needed. First use installs the pinned
   `graphifyy` from PyPI with Python 3.12, venv, and pip. For offline lookups, use
   the committed `graph.json` first and report the limitation.
2. Use Graphify only for navigation and dependency analysis. Its output is never authoritative.
   Read full functions, dependencies, and tests as needed. Verify the implementation against the latest source and relevant tests.
   Broaden the investigation if evidence is incomplete or conflicting.
   Before editing, check definitions, callers, and tests directly. Verify `INFERRED` links independently.
3. After edits, stage new source files, then run `tools/graphify update` for an incremental update.
   Check graph diffs and query results. Commit changed `graph.json` and `GRAPH_REPORT.md` with the code.
   Use `tools/graphify update --force` for a full rebuild only after confirming deletions or renames are intentional.
   Fix or report update failures. Never claim the graph is current after a failed update.

Update only through the project wrapper. Index only Git-tracked app code, tests, README, and designated config files.
Review scope and semantic links in `tools/update_graph.py` when adding source types or changing documentation or entry points.
Exclude secrets, personal data, real cupping data, and backups before scanning.
Keep third-party dependencies, caches, virtual environments, build artifacts, and generated `graph.html` out of commits.
Never send project content to external models.
