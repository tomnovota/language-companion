# Study runner

A small local web app that guides one user-study session on a laptop: the facilitator checklist,
consent, background questions, the tasks with their materials and hidden timing, the
questionnaires, the quiz and the interview notes. The procedure is the one in `../protocol.md`.

## Run

```bash
python3 milestone4/user_study/runner/server.py     # Python 3.10+, standard library only
```

Then open <http://localhost:8765> on the same laptop. Stop the server with Ctrl+C.

## Data

- Every answer is saved at once to `runner/sessions/<ID>.json` (one file per participant). The top bar shows *Saved* or a red warning if the server cannot be reached. Closing the tab or a crash loses nothing; open the session again from the list, and it continues on the same screen.
- After each save the server rebuilds `../data/*.csv` from all session files, in the format `../analysis.py` reads. Do not edit those CSV files by hand; correct the session file instead.
- IDs `P1`, `P2` … are participants. The ID sets the counterbalancing combination (P1 → 1, P2 → 2, P3 → 3, P4 → 4, P5 → 1 …; it can be changed when the session is created).
- A **pilot** session (tick *Pilot* when creating it) is never saved: it lives only in the browser tab and always starts from the beginning. Use it to try the runner or to rehearse.
- There is no delete button. To remove a participant's data (for example when someone withdraws), delete `runner/sessions/<ID>.json` while the server is stopped; the CSV files are rebuilt at the next save, or at once with `python3 -c "import sys; sys.path.insert(0, 'milestone4/user_study/runner'); import server; server.export_csvs()"`.
- Sessions can run in English or Czech. The language is stored in `participants.csv` (`language`).
- Session files contain only the participant ID, never a name. Do not write names into the interview notes.
