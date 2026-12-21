"""Export only public editorial notes, release metadata and development counts."""
import hashlib
import json
import sqlite3
import sys
from pathlib import Path
from urllib.parse import urlsplit


def digest(data):
    return hashlib.sha256(data).hexdigest()


def read(path):
    return json.loads(path.read_text(encoding="utf8"))


def export(root):
    current = root / "p0-twelfth"
    assets = current / "assets"
    projection = read(assets / "projection.json")
    db = assets / "projection.db"
    if digest(db.read_bytes()) != projection["db_sha256"]:
        raise ValueError("Projection digest mismatch")
    connection = sqlite3.connect(db.as_uri() + "?mode=ro&immutable=1", uri=True)
    try:
        sources = connection.execute("SELECT count(DISTINCT source) FROM chunk").fetchone()[0]
        # Only the page-to-chunk index and relation counts, no original spans.
        counts = dict(connection.execute("SELECT cid, count(*) FROM edge GROUP BY cid"))
        pages = {}
        for name, cid in connection.execute("SELECT name,cid FROM cites ORDER BY name,cid"):
            pages.setdefault(name, []).append(cid)
        for name, meta in projection["wiki"].items():
            if sorted(meta["chunk_ids"]) != pages.get(name, []):
                raise ValueError("Wiki index mismatch")
    finally:
        connection.close()
    stats = projection["stats"]
    if sum(counts.values()) != stats["edges"] or len(pages) != stats["pages"]:
        raise ValueError("Invalid graph counts")
    notes = []
    for line in (current / "supplemental.jsonl").read_text(encoding="utf8").splitlines():
        row = json.loads(line)
        if (row["kind"] != "editorial_synthesis" or not row["chunk_id"].startswith("supplement/")
                or digest(row["text"].encode()) != row["sha256"] or not row["provenance"]
                or not all(urlsplit(u).scheme == "https" and urlsplit(u).hostname for u in row["provenance"])):
            raise ValueError("Invalid editorial note")
        notes.append({k: row[k] for k in ("chunk_id", "text", "provenance", "sha256")})
    def metrics(folder):
        items = read(root / folder / "paid/thresholds.json")["metrics"]
        return {key: {k: row[k] for k in ("count", "total", "status", "target", "gap") if k in row}
                for key, row in items.items()}
    current_profile = root / "p0-sixteenth/paid"
    profile = read(current_profile / "profile.json")
    audit = read(current_profile / "ranking-diagnostic.json")
    if (set(audit) != {"r14", "r15"} or not audit["r14"]["qrels_sha256"]
            or audit["r14"]["qrels_sha256"] != audit["r15"]["qrels_sha256"]):
        raise ValueError("Different labels for paired rankings")
    history = {}
    for version, record in audit.items():
        diagnostic = record["file_ndcg"]
        if (set(diagnostic) != {"value", "observations"} or diagnostic["observations"] != 800
                or type(diagnostic["value"]) not in (int, float) or not 0 <= diagnostic["value"] <= 1):
            raise ValueError("Invalid file-level diagnostic")
        history[version] = diagnostic["value"]
    projects = {"MultiAgent", "AgenticRAG", "MixedRAG"}
    if set(profile) != {"r14", "r15"}:
        raise ValueError("Unexpected business profile rounds")
    for version, panel in profile.items():
        if set(panel) != projects:
            raise ValueError("Unexpected business profile projects")
        if [x["id"] for x in panel["MixedRAG"]] != [
                "graded_ndcg", "semantic", "reasoning", "qualitative", "numeric"]:
            raise ValueError("Unexpected MixedRAG profile")
        for project, items in panel.items():
            if len(items) != 5 or len({x["id"] for x in items}) != 5:
                raise ValueError("Each project needs five distinct metrics")
            for x in items:
                if not 90 <= x["target"] <= 100:
                    raise ValueError("Invalid target")
                if x["id"] == "graded_ndcg":
                    if (project != "MixedRAG" or x["target"] != 90 or x["label"] != "分级 nDCG@10"
                            or x["observations"] != 800 or type(x["value"]) not in (int, float)
                            or not 0 <= x["value"] <= 1):
                        raise ValueError("Invalid ranking sample")
                    passed = x["value"] >= x["target"] / 100
                else:
                    if not 0 <= x["count"] <= x["total"] or not x["total"]:
                        raise ValueError("Invalid sample")
                    passed = x["count"] * 100 >= x["target"] * x["total"]
                if x["status"] != ("pass" if passed else "below_target"):
                    raise ValueError("Inconsistent verdict")
            panel[project] = [{k: item[k] for k in ("id", "label", "status", "target", "count",
                                "total", "value", "observations") if k in item} for item in items]
    for project in projects:
        def spec(version):
            return [(x["id"], x["label"], x["target"]) for x in profile[version][project]]
        if spec("r14") != spec("r15"):
            raise ValueError("Different metric definitions")
    follow = read(root / "p0-fifteenth/paid/turns.json")["followup"]
    evidence = read(root / "p0-fifteenth/paid/paths.json")
    visible = evidence["all"]["visible"]
    if (visible["total"] != 800 or visible["after"] - visible["before"] != visible["gain"] - visible["loss"]
            or not 0 <= follow["joint"] <= follow["journal"] <= follow["eligible"] == 12):
        raise ValueError("Invalid diagnostic sample")
    replay = read(current_profile / "selection.json")
    all_rows = replay["all"]
    baseline, picked = all_rows["r15"], all_rows[replay["chosen"]]
    core = profile["r15"]["MixedRAG"][0]
    if (replay["chosen"] != "refill" or all_rows["n"] != core["observations"]
            or abs(baseline["value"] - core["value"]) > 1e-12
            or baseline["visible"] != visible["after"] or not 0 <= picked["value"] <= 1
            or picked["visible"] != baseline["visible"] + picked["gain"] - picked["loss"]
            or not 0 <= picked["visible"] <= all_rows["n"] or picked["duplicates"] != 0):
        raise ValueError("Inconsistent frozen ranking replay")
    trial = {key: picked[key] for key in ("value", "visible", "gain", "loss", "duplicates", "empty")}
    trial["priorDuplicates"] = baseline["duplicates"]
    diagnostics = dict(fileNdcg=history, trial=trial, turns={k: follow[k] for k in ("journal", "joint", "eligible", "writes", "requests")},
                       paths={k: visible[k] for k in ("before", "after", "total")},
                       unverified=evidence["labels"]["unverified"])
    # Keep R14/R15 and its frozen-pool replay as an independent historical pair.
    paid = root / "p0-seventeenth-verified/paid"
    core = read(Path(__file__).resolve().parents[1] / "src/assets/acceptance.json")
    inputs = ("verified-final", "profile", "paired-business", "thresholds")
    if (core["previous"] != "r16" or core["current"] != "r17"
            or core["inputs"] != {k: digest((paid / (k + ".json")).read_bytes()) for k in inputs}
            or core["profile"] != read(paid / "profile.json")):
        raise ValueError("RiskEval export does not match the completed run")
    report = read(paid / "paired-business.json")
    for version, side in (("r16", "previous"), ("r17", "current")):
        diag = report[side]["diagnostics"]
        if (core["qrels_sha256"] != diag["qrels_sha256"]
                or core["fileNdcg"][version] != diag["file_ndcg"]["value"]):
            raise ValueError("Mismatched paired ranking")
    followup = read(paid / "turns.json")["followup"]
    coverage = read(paid / "paths.json")
    path = coverage["all"]["visible"]
    previous = read(root / "p0-sixteenth-release/paid/paths.json")["all"]["visible"]
    effects = read(paid / "reading-effects.json")
    variants = read(paid / "paraphrase-pairs.json")["all"]["retrieval"]
    if (effects["qrels"] != core["qrels_sha256"] or effects["n"] != 800
            or effects["difference"]["n"] != 200
            or effects["better"] + effects["worse"] + effects["unchanged"] != 800
            or abs(effects["after"] - core["profile"]["r17"]["MixedRAG"][0]["value"]) > 1e-12
            or abs(100*(effects["after"] - effects["before"]) - effects["difference"]["delta_pp"]) > 1e-8
            or not 0 <= variants["previous"] <= variants["total"] == 56
            or not 0 <= variants["current"] <= variants["total"]):
        raise ValueError("Unverified paired diagnostics")
    if (path["total"] != 800 or path["before"] != previous["after"]
            or path["after"] - path["before"] != path["gain"] - path["loss"]
            or followup["writes"] + followup["requests"] != followup["journal"]
            or not 0 <= followup["joint"] <= followup["journal"] <= followup["eligible"] == 12):
        raise ValueError("Incomplete diagnostics")
    diagnostics17 = dict(reading={k: effects[k] for k in ("before","after","better","worse","unchanged")},
                         variants={k: variants[k] for k in ("previous","current","total")},
                         turns={k: followup[k] for k in diagnostics["turns"]},
                         paths={k: path[k] for k in diagnostics["paths"]},
                         unverified=coverage["labels"]["unverified"])
    return dict(r17=metrics("p0-seventeenth-verified"), diagnostics17=diagnostics17,
                r16=metrics("p0-sixteenth-release"),
                r15=metrics("p0-fifteenth"), diagnostics=diagnostics, r11=metrics("p0-eleventh"), r12=metrics("p0-twelfth"),
                r13=metrics("p0-thirteenth"), r14=metrics("p0-fourteenth"), profile=profile,
                release=projection["release"], sources=sources, chunks=stats["chunks"],
                edges=stats["edges"], outcomes=read(current / "paid/edge-outcomes.json")["summary"],
                pages=[dict(name=name, chunks=[dict(id=cid, edges=counts.get(cid, 0)) for cid in ids])
                       for name, ids in pages.items()], notes=notes)


if __name__ == "__main__":
    target = Path(__file__).resolve().parents[1] / "src/assets/workbench.json"
    snapshot = export(Path(sys.argv[1]).resolve())
    target.write_text(json.dumps(snapshot, ensure_ascii=False, indent=2) + "\n", encoding="utf8")
