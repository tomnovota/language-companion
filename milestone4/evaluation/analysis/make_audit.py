"""Builds the hand-audit sheet for the LLM judge: a fixed random sample of outputs with the judge's
verdicts, for a team member to check against the photo and mark agree / disagree.

Sample: for part A one run per case and condition (16 of 48 outputs); for part B one run per
learner for the full and profileOnly conditions (12 of 54). Seed fixed, so the sample is reproducible.

Run:  analysis/.venv/bin/python analysis/make_audit.py   ->  analysis/audit/audit_sheet.csv + audit_outputs.md
After filling in the human_* columns, technical.py reports the agreement (see audit_agreement()).
"""

import csv
import json
import random
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "analysis" / "audit"
OUT.mkdir(parents=True, exist_ok=True)
random.seed(2026)

rows, texts = [], []
plan = [("translate", c, cond) for c in sorted(p.name for p in (ROOT / "results" / "translate").iterdir()) for cond in ["harness", "baseline"]]
plan += [("lessons", c, cond) for c in sorted(p.name for p in (ROOT / "results" / "lessons").iterdir()) for cond in ["full", "profileOnly"]]
for part, case, condition in plan:
    run = random.randint(1, 3)
    output = json.loads((ROOT / "results" / part / case / f"{condition}_r{run}.json").read_text())
    verdict = json.loads((ROOT / "results" / "judge" / part / case / f"{condition}_r{run}_p1.json").read_text())["verdict"]
    key = f"{part}/{case}/{condition}_r{run}"
    if part == "translate":
        judged = {
            "items_present": sum(i["present"] for i in verdict["items"]),
            "items_total": len(verdict["items"]),
            "prices_wrong": ", ".join(i["id"] for i in verdict["items"] if i["price"] == "wrong"),
            "criteria_failed": ", ".join(c["id"] for c in verdict["criteria"] if not c["pass"]),
            "score_1_5": verdict["usefulness"],
        }
        text = output["rendered"]
    else:
        judged = {
            "items_present": sum(p["personal"] for p in verdict["phrases"]),
            "items_total": len(verdict["phrases"]),
            "prices_wrong": ", ".join(p["target"] for p in verdict["phrases"] if p["violation"]),
            "criteria_failed": ", ".join(c["id"] for c in verdict["criteria"] if not c["pass"]),
            "score_1_5": verdict["relevance"],
        }
        text = json.dumps(output["lessons"], ensure_ascii=False, indent=1)
    rows.append({"output": key, **judged, "human_items_agree": "", "human_flags_agree": "", "human_criteria_agree": "", "human_score_1_5": "", "human_notes": ""})
    texts.append(f"## {key}\n\n```\n{text}\n```\n")

with open(OUT / "audit_sheet.csv", "w", newline="") as f:
    writer = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
    writer.writeheader()
    writer.writerows(rows)
(OUT / "audit_outputs.md").write_text(
    "# Outputs to audit\n\nCompare each output with its photo (cases/photos) and with the case in cases/*.json, then fill in the human_* columns of audit_sheet.csv:\n"
    "- human_items_agree: 1 if the judge's count of present items (part A) / personal phrases (part B) is right within ±1, else 0\n"
    "- human_flags_agree: 1 if the listed wrong prices (A) / violations (B) are exactly the real ones, else 0\n"
    "- human_criteria_agree: 1 if every pass/fail of the criteria is right, else 0\n"
    "- human_score_1_5: your own score with the same rubric (scripts/judge.ts), without looking at the judge's score first if possible\n\n"
    + "\n".join(texts)
)
print(f"{len(rows)} outputs written to {OUT}")
