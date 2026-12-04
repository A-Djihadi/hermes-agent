"""Live-cost helpers for Kanban runs.

Links a run to its worker session at admission and reads that session's live usage
from the owning profile's ``state.db`` while the run is still running. This is the
live twin of the run-close ``metadata.cost_usd``: both read the worker's ``sessions``
row, so a cost watch can cut at the true ceiling instead of summing every session the
profile opened since run start and dividing by a calibration factor.
"""

from __future__ import annotations

import contextlib
import json
import sqlite3
from typing import Optional

from hermes_cli import profiles

_LIVE_USAGE_FIELDS = (
    "estimated_cost_usd", "actual_cost_usd", "input_tokens", "output_tokens",
    "cache_read_tokens", "cache_write_tokens", "reasoning_tokens",
)


def stamp_run_worker_session(conn: sqlite3.Connection, run_id: Optional[int], session_id: str) -> None:
    """Record the worker's session id in a run's ``metadata`` at admission, so a live
    cost lookup can read the linked session while the run is still running. Merges with
    any metadata already present; no-op when ``session_id`` or ``run_id`` is empty."""
    if not session_id or run_id is None:
        return
    row = conn.execute("SELECT metadata FROM task_runs WHERE id = ?", (run_id,)).fetchone()
    raw = row["metadata"] if row else None
    meta = None
    if raw:
        try:
            meta = json.loads(raw)
        except ValueError:
            meta = None
    if not isinstance(meta, dict):
        meta = {}
    if meta.get("worker_session_id") == session_id:
        return
    meta["worker_session_id"] = session_id
    conn.execute(
        "UPDATE task_runs SET metadata = ? WHERE id = ?",
        (json.dumps(meta, ensure_ascii=False), run_id),
    )


def linked_session_usage(profile: Optional[str], session_id: Optional[str]) -> Optional[dict]:
    """Live cost + token counters for a worker session, read from that profile's
    ``state.db`` (``sessions`` row). ``None`` when there is no profile, no session, or
    the store cannot be read — read-only and total, never raises, so a run without a
    linked session surfaces an empty field instead of an exception.

    A cost watch should read ``runs[-1].live_usage.estimated_cost_usd`` from
    ``hermes kanban show <id> --json`` (exposed by ``run_live_usage``), keyed by the
    run's ``metadata.worker_session_id`` stamped at admission — instead of summing the
    profile's sessions since run start and dividing by a calibration factor
    (``studio_budget_watch.py``'s ``calibration``). The watch can then cut at the true
    ceiling, with no factor to tune."""
    if not session_id or not profile:
        return None
    try:
        db_path = profiles.get_profile_dir(profile) / "state.db"
    except ValueError:
        return None
    if not db_path.is_file():
        return None
    try:
        with contextlib.closing(sqlite3.connect(db_path.as_uri() + "?mode=ro", uri=True)) as conn:
            row = conn.execute(
                "SELECT estimated_cost_usd, actual_cost_usd, input_tokens, output_tokens, "
                "cache_read_tokens, cache_write_tokens, reasoning_tokens "
                "FROM sessions WHERE id = ?",
                (session_id,),
            ).fetchone()
    except sqlite3.Error:
        return None
    if row is None:
        return None
    return dict(zip(_LIVE_USAGE_FIELDS, row))


def run_live_usage(run) -> Optional[dict]:
    """Live cost for a run whose worker session is linked in ``run.metadata``, else None."""
    return linked_session_usage(run.profile, (run.metadata or {}).get("worker_session_id"))
