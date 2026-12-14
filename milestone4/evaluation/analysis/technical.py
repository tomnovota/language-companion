"""Technical evaluation: aggregates the runs and the judge verdicts into tables and figures.

Reads  results/translate, results/lessons, results/judge  and the cases in cases/.
Writes analysis/out/*.csv, analysis/out/*.md and analysis/out/fig_*.png.

Run:  analysis/.venv/bin/python analysis/technical.py   (from milestone4/evaluation)
"""

from __future__ import annotations

import json
import re
from itertools import combinations
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import pandas as pd
from scipy import stats

ROOT = Path(__file__).resolve().parent.parent
RESULTS = ROOT / "results"
OUT = ROOT / "analysis" / "out"
OUT.mkdir(parents=True, exist_ok=True)

TRANSLATE_CASES = {c["id"]: c for c in json.loads((ROOT / "cases" / "translate_cases.json").read_text())["cases"]}
LESSON_CASES = {c["id"]: c for c in json.loads((ROOT / "cases" / "lesson_cases.json").read_text())["cases"]}

RUN = re.compile(r"(?P<condition>\w+)_r(?P<run>\d+)\.json$")
JUDGED = re.compile(r"(?P<condition>\w+)_r(?P<run>\d+)_p(?P<pass>\d+)\.json$")


def load(path: Path) -> dict:
    return json.loads(path.read_text())


def judge_passes(part: str, case: str, condition: str, run: int) -> list[dict]:
    folder = RESULTS / "judge" / part / case
    return [load(p)["verdict"] for p in sorted(folder.glob(f"{condition}_r{run}_p*.json")) if "verdict" in load(p)]


def mean(values):
    values = list(values)
    return sum(values) / len(values) if values else float("nan")


# ---------------------------------------------------------------- part A: translate

def translate_rows() -> pd.DataFrame:
    rows = []
    for case_dir in sorted((RESULTS / "translate").iterdir()):
        case = TRANSLATE_CASES[case_dir.name]
        priced = [i["id"] for i in case["items"] if i["prices"]]
        for path in sorted(case_dir.glob("*.json")):
            m = RUN.match(path.name)
            result = load(path)
            row = {"case": case["id"], "type": case["type"], "condition": m["condition"], "run": int(m["run"]), "failed": "error" in result}
            if row["failed"]:
                rows.append(row)
                continue
            usage = result["usage"]
            row.update(
                seconds=result["seconds"],
                tokens_in=sum(u["in"] for u in usage),
                tokens_out=sum(u["out"] for u in usage),
                answer_chars=len(result["rendered"]),
            )
            verdicts = judge_passes("translate", case["id"], m["condition"], int(m["run"]))
            per_pass = []
            for v in verdicts:
                items = {i["id"]: i for i in v["items"]}
                correct = sum(1 for p in priced if items.get(p, {}).get("price") == "correct")
                wrong = sum(1 for p in priced if items.get(p, {}).get("price") == "wrong")
                per_pass.append(
                    dict(
                        coverage=mean(1.0 if items.get(i["id"], {}).get("present") else 0.0 for i in case["items"]),
                        price_recall=correct / len(priced) if priced else float("nan"),
                        price_precision=correct / (correct + wrong) if (correct + wrong) else float("nan"),
                        wrong_prices=wrong,
                        invented_prices=sum(1 for n in v["noPrice"] if n["inventedPrice"]),
                        criteria=mean(1.0 if c["pass"] else 0.0 for c in v["criteria"]),
                        usefulness=v["usefulness"],
                        **{f"crit_{c['id']}": 1.0 if c["pass"] else 0.0 for c in v["criteria"]},
                    )
                )
            # The two judge passes are averaged (each verdict counts half).
            for key in per_pass[0] if per_pass else []:
                row[key] = mean(p[key] for p in per_pass if pd.notna(p[key])) if any(pd.notna(p[key]) for p in per_pass) else float("nan")
            row["judge_passes"] = len(per_pass)
            rows.append(row)
    return pd.DataFrame(rows)


# ---------------------------------------------------------------- part B: lessons

def lesson_rows() -> pd.DataFrame:
    rows = []
    for case_dir in sorted((RESULTS / "lessons").iterdir()):
        case = LESSON_CASES[case_dir.name]
        got_it = {c["target"] for c in case["learned"] if c.get("status") == "got-it"}
        for path in sorted(case_dir.glob("*.json")):
            m = RUN.match(path.name)
            result = load(path)
            row = {"case": case["id"], "condition": m["condition"], "run": int(m["run"]), "failed": "error" in result}
            if row["failed"] or not result["lessons"]:
                row["failed"] = True
                rows.append(row)
                continue
            lesson = result["lessons"][0]
            targets = [p["target"] for p in lesson["phrases"]]
            usage = result["usage"]
            # Deterministic checks against the case (no judge involved).
            row.update(
                title=lesson["title"],
                targets=" / ".join(targets),
                n_phrases=len(targets),
                mean_target_chars=mean(len(re.sub(r"[\s？?！!。，,]", "", t)) for t in targets),
                expect_met=mean(1.0 if any(s in t for t in targets for s in group) else 0.0 for group in case["expect"]),
                avoid_hits=sum(1 for t in targets if any(s in t for s in case["avoid"])),
                got_it_repeats=sum(1 for t in targets if t.strip("？?") in {g.strip("？?") for g in got_it}),
                encounter_linked=1.0 if lesson.get("encounterId") else 0.0,
                simplified=1.0 if result["simplifiedAfterRetry"] else 0.0,
                retried=1.0 if result["retriedForSimplified"] else 0.0,
                seconds=result["seconds"],
                tokens_in=sum(u["in"] for u in usage),
                tokens_out=sum(u["out"] for u in usage),
            )
            verdicts = judge_passes("lessons", case["id"], m["condition"], int(m["run"]))
            per_pass = [
                dict(
                    personal=mean(1.0 if p["personal"] else 0.0 for p in v["phrases"]),
                    violations=sum(1 for p in v["phrases"] if p["violation"]),
                    criteria=mean(1.0 if c["pass"] else 0.0 for c in v["criteria"]),
                    relevance=v["relevance"],
                    **{f"crit_{c['id']}": 1.0 if c["pass"] else 0.0 for c in v["criteria"]},
                )
                for v in verdicts
            ]
            for key in per_pass[0] if per_pass else []:
                row[key] = mean(p[key] for p in per_pass)
            row["judge_passes"] = len(per_pass)
            rows.append(row)
    return pd.DataFrame(rows)


# ---------------------------------------------------------------- judge consistency

def kappa(a: list, b: list) -> float:
    """Cohen's kappa of two lists of labels."""
    labels = sorted(set(a) | set(b))
    n = len(a)
    observed = sum(1 for x, y in zip(a, b) if x == y) / n
    expected = sum((a.count(lab) / n) * (b.count(lab) / n) for lab in labels)
    return (observed - expected) / (1 - expected) if expected < 1 else 1.0


def judge_agreement() -> pd.DataFrame:
    """Agreement between the two judge passes on the same outputs."""
    records = []
    for part in ["translate", "lessons"]:
        pairs: dict[str, tuple[list, list]] = {}
        for case_dir in sorted((RESULTS / "judge" / part).iterdir()):
            groups: dict[str, list[dict]] = {}
            for path in sorted(case_dir.glob("*.json")):
                m = JUDGED.match(path.name)
                data = load(path)
                if "verdict" in data:
                    groups.setdefault(f"{m['condition']}_{m['run']}", []).append(data["verdict"])
            for verdicts in groups.values():
                if len(verdicts) < 2:
                    continue
                first, second = verdicts[0], verdicts[1]

                def add(name, x, y):
                    pairs.setdefault(name, ([], []))
                    pairs[name][0].append(x)
                    pairs[name][1].append(y)

                for x, y in zip(first["criteria"], second["criteria"]):
                    add("criteria pass/fail", x["pass"], y["pass"])
                if part == "translate":
                    for x, y in zip(first["items"], second["items"]):
                        add("item present", x["present"], y["present"])
                        if x["price"] != "not_scored":
                            add("item price", x["price"], y["price"])
                    add("usefulness (1-5)", first["usefulness"], second["usefulness"])
                else:
                    for x, y in zip(first["phrases"], second["phrases"]):
                        add("phrase personal", x["personal"], y["personal"])
                        add("phrase violation", x["violation"], y["violation"])
                    add("relevance (1-5)", first["relevance"], second["relevance"])
        for name, (a, b) in pairs.items():
            exact = mean(1.0 if x == y else 0.0 for x, y in zip(a, b))
            record = {"part": part, "measure": name, "n": len(a), "agreement": exact, "kappa": kappa(a, b)}
            if "(1-5)" in name:
                record["within_1"] = mean(1.0 if abs(x - y) <= 1 else 0.0 for x, y in zip(a, b))
                record["kappa"] = float("nan")
                record["spearman"] = stats.spearmanr(a, b).statistic
            records.append(record)
    return pd.DataFrame(records)


# ---------------------------------------------------------------- statistics

def paired_test(df: pd.DataFrame, metric: str, a: str, b: str) -> dict:
    """Wilcoxon signed-rank test over cases, on the per-case mean of the runs."""
    per_case = df.groupby(["case", "condition"])[metric].mean().unstack()
    per_case = per_case[[a, b]].dropna()
    diff = per_case[a] - per_case[b]
    result = {"metric": metric, "a": a, "b": b, "cases": len(per_case), "mean_a": per_case[a].mean(), "mean_b": per_case[b].mean(),
              "median_diff": diff.median(), "a_better": int((diff > 0).sum()), "b_better": int((diff < 0).sum()), "ties": int((diff == 0).sum())}
    if (diff != 0).sum() >= 1:
        test = stats.wilcoxon(per_case[a], per_case[b], zero_method="wilcox", alternative="two-sided", method="auto")
        result["W"] = test.statistic
        result["p"] = test.pvalue
    return result


def fmt(value, digits=2):
    if isinstance(value, str):
        return value
    if pd.isna(value):
        return "–"
    return f"{value:.{digits}f}"


def markdown_table(df: pd.DataFrame, digits=2) -> str:
    cols = list(df.columns)
    lines = ["| " + " | ".join(str(c) for c in cols) + " |", "|" + "---|" * len(cols)]
    for _, row in df.iterrows():
        lines.append("| " + " | ".join(fmt(row[c], digits) for c in cols) + " |")
    return "\n".join(lines)


def figure(df: pd.DataFrame, path: Path, conditions: dict, metrics: list):
    """One panel per metric: bars are means over cases, dots are cases, lines connect the same case."""
    fig, axes = plt.subplots(1, len(metrics), figsize=(6.7, 2.05))
    for ax, (metric, label, top) in zip(axes, metrics):
        data = df.groupby(["case", "condition"])[metric].mean().unstack()[list(conditions)]
        for i, (condition, (name, color)) in enumerate(conditions.items()):
            values = data[condition].dropna()
            ax.bar(i, values.mean(), color=color, alpha=0.45, width=0.8, label=name)
            ax.scatter([i] * len(values), values, color=color, s=16, zorder=3)
        for _, row in data.dropna().iterrows():
            ax.plot(range(len(conditions)), row.values, color="#999", lw=0.6)
        ax.set_xticks([])
        ax.set_yticks([0, 0.5, 1] if top == 1 else [1, 3, 5])
        ax.set_ylim(0 if top == 1 else 1, top * 1.05)
        ax.set_title(label)
        ax.spines[["top", "right"]].set_visible(False)
    handles, labels = axes[0].get_legend_handles_labels()
    fig.legend(handles, labels, loc="lower center", ncol=len(conditions), frameon=False)
    fig.tight_layout(rect=(0, 0.13, 1, 1))
    fig.savefig(path)
    plt.close(fig)


def main():
    report = ["# Technical evaluation: generated tables", "", "Generated by analysis/technical.py from results/. Do not edit by hand.", ""]

    # ---- part A
    t = translate_rows()
    t.to_csv(OUT / "translate_runs.csv", index=False)
    metrics = ["coverage", "price_recall", "price_precision", "wrong_prices", "invented_prices", "criteria", "usefulness", "seconds", "tokens_out", "answer_chars"]
    overall = t[~t.failed].groupby("condition")[metrics].agg(["mean", "std"])
    overall.to_csv(OUT / "translate_overall.csv")
    per_case = t[~t.failed].groupby(["case", "condition"])[["coverage", "price_recall", "criteria", "usefulness", "seconds", "tokens_out"]].mean().reset_index()
    per_case.to_csv(OUT / "translate_per_case.csv", index=False)
    crit = t[~t.failed].filter(regex=r"^(case|condition|crit_)").groupby(["case", "condition"]).mean().reset_index()
    crit.to_csv(OUT / "translate_criteria.csv", index=False)

    summary = pd.DataFrame({
        "condition": overall.index,
        **{f"{m} mean": overall[(m, "mean")].values for m in metrics},
        **{f"{m} sd": overall[(m, "std")].values for m in ["coverage", "criteria", "usefulness", "seconds"]},
    })
    report += ["## Part A: translate and help (8 cases × 3 runs per condition)", "", f"Failed runs: {int(t.failed.sum())}", "", markdown_table(summary), ""]
    menus = t[~t.failed & t.case.isin(["T1", "T2", "T3", "T4"])].groupby("condition")[["coverage", "price_recall", "price_precision", "wrong_prices", "criteria", "usefulness"]].mean().reset_index()
    report += ["### The four menus only (T1-T4): here price_recall counts prices only; T6 and T8 add times, dates and doses", "", markdown_table(menus), ""]
    without_t6 = t[~t.failed & (t.case != "T6")].groupby("condition")[["coverage", "price_recall", "criteria", "usefulness"]].mean().reset_index()
    report += ["### Without T6 (its request was a yes/no question, so the baseline did not translate)", "", markdown_table(without_t6), ""]
    report += ["### Per case (mean of 3 runs, judge passes averaged)", "", markdown_table(per_case), ""]
    report += ["### Criteria pass rate per case", "", markdown_table(crit), ""]
    tests = pd.DataFrame([paired_test(t[~t.failed], m, a, b) for a, b in [("harness", "baseline"), ("harness", "carefulPrompt"), ("carefulPrompt", "baseline")] for m in ["coverage", "price_recall", "criteria", "usefulness", "seconds", "tokens_out"]])
    tests.to_csv(OUT / "translate_tests.csv", index=False)
    report += ["### Pairwise Wilcoxon signed-rank over cases (per-case means, uncorrected)", "", markdown_table(tests, 3), ""]

    # ---- part B
    lessons = lesson_rows()
    lessons.to_csv(OUT / "lesson_runs.csv", index=False)
    lmetrics = ["expect_met", "avoid_hits", "got_it_repeats", "encounter_linked", "personal", "violations", "criteria", "relevance", "n_phrases", "mean_target_chars", "simplified", "seconds", "tokens_in", "tokens_out"]
    ok = lessons[~lessons.failed]
    loverall = ok.groupby("condition")[lmetrics].mean().reindex(["full", "noMemory", "profileOnly"]).reset_index()
    loverall.to_csv(OUT / "lesson_overall.csv", index=False)
    lper_case = ok.groupby(["case", "condition"])[["expect_met", "personal", "violations", "criteria", "relevance"]].mean().reset_index()
    lper_case.to_csv(OUT / "lesson_per_case.csv", index=False)
    report += ["## Part B: lessons with and without context (6 learners × 3 runs per condition)", "", f"Failed or empty runs: {int(lessons.failed.sum())}", "", markdown_table(loverall), ""]
    report += ["### Per case", "", markdown_table(lper_case), ""]
    ltests = pd.DataFrame([paired_test(ok, m, a, b) for m in ["expect_met", "personal", "criteria", "relevance"] for a, b in [("full", "profileOnly"), ("full", "noMemory"), ("noMemory", "profileOnly")]])
    ltests.to_csv(OUT / "lesson_tests.csv", index=False)
    friedman = []
    for m in ["expect_met", "personal", "criteria", "relevance"]:
        wide = ok.groupby(["case", "condition"])[m].mean().unstack()[["full", "noMemory", "profileOnly"]].dropna()
        test = stats.friedmanchisquare(wide["full"], wide["noMemory"], wide["profileOnly"])
        friedman.append({"metric": m, "cases": len(wide), "chi2": test.statistic, "p": test.pvalue})
    pd.DataFrame(friedman).to_csv(OUT / "lesson_friedman.csv", index=False)
    report += ["### Friedman test over the three conditions (per-case means)", "", markdown_table(pd.DataFrame(friedman), 3), ""]
    report += ["### Pairwise Wilcoxon signed-rank (per-case means, uncorrected)", "", markdown_table(ltests, 3), ""]
    report += ["### Lessons generated (titles and targets)", "", markdown_table(ok[["case", "condition", "run", "title", "targets"]]), ""]

    # ---- judge consistency
    agreement = judge_agreement()
    agreement.to_csv(OUT / "judge_agreement.csv", index=False)
    report += ["## Judge consistency (two independent passes of the same judge)", "", markdown_table(agreement, 2), ""]

    (OUT / "technical_tables.md").write_text("\n".join(report) + "\n")

    # ---- figures: drawn at their printed width (17 cm), so 12 pt here is 12 pt on the page
    plt.rcParams.update({"font.size": 12, "axes.titlesize": 12, "figure.dpi": 200})
    figure(t[~t.failed], OUT / "fig_translate.png", {"harness": ("Harness", "#2f6f5e"), "carefulPrompt": ("Careful prompt", "#7fae9f"), "baseline": ("Plain prompt", "#c0843a")},
           [("coverage", "Coverage", 1), ("price_recall", "Price recall", 1), ("criteria", "Criteria", 1), ("usefulness", "Usefulness", 5)])
    figure(ok, OUT / "fig_lessons.png", {"full": ("Full context", "#2f6f5e"), "noMemory": ("No memory", "#7fae9f"), "profileOnly": ("Profile only", "#c0843a")},
           [("expect_met", "Expected needs", 1), ("personal", "Personal phrases", 1), ("relevance", "Relevance", 5)])

    print((OUT / "technical_tables.md").read_text())


if __name__ == "__main__":
    main()
