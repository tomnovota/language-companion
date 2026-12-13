"""User study analysis: Language Companion (LC) vs ChatGPT, within-subjects.

Reads   data/participants.csv, data/tasks.csv, data/questionnaire.csv, data/quiz.csv
Writes  out/per_participant.csv, out/tests.csv, out/order_effects.csv, out/summary.md, out/fig_*.png

Run (from milestone4/):  evaluation/analysis/.venv/bin/python user_study/analysis.py
"""

from __future__ import annotations

from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from scipy import stats

HERE = Path(__file__).resolve().parent
DATA = HERE / "data"
OUT = HERE / "out"
TOOLS = ["LC", "ChatGPT"]


def sus_score(items: pd.Series) -> float:
    """System Usability Scale, 0–100."""
    total = 0.0
    for k in range(1, 11):
        x = float(items[f"sus{k}"])
        total += (x - 1) if k % 2 == 1 else (5 - x)
    return total * 2.5


def per_participant(data: Path = DATA) -> pd.DataFrame:
    participants = pd.read_csv(data / "participants.csv")
    tasks = pd.read_csv(data / "tasks.csv")
    answers = pd.read_csv(data / "questionnaire.csv")
    quiz = pd.read_csv(data / "quiz.csv")

    rows = []
    for _, p in participants.iterrows():
        for tool in TOOLS:
            t = tasks[(tasks.pid == p.pid) & (tasks.tool == tool)]
            main = t[t.task.isin(["menu", "doc"])]
            q = answers[(answers.pid == p.pid) & (answers.tool == tool)].set_index("item")["value"]
            tool_set = p.lc_set if tool == "LC" else ("B" if p.lc_set == "A" else "A")
            row = {
                "pid": p.pid,
                "tool": tool,
                "set": tool_set,
                "session": int(t.session.iloc[0]) if len(t) else np.nan,
                "correctness": main.score.sum(),
                "menu_score": main[main.task == "menu"].score.sum(),
                "doc_score": main[main.task == "doc"].score.sum(),
                "time_s": main.seconds.sum(),
                "messages": main.messages.sum(),
                "timeouts": main.timed_out.sum(),
                "quiz": quiz[(quiz.pid == p.pid) & (quiz.set == tool_set)].correct.sum(),
            }
            if all(f"sus{k}" in q.index for k in range(1, 11)):
                row["sus"] = sus_score(q)
            tlx = [f"tlx_{s}" for s in ["mental", "physical", "temporal", "performance", "effort", "frustration"]]
            if all(item in q.index for item in tlx):
                row["tlx"] = float(np.mean([float(q[item]) for item in tlx]))
            for item in ["c_prompt", "c_check", "c_trust", "c_control", "c_fit", "c_ready"]:
                if item in q.index:
                    row[item] = float(q[item])
            rows.append(row)
    return pd.DataFrame(rows)


def rank_biserial(a: np.ndarray, b: np.ndarray) -> float:
    """Matched-pairs rank-biserial correlation: (sum of positive ranks − sum of negative ranks) / total."""
    diff = a - b
    diff = diff[diff != 0]
    if len(diff) == 0:
        return 0.0
    ranks = stats.rankdata(np.abs(diff))
    return float((ranks[diff > 0].sum() - ranks[diff < 0].sum()) / ranks.sum())


MEASURES = [
    ("correctness", "Correctness (0–5)", "higher"),
    ("time_s", "Task time, menu + document (s)", "lower"),
    ("messages", "Requests to the AI", "lower"),
    ("sus", "SUS (0–100)", "higher"),
    ("tlx", "NASA-TLX raw (0–100)", "lower"),
    ("c_prompt", "No need to think how to ask (1–7)", "higher"),
    ("c_check", "Could check the translation (1–7)", "higher"),
    ("c_trust", "Trusted the information (1–7)", "higher"),
    ("c_control", "In control (1–7)", "higher"),
    ("c_fit", "Fitted my situation (1–7)", "higher"),
    ("c_ready", "Ready for next time (1–7)", "higher"),
    ("quiz", "Recognition quiz (0–4)", "higher"),
]


def tests(df: pd.DataFrame) -> pd.DataFrame:
    rows = []
    for measure, label, better in MEASURES:
        if measure not in df:
            continue
        wide = df.pivot(index="pid", columns="tool", values=measure).dropna()
        if len(wide) < 2:
            continue
        lc, gpt = wide["LC"].to_numpy(float), wide["ChatGPT"].to_numpy(float)
        row = {
            "measure": label, "n": len(wide), "better": better,
            "LC_median": np.median(lc), "LC_IQR": stats.iqr(lc), "LC_mean": lc.mean(), "LC_sd": lc.std(ddof=1),
            "ChatGPT_median": np.median(gpt), "ChatGPT_IQR": stats.iqr(gpt), "ChatGPT_mean": gpt.mean(), "ChatGPT_sd": gpt.std(ddof=1),
            "LC_better_n": int(((lc > gpt) if better == "higher" else (lc < gpt)).sum()),
            "ties": int((lc == gpt).sum()),
            "rank_biserial": rank_biserial(lc, gpt),
        }
        if (lc != gpt).any():
            # Exact p when there are no ties or zero differences; scipy falls back to the normal approximation otherwise.
            w = stats.wilcoxon(lc, gpt, zero_method="wilcox", alternative="two-sided", method="auto")
            row["W"], row["p_wilcoxon"] = w.statistic, w.pvalue
        if measure == "time_s":
            t = stats.ttest_rel(lc, gpt)
            row["t"], row["p_ttest"] = t.statistic, t.pvalue
        rows.append(row)
    return pd.DataFrame(rows)


def order_effects(df: pd.DataFrame) -> pd.DataFrame:
    """Medians by session (first/second) and by task set (A/B), to see learning and set effects."""
    parts = []
    for factor in ["session", "set"]:
        part = df.groupby(factor)[["correctness", "time_s", "messages"]].median().reset_index().rename(columns={factor: "level"})
        part.insert(0, "factor", factor)
        parts.append(part)
    return pd.concat(parts, ignore_index=True)


def figures(df: pd.DataFrame, out: Path):
    shown = [m for m in MEASURES if m[0] in df]
    cols = 4
    rows = int(np.ceil(len(shown) / cols))
    fig, axes = plt.subplots(rows, cols, figsize=(3 * cols, 2.8 * rows))
    for ax, (measure, label, _) in zip(axes.flat, shown):
        wide = df.pivot(index="pid", columns="tool", values=measure)[TOOLS]
        for _, r in wide.iterrows():
            ax.plot([0, 1], r.values, color="#999", lw=0.8, marker="o", ms=4)
        ax.boxplot([wide["LC"].dropna(), wide["ChatGPT"].dropna()], positions=[0, 1], widths=0.35, showfliers=False)
        ax.set_xticks([0, 1], ["Language\nCompanion", "ChatGPT"])
        ax.set_title(label, fontsize=9)
    for ax in list(axes.flat)[len(shown):]:
        ax.axis("off")
    fig.tight_layout()
    fig.savefig(out / "fig_user_study.png", dpi=150)
    plt.close(fig)


def main(data: Path = DATA, out: Path = OUT):
    out.mkdir(exist_ok=True)
    df = per_participant(data)
    df.to_csv(out / "per_participant.csv", index=False)
    result = tests(df)
    result.to_csv(out / "tests.csv", index=False)
    order = order_effects(df)
    order.to_csv(out / "order_effects.csv", index=False)
    answers = pd.read_csv(data / "questionnaire.csv")
    pref = answers[(answers.tool == "final") & (answers.item == "pref")].value.value_counts()
    decided = int(pref.get("LC", 0) + pref.get("ChatGPT", 0))
    binom = stats.binomtest(int(pref.get("LC", 0)), decided, 0.5) if decided else None
    figures(df, out)
    lines = [
        "# User study: generated summary", "", f"Participants: {df.pid.nunique()}", "",
        "## Paired comparison (Wilcoxon signed-rank, two-sided; effect size = matched-pairs rank-biserial, + favours LC on 'higher' measures)", "",
        result.round(3).to_string(index=False), "",
        "## Preference", "", pref.to_string(), "",
        f"Exact binomial test (LC vs ChatGPT among those with a preference): p = {binom.pvalue:.3f}" if binom else "No preferences recorded.", "",
        "## Session order and task set", "", order.round(2).to_string(index=False), "",
    ]
    (out / "summary.md").write_text("\n".join(lines))
    print("\n".join(lines))


if __name__ == "__main__":
    main()
