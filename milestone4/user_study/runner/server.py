"""Study runner: a small local web app that guides one user-study session on a laptop.

Run:   python3 milestone4/user_study/runner/server.py      (then open http://localhost:8765)

Standard library only. Every change in the browser is saved at once to
runner/sessions/<pid>.json (the raw record of one session). After each save, the CSV files in
user_study/data/ are rebuilt from all session files, in the format analysis.py reads.
Pilot sessions are never sent here: they live only in the browser tab.
"""

from __future__ import annotations

import argparse
import csv
import json
import mimetypes
import os
import re
import threading
from datetime import datetime
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlparse

RUNNER = Path(__file__).resolve().parent
STUDY = RUNNER.parent
STATIC = RUNNER / "static"
MATERIALS = STUDY / "materials"
SESSIONS = RUNNER / "sessions"
DATA = STUDY / "data"

PID = re.compile(r"^P[1-9][0-9]?$")
LOCK = threading.Lock()

# The two blocks of a session for each counterbalancing combination (protocol.md, section 2).
COMBOS = {
    1: [("LC", "A"), ("ChatGPT", "B")],
    2: [("ChatGPT", "A"), ("LC", "B")],
    3: [("LC", "B"), ("ChatGPT", "A")],
    4: [("ChatGPT", "B"), ("LC", "A")],
}

PARTICIPANT_COLUMNS = ["pid", "combo", "first_tool", "lc_set", "bg_age", "bg_months", "bg_chinese",
                       "bg_chatgpt", "bg_translate", "chatgpt_model", "language"]
TASK_COLUMNS = ["pid", "session", "tool", "set", "task", "seconds", "messages", "timed_out", "score",
                "facilitator_help", "notes"]
ANSWER_COLUMNS = ["pid", "set", "task", "field", "value"]
QUESTIONNAIRE_COLUMNS = ["pid", "tool", "item", "value"]
TASKS = ["menu", "doc", "practice"]
QUIZ_COLUMNS = ["pid", "set", "item", "correct"]
INTERVIEW_COLUMNS = ["pid", "question", "notes"]

# Per-tool questionnaire items (questionnaire.md) and the recognition quiz key (quiz.md).
QUESTIONNAIRE_ITEMS = ([f"sus{k}" for k in range(1, 11)]
                       + [f"tlx_{s}" for s in ("mental", "physical", "temporal", "performance", "effort", "frustration")]
                       + ["c_prompt", "c_check", "c_trust", "c_control", "c_fit", "c_ready"])
QUIZ_KEY = {1: "b", 2: "a", 3: "c", 4: "b", 5: "a", 6: "b", 7: "b", 8: "c"}  # items 1-4: set A, 5-8: set B
INTERVIEW_QUESTIONS = ["q1", "q2", "q3", "q4", "q5", "other"]


def pid_number(pid: str) -> int:
    digits = re.sub(r"\D", "", pid)
    return int(digits) if digits else 0


def load_sessions() -> list[dict]:
    sessions = []
    for path in SESSIONS.glob("*.json"):
        try:
            sessions.append(json.loads(path.read_text(encoding="utf-8")))
        except (OSError, json.JSONDecodeError):
            continue
    return sorted(sessions, key=lambda s: pid_number(s.get("pid", "")))


def write_csv(path: Path, columns: list[str], rows: list[dict]) -> None:
    tmp = path.with_suffix(".tmp")
    with tmp.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=columns, extrasaction="ignore", lineterminator="\n")
        writer.writeheader()
        for row in rows:
            writer.writerow({key: ("" if row.get(key) is None else row.get(key)) for key in columns})
    os.replace(tmp, path)


def export_csvs() -> None:
    """Rebuild data/*.csv from all session files."""
    participants, tasks, answers, questionnaire, quiz, interview = [], [], [], [], [], []
    for s in load_sessions():
        blocks = COMBOS.get(int(s.get("combo") or 0))
        if not blocks:
            continue
        background = s.get("background", {})
        lc_set = next(study_set for tool, study_set in blocks if tool == "LC")
        participants.append({
            "pid": s["pid"],
            "combo": s["combo"],
            "first_tool": blocks[0][0],
            "lc_set": lc_set,
            **{key: background.get(key) for key in ["bg_age", "bg_months", "bg_chinese", "bg_chatgpt", "bg_translate"]},
            "chatgpt_model": s.get("chatgpt_model", ""),
            "language": s.get("lang", "en"),
        })
        for block, (tool, study_set) in enumerate(blocks, start=1):
            for task in TASKS:
                key = f"{study_set}_{task}"
                record = s.get("tasks", {}).get(key, {})
                if not record.get("endedAt"):
                    continue  # not finished (yet)
                tasks.append({
                    "pid": s["pid"], "session": block, "tool": tool, "set": study_set, "task": task,
                    "seconds": record.get("seconds"),
                    "messages": s.get("messages", {}).get(key),
                    "timed_out": 1 if record.get("timed_out") else 0,
                    "score": None if task == "practice" else s.get("scores", {}).get(key),
                    "facilitator_help": 1 if record.get("help") else 0,
                    "notes": s.get("notes", {}).get(key, ""),
                })
                for field, value in (record.get("answers") or {}).items():
                    answers.append({"pid": s["pid"], "set": study_set, "task": task, "field": field, "value": value})
        for tool, _ in blocks:
            values = s.get("q", {}).get(tool, {})
            for item in QUESTIONNAIRE_ITEMS:
                if values.get(item) not in (None, ""):
                    questionnaire.append({"pid": s["pid"], "tool": tool, "item": item, "value": values[item]})
        final = s.get("final", {})
        for item in ("pref", "pref_why"):
            if final.get(item) not in (None, ""):
                questionnaire.append({"pid": s["pid"], "tool": "final", "item": item, "value": final[item]})
        choices = s.get("quiz", {}).get("answers", {})
        for item, key in QUIZ_KEY.items():
            choice = choices.get(str(item))
            if choice:
                quiz.append({"pid": s["pid"], "set": "A" if item <= 4 else "B", "item": item, "correct": 1 if choice == key else 0})
        notes = s.get("interview", {})
        for question in INTERVIEW_QUESTIONS:
            if (notes.get(question) or "").strip():
                interview.append({"pid": s["pid"], "question": question, "notes": notes[question].strip()})
    DATA.mkdir(parents=True, exist_ok=True)
    write_csv(DATA / "participants.csv", PARTICIPANT_COLUMNS, participants)
    write_csv(DATA / "tasks.csv", TASK_COLUMNS, tasks)
    write_csv(DATA / "answers.csv", ANSWER_COLUMNS, answers)
    write_csv(DATA / "questionnaire.csv", QUESTIONNAIRE_COLUMNS, questionnaire)
    write_csv(DATA / "quiz.csv", QUIZ_COLUMNS, quiz)
    write_csv(DATA / "interview.csv", INTERVIEW_COLUMNS, interview)


class Handler(SimpleHTTPRequestHandler):
    server_version = "StudyRunner/1.0"

    def log_request(self, code="-", size="-") -> None:  # quieter console: only errors
        if str(getattr(code, "value", code)).startswith(("4", "5")):
            super().log_request(code, size)

    # ---- helpers -------------------------------------------------------------------------
    def send_json(self, payload, status: HTTPStatus = HTTPStatus.OK) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def send_file(self, base: Path, relative: str) -> None:
        target = (base / relative).resolve()
        if base.resolve() not in target.parents or not target.is_file():
            self.send_error(HTTPStatus.NOT_FOUND)
            return
        body = target.read_bytes()
        content_type = mimetypes.guess_type(target.name)[0] or "application/octet-stream"
        if content_type.startswith("text/") or content_type in ("application/javascript",):
            content_type += "; charset=utf-8"
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def session_pid(self, path: str) -> str | None:
        pid = unquote(path.removeprefix("/api/session/")).upper()
        return pid if PID.match(pid) else None

    # ---- routes --------------------------------------------------------------------------
    def do_GET(self) -> None:
        path = urlparse(self.path).path
        if path in ("/", "/index.html"):
            return self.send_file(STATIC, "index.html")
        if path.startswith("/static/"):
            return self.send_file(STATIC, path.removeprefix("/static/"))
        if path.startswith("/materials/"):
            return self.send_file(MATERIALS, unquote(path.removeprefix("/materials/")))
        if path == "/api/sessions":
            summary = [{key: s.get(key) for key in ("pid", "combo", "lang", "stepId", "finished", "updated")}
                       for s in load_sessions()]
            return self.send_json(summary)
        if path.startswith("/api/session/"):
            pid = self.session_pid(path)
            file = SESSIONS / f"{pid}.json" if pid else None
            if not file or not file.is_file():
                return self.send_json({"error": "not found"}, HTTPStatus.NOT_FOUND)
            return self.send_json(json.loads(file.read_text(encoding="utf-8")))
        self.send_error(HTTPStatus.NOT_FOUND)

    def do_PUT(self) -> None:
        path = urlparse(self.path).path
        pid = self.session_pid(path) if path.startswith("/api/session/") else None
        if not pid:
            return self.send_json({"error": "bad participant ID"}, HTTPStatus.BAD_REQUEST)
        try:
            length = int(self.headers.get("Content-Length", "0"))
            session = json.loads(self.rfile.read(length).decode("utf-8"))
        except (ValueError, json.JSONDecodeError):
            return self.send_json({"error": "bad JSON"}, HTTPStatus.BAD_REQUEST)
        if session.get("pid") != pid:
            return self.send_json({"error": "ID mismatch"}, HTTPStatus.BAD_REQUEST)
        session["updated"] = datetime.now().isoformat(timespec="seconds")
        with LOCK:
            SESSIONS.mkdir(parents=True, exist_ok=True)
            file = SESSIONS / f"{pid}.json"
            tmp = file.with_suffix(".tmp")
            tmp.write_text(json.dumps(session, ensure_ascii=False, indent=2), encoding="utf-8")
            os.replace(tmp, file)
            export_csvs()
        self.send_json({"ok": True, "updated": session["updated"]})

    # The browser flushes the last change with sendBeacon (POST) when the tab closes.
    do_POST = do_PUT


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--port", type=int, default=8765)
    args = parser.parse_args()
    SESSIONS.mkdir(parents=True, exist_ok=True)
    server = ThreadingHTTPServer(("127.0.0.1", args.port), Handler)
    print(f"Study runner: http://localhost:{args.port}   (Ctrl+C to stop)")
    print(f"Sessions: {SESSIONS}\nCSV data: {DATA}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopped.")


if __name__ == "__main__":
    main()
