from misuse_guard import (
    SESSION_WARNINGS,
    SESSION_GOOD_STREAK,
    handle_intent,
    is_session_paused,
    get_recovery_progress,
)


def setup_function():
    SESSION_WARNINGS.clear()
    SESSION_GOOD_STREAK.clear()


def test_third_misuse_attempt_pauses_session():
    session_id = "test-pause"

    assert handle_intent(session_id, "misuse")[0] == "warn"
    assert handle_intent(session_id, "misuse")[0] == "warn"

    action, message = handle_intent(session_id, "misuse")

    assert action == "pause"
    assert "five consecutive genuine text" in message
    assert is_session_paused(session_id)
    assert get_recovery_progress(session_id) == 0


def test_five_consecutive_genuine_messages_recover_session():
    session_id = "test-recovery"

    for _ in range(3):
        handle_intent(session_id, "misuse")

    for expected in range(1, 5):
        action, message = handle_intent(session_id, "genuine")
        assert action == "recovering"
        assert f"{expected} of 5" in message
        assert is_session_paused(session_id)
        assert get_recovery_progress(session_id) == expected

    action, message = handle_intent(session_id, "genuine")

    assert action == "allow"
    assert message is None
    assert not is_session_paused(session_id)
    assert get_recovery_progress(session_id) == 0


def test_non_genuine_message_resets_recovery_progress():
    session_id = "test-reset"

    for _ in range(3):
        handle_intent(session_id, "misuse")

    for _ in range(3):
        handle_intent(session_id, "genuine")

    action, _ = handle_intent(session_id, "offtopic")

    assert action == "pause"
    assert is_session_paused(session_id)
    assert get_recovery_progress(session_id) == 0


def test_paused_session_does_not_accumulate_more_warnings():
    session_id = "test-no-extra-warnings"

    for _ in range(3):
        handle_intent(session_id, "misuse")

    for _ in range(4):
        handle_intent(session_id, "misuse")

    assert SESSION_WARNINGS[session_id] == 3
    assert is_session_paused(session_id)
    assert get_recovery_progress(session_id) == 0


def test_sessions_have_independent_pause_states():
    for _ in range(3):
        handle_intent("session-a", "misuse")

    assert is_session_paused("session-a")
    assert not is_session_paused("session-b")


def test_existing_warning_decay_still_works_before_pause():
    session_id = "test-warning-decay"

    handle_intent(session_id, "misuse")
    assert SESSION_WARNINGS[session_id] == 1

    for _ in range(5):
        handle_intent(session_id, "genuine")

    assert SESSION_WARNINGS[session_id] == 0
    assert not is_session_paused(session_id)
