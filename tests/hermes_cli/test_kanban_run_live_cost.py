"""Live-cost contract: a Kanban run linked to its worker session exposes the session's
``estimated_cost_usd`` while the run is still running (and stays empty when unlinked).

These are the invariants behind the ticket's goal: ``studio_budget_watch.py`` reads the live
value and drops its calibration factor, cutting at the true ceiling instead of a guess."""

from __future__ import annotations

import sqlite3
from pathlib import Path

import pytest

from hermes_cli import kanban_db as kb
from hermes_cli import kanban_db_connect as kbc
from hermes_cli.kanban_db_live import linked_session_usage, run_live_usage, stamp_run_worker_session


@pytest.fixture
def kanban_home(tmp_path, monkeypatch):
    """Isolated HERMES_HOME with an empty kanban DB."""
    home = tmp_path / ".hermes"
    home.mkdir()
    monkeypatch.setenv("HERMES_HOME", str(home))
    monkeypatch.setattr(Path, "home", lambda: tmp_path)
    kb.init_db()
    return home


def _seed_profile_state_db(profile_dir: Path, session_id: str, cost: float) -> None:
    profile_dir.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(profile_dir / "state.db")
    conn.execute(
        "CREATE TABLE sessions (id TEXT PRIMARY KEY, estimated_cost_usd REAL, "
        "actual_cost_usd REAL, input_tokens INTEGER, output_tokens INTEGER, "
        "cache_read_tokens INTEGER, cache_write_tokens INTEGER, reasoning_tokens INTEGER)"
    )
    conn.execute(
        "INSERT INTO sessions (id, estimated_cost_usd, actual_cost_usd, input_tokens, "
        "output_tokens, cache_read_tokens, cache_write_tokens, reasoning_tokens) "
        "VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        (session_id, cost, cost, 100, 200, 300, 400, 500),
    )
    conn.commit()
    conn.close()


def test_linked_session_usage_reads_session_cost_and_tokens(monkeypatch, tmp_path):
    from hermes_cli import profiles

    profile_dir = tmp_path / "profile"
    _seed_profile_state_db(profile_dir, "s1", 0.42)
    monkeypatch.setattr(profiles, "get_profile_dir", lambda name: profile_dir)

    assert linked_session_usage("coder", "s1") == {
        "estimated_cost_usd": 0.42,
        "actual_cost_usd": 0.42,
        "input_tokens": 100,
        "output_tokens": 200,
        "cache_read_tokens": 300,
        "cache_write_tokens": 400,
        "reasoning_tokens": 500,
    }


def test_linked_session_usage_is_none_without_a_link(monkeypatch, tmp_path):
    from hermes_cli import profiles

    profile_dir = tmp_path / "profile"
    _seed_profile_state_db(profile_dir, "s1", 0.42)
    monkeypatch.setattr(profiles, "get_profile_dir", lambda name: profile_dir)

    assert linked_session_usage("coder", None) is None
    assert linked_session_usage(None, "s1") is None
    assert linked_session_usage("coder", "missing") is None


def test_run_live_usage_exposes_cost_during_a_running_run(kanban_home, monkeypatch, tmp_path):
    from hermes_cli import profiles

    profile_dir = tmp_path / "profile"
    _seed_profile_state_db(profile_dir, "s1", 0.42)
    monkeypatch.setattr(profiles, "get_profile_dir", lambda name: profile_dir)

    with kbc.connect() as conn:
        t = kb.create_task(conn, title="cost probe", assignee="coder")
        kb.claim_task(conn, t)
        run = kb.latest_run(conn, t)
        assert run is not None and run.status == "running"
        assert run.ended_at is None  # still open: the live read must work mid-run

        stamp_run_worker_session(conn, run.id, "s1")

        # Re-read from the board so the round-trip through task_runs.metadata is tested,
        # not the in-memory object we just wrote to.
        stamped = kb.latest_run(conn, t)
        assert stamped is not None
        assert stamped.metadata == {"worker_session_id": "s1"}
        usage = run_live_usage(stamped)
        assert usage is not None
        assert usage["estimated_cost_usd"] == 0.42


def test_run_live_usage_is_none_for_an_unlinked_run(kanban_home, monkeypatch, tmp_path):
    from hermes_cli import profiles

    profile_dir = tmp_path / "profile"
    _seed_profile_state_db(profile_dir, "s1", 0.42)
    monkeypatch.setattr(profiles, "get_profile_dir", lambda name: profile_dir)

    with kbc.connect() as conn:
        t = kb.create_task(conn, title="unlinked probe", assignee="coder")
        kb.claim_task(conn, t)
        run = kb.latest_run(conn, t)
        assert run is not None
        assert run_live_usage(run) is None
