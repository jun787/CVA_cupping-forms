"""Build the project graph locally with Graphify's per-file AST cache."""
import argparse
import hashlib
import json
import networkx as nx
from pathlib import Path
import re
import subprocess

from graphify.analyze import god_nodes, surprising_connections
from graphify.build import build_from_json
from graphify.cluster import cluster, score_all
from graphify.export import to_html, to_json
from graphify.extract import extract
from graphify.report import generate

parser = argparse.ArgumentParser()
parser.add_argument("--force", action="store_true", help="allow intentional graph shrink")
args = parser.parse_args()
root = Path.cwd()
out = Path("graphify-out")
out.mkdir(exist_ok=True)
# Only reviewed metadata gets file nodes. Never parse JSON/YAML values as symbols.
metadata = {
    "index.html": "index_html",
    "src/styles.css": "styles_css",
    "package.json": "package_json",
    "tsconfig.json": "tsconfig_json",
    "tsconfig.app.json": "tsconfig_app",
    ".github/workflows/copilot-setup-steps.yml": "copilot_setup",
}
tracked = subprocess.check_output(["git", "ls-files", "-z"], text=True).split("\0")
blocked = re.compile(r"(^|/)([.]|node_modules/|vendor/|dist/|build/|coverage/|cache/|generated/)|secret|credential|private[._-]?key|backup|[.]min[.]", re.I)
paths = []
for name in tracked:
    path = Path(name)
    if not path.is_file() or path.resolve() != root / path:
        continue
    if name in ("README.md", "vite.config.ts") or (
        name.startswith(("src/", "test/", "public/"))
        and path.suffix in {".ts", ".tsx", ".js", ".jsx", ".mjs", ".md"}
        and not blocked.search(name)
    ):
        paths.append(path)

# Graphify bypasses its file cache for JS/TS. Reuse unaffected subgraphs
# across checkouts and parse dependencies together for symbol resolution.
sources = {str(p) for p in paths}
digests = {str(p): hashlib.sha256(p.read_bytes()).hexdigest() for p in paths}
target = out / "graph.json"
previous = json.loads(target.read_text()) if target.exists() and not args.force else {}
old = previous.get("graph", {}).get("source_sha256", {})
affected = set(sources)
graph = nx.Graph()
if old.keys() == sources:
    for link in previous["links"]:
        link.update(_src=link["source"], _tgt=link["target"])
    graph = nx.node_link_graph(previous, edges="links")
    graph.remove_nodes_from([n for n, d in graph.nodes(data=True)
                             if d["source_file"] not in sources])
    graph.remove_edges_from([(a, b) for a, b, d in graph.edges(data=True)
                             if d.get("_origin") == "semantic"])
    affected = {f for f in sources if digests[f] != old[f]}
    # Refresh callers transitively, even when only an exported type changed.
    imports = nx.DiGraph()
    imports.add_nodes_from(sources)
    for a, b, d in graph.edges(data=True):
        caller = d.get("source_file")
        if caller in sources:
            for node in (a, b):
                imports.add_edge(caller, graph.nodes[node]["source_file"])
    for f in list(affected):
        affected.update(nx.ancestors(imports, f))
    graph.remove_nodes_from([n for n, d in graph.nodes(data=True)
                             if d["source_file"] in affected])
    for _, attrs in graph.nodes(data=True):
        for field in ("community", "community_name", "norm_label"):
            attrs.pop(field, None)

# Include current relative imports, including newly introduced dependencies.
needed = affected.copy()
pending = list(needed)
while pending:
    path = Path(pending.pop())
    for spec in re.findall(r"""(?:from|import)\s*["'](\.[^"']+)["']""", path.read_text()):
        base = (path.parent / spec).resolve()
        for dep in paths:
            if dep.resolve() in (base, Path(str(base) + dep.suffix), base / ("index" + dep.suffix)):
                if str(dep) not in needed:
                    needed.add(str(dep))
                    pending.append(str(dep))
print(f"Refreshing {len(affected)}/{len(paths)} files, {len(needed - affected)} dependencies")
if needed:
    data = extract([p for p in paths if str(p) in needed], root=root, cache_root=root, parallel=False)
    if not data["nodes"] or data["failed_sources"]:
        raise SystemExit("Extraction failed. Check source files before updating.")
    fresh = build_from_json(data, root=str(root))
    fresh.remove_nodes_from([n for n, d in fresh.nodes(data=True)
                             if d.get("source_file") not in needed])
    graph = nx.compose(graph, fresh)
for name, key in metadata.items():
    if name in tracked and Path(name).is_file() and Path(name).resolve() == root / name:
        graph.add_node(key, label=Path(name).name, file_type="code", source_file=name,
                       source_location="L1", _origin="semantic")

# Reviewed links for docs, entry points and tests outside AST call resolution.
links = [
    ("index_html", "loads", "src_main"),
    ("src_main", "imports", "styles_css"),
    ("tsconfig_json", "references", "tsconfig_app"),
    ("tsconfig_app", "includes", "src_main"),
    ("package_json", "builds_with", "vite_config"),
    ("package_json", "builds_with", "tsconfig_json"),
    ("package_json", "runs", "test_core"),
    ("copilot_setup", "installs_from", "package_json"),
    ("readme_cva_杯測評估", "documents", "package_json"),
    ("readme_杯測", "documents", "src_model_score"),
    ("readme_杯測", "documents", "src_main_app"),
    ("readme_資料安全", "documents", "public_sw"),
    ("readme_資料安全", "documents", "src_storage_connect"),
    ("readme_資料安全", "documents", "src_storage_legacyrecords"),
    ("readme_資料安全", "documents", "src_model_plan"),
    ("readme_資料安全", "documents", "src_model_pack"),
]
for a, relation, b in links:
    if a not in graph or b not in graph:
        raise SystemExit(f"Review outdated semantic link: {a} -> {b}")
    graph.add_edge(a, b, _src=a, _tgt=b, relation=relation, confidence="INFERRED", confidence_score=0.9,
                   source_file=graph.nodes[a]["source_file"], weight=1.0, _origin="semantic")

ordered = nx.Graph()
ordered.add_nodes_from(sorted(graph.nodes(data=True)))
ordered.add_edges_from(sorted((min(a,b), max(a,b), d) for a,b,d in graph.edges(data=True)))
graph = ordered
groups = cluster(graph)
labels = {i: graph.nodes[max(sorted(nodes), key=lambda n: graph.degree[n])]["label"]
          for i, nodes in groups.items()}
files = sources | metadata.keys()
report = generate(graph, groups, score_all(graph, groups), labels, god_nodes(graph),
                  surprising_connections(graph, groups),
                  {"total_files": len(files), "total_words": sum(
                      len(Path(f).read_text().split()) for f in files)},
                  {"input": 0, "output": 0}, "CVA_cupping-forms")
if not to_json(graph, groups, str(out / "graph.json"), force=args.force, built_at_commit="", community_labels=labels):
    raise SystemExit("Graph shrank. Review deletions before using --force.")
payload = json.loads(target.read_text())
payload["graph"]["source_sha256"] = digests
target.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n")
report = re.sub(r"  \(\d{4}-\d{2}-\d{2}\)", "", report, count=1)
(out / "GRAPH_REPORT.md").write_text(report)
to_html(graph, groups, str(out / "graph.html"), community_labels=labels)
print(graph)
