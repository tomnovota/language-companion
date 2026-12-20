"""User study analysis: Language Companion (LC) vs ChatGPT, within-subjects.

Reads   data/participants.csv, data/tasks.csv, data/questionnaire.csv, data/quiz.csv
Writes  out/per_participant.csv, out/tests.csv, out/tlx_subscales.csv, out/order_effects.csv, out/summary.md, out/fig_*.png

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


REPORT_FIGURE = [("correctness", "Correct (0–5)"), ("time_s", "Time (s)"), ("sus", "SUS (0–100)"), ("tlx", "Workload (0–100)"), ("c_trust", "Trust (1–7)"), ("c_ready", "Ready (1–7)")]


def figures(df: pd.DataFrame, out: Path):
    """The measures shown in the report. Drawn at its printed width (17 cm), so 12 pt here is 12 pt on the page."""
    plt.rcParams.update({"font.size": 12, "axes.titlesize": 12})
    colors = {"LC": ("Language Companion", "#2f6f5e"), "ChatGPT": ("ChatGPT", "#c0843a")}
    fig, axes = plt.subplots(2, 3, figsize=(6.7, 3.6))
    for ax, (measure, label) in zip(axes.flat, REPORT_FIGURE):
        wide = df.pivot(index="pid", columns="tool", values=measure)[TOOLS]
        for i, tool in enumerate(TOOLS):
            name, color = colors[tool]
            ax.bar(i, wide[tool].mean(), color=color, alpha=0.45, width=0.7, label=name)
            ax.scatter([i] * len(wide), wide[tool], color=color, s=18, zorder=3)
        for _, r in wide.iterrows():
            ax.plot([0, 1], r.values, color="#999", lw=0.8)
        ax.set_xticks([])
        ax.set_title(label)
        ax.spines[["top", "right"]].set_visible(False)
    for ax in (axes[1][1], axes[1][2]):
        ax.set_ylim(1, 7.3)
        ax.set_yticks([1, 4, 7])
    handles, labels = axes[0][0].get_legend_handles_labels()
    fig.legend(handles, labels, loc="lower center", ncol=2, frameon=False)
    fig.tight_layout(rect=(0, 0.08, 1, 1))
    fig.savefig(out / "fig_user_study.png", dpi=200)
    plt.close(fig)


TLX_SCALES = ["mental", "physical", "temporal", "performance", "effort", "frustration"]


def tlx_subscales(data: Path) -> tuple[pd.DataFrame, pd.DataFrame]:
    """The six NASA-TLX ratings per participant and tool, and a Wilcoxon test for each scale (lower is better)."""
    items = pd.read_csv(data / "questionnaire.csv")
    items = items[items.item.isin([f"tlx_{x}" for x in TLX_SCALES])]
    ratings = items.assign(scale=items.item.str.removeprefix("tlx_"), value=items.value.astype(float))
    rows = []
    for scale in TLX_SCALES:
        wide = ratings[ratings.scale == scale].pivot(index="pid", columns="tool", values="value")
        lc, gpt = wide["LC"].to_numpy(), wide["ChatGPT"].to_numpy()
        w = stats.wilcoxon(lc, gpt)
        rows.append({
            "scale": scale, "n": len(wide), "LC_median": np.median(lc), "LC_mean": lc.mean(), "ChatGPT_median": np.median(gpt), "ChatGPT_mean": gpt.mean(),
            "LC_lower_n": int((lc < gpt).sum()), "ties": int((lc == gpt).sum()), "rank_biserial": rank_biserial(lc, gpt), "W": w.statistic, "p_wilcoxon": w.pvalue,
        })
    return ratings, pd.DataFrame(rows)


def tlx_figure(ratings: pd.DataFrame, result: pd.DataFrame, out: Path):
    """Boxplots of the six NASA-TLX scales. Whiskers reach 1.5 IQR, crosses are outliers, * marks p < 0.05."""
    plt.rcParams.update({"font.size": 12})
    colors = {"LC": ("Language Companion", "#2f6f5e"), "ChatGPT": ("ChatGPT", "#c0843a")}
    fig, ax = plt.subplots(figsize=(6.7, 3.5))
    handles = []
    for tool, shift in [("LC", -0.18), ("ChatGPT", 0.18)]:
        name, color = colors[tool]
        values = [ratings[(ratings.scale == s) & (ratings.tool == tool)].value.to_numpy() for s in TLX_SCALES]
        box = ax.boxplot(values, positions=[i + shift for i in range(len(TLX_SCALES))], widths=0.28, patch_artist=True,
                         boxprops={"facecolor": color, "edgecolor": "black", "alpha": 0.75}, medianprops={"color": "black", "linewidth": 1.6},
                         whiskerprops={"linestyle": "--"}, flierprops={"marker": "+", "markeredgecolor": "red", "markersize": 8})
        handles.append((box["boxes"][0], name))
    for i, p in enumerate(result.p_wilcoxon):
        if p < 0.05:
            ax.text(i, 103, "*", ha="center", va="center", fontsize=16)
    ax.set_xticks(range(len(TLX_SCALES)), ["Mental", "Physical", "Temporal", "Perform.", "Effort", "Frustration"])
    ax.set_ylim(-3, 110)
    ax.set_yticks(range(0, 101, 20))
    ax.set_ylabel("NASA-TLX score")
    ax.grid(axis="y", color="#ddd", lw=0.6)
    ax.set_axisbelow(True)
    ax.spines[["top", "right"]].set_visible(False)
    fig.legend(*zip(*handles), loc="lower center", ncol=2, frameon=False)
    fig.tight_layout(rect=(0, 0.08, 1, 1))
    fig.savefig(out / "fig_tlx.png", dpi=200)
    plt.close(fig)


def main(data: Path = DATA, out: Path = OUT):
    out.mkdir(exist_ok=True)
    df = per_participant(data)
    df.to_csv(out / "per_participant.csv", index=False)
    result = tests(df)
    result.to_csv(out / "tests.csv", index=False)
    order = order_effects(df)
    # Sensitivity check: the performance item of the NASA-TLX runs the other way (0 = perfect) and is easy to misread.
    items = pd.read_csv(data / "questionnaire.csv")
    items = items[items.item.isin([f"tlx_{x}" for x in ["mental", "physical", "temporal", "effort", "frustration"]])]
    five = items.assign(value=items.value.astype(float)).groupby(["pid", "tool"]).value.mean().unstack()
    five_p = stats.wilcoxon(five["LC"], five["ChatGPT"]).pvalue
    # The menu task has two points (constraint, price); the second is the total price.
    menu = df.pivot(index="pid", columns="tool", values="menu_score")
    order.to_csv(out / "order_effects.csv", index=False)
    answers = pd.read_csv(data / "questionnaire.csv")
    pref = answers[(answers.tool == "final") & (answers.item == "pref")].value.value_counts()
    decided = int(pref.get("LC", 0) + pref.get("ChatGPT", 0))
    binom = stats.binomtest(int(pref.get("LC", 0)), decided, 0.5) if decided else None
    figures(df, out)
    ratings, scales = tlx_subscales(data)
    scales.to_csv(out / "tlx_subscales.csv", index=False)
    tlx_figure(ratings, scales, out)
    lines = [
        "# User study: generated summary", "", f"Participants: {df.pid.nunique()}", "",
        "## Paired comparison (Wilcoxon signed-rank, two-sided; effect size = matched-pairs rank-biserial, + favours LC on 'higher' measures)", "",
        result.round(3).to_string(index=False), "",
        "## NASA-TLX without the performance item", "", f"LC {five['LC'].mean():.1f}, ChatGPT {five['ChatGPT'].mean():.1f}; LC lower for {int((five['LC'] < five['ChatGPT']).sum())}; p = {five_p:.3f}", "",
        "## NASA-TLX per scale (Wilcoxon signed-rank, two-sided, uncorrected; lower is better)", "", scales.round(3).to_string(index=False), "",
        "## Menu task: participants with both points", "", (menu == 2).sum().to_string(), "",
        "## Preference", "", pref.to_string(), "",
        f"Exact binomial test (LC vs ChatGPT among those with a preference): p = {binom.pvalue:.3f}" if binom else "No preferences recorded.", "",
        "## Session order and task set", "", order.round(2).to_string(index=False), "",
    ]
    (out / "summary.md").write_text("\n".join(lines))
    print("\n".join(lines))


if __name__ == "__main__":
    main()
