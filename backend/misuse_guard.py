import threading

SESSION_WARNINGS = {}
SESSION_GOOD_STREAK = {}

GOOD_MESSAGES_TO_DECAY = 5
MAX_WARNINGS = 3

_LOCK = threading.RLock()

PAUSE_MESSAGE = (
    "This conversation is paused due to repeated off-topic use. "
    "You can recover access by sending five consecutive genuine text "
    "messages about a real situation where you need support. "
    "Image and audio messages are unavailable during recovery."
)


def is_session_paused(session_id):
    with _LOCK:
        return SESSION_WARNINGS.get(session_id, 0) >= MAX_WARNINGS


def get_recovery_progress(session_id):
    with _LOCK:
        if SESSION_WARNINGS.get(session_id, 0) < MAX_WARNINGS:
            return 0
        return SESSION_GOOD_STREAK.get(session_id, 0)


def handle_intent(session_id, intent):
    """Apply misuse warnings and enforce five-message paused recovery."""
    with _LOCK:
        warnings = SESSION_WARNINGS.get(session_id, 0)
        paused = warnings >= MAX_WARNINGS

        # A paused session can recover only through consecutive genuine
        # text messages. Every other intent resets recovery progress.
        if paused:
            if intent == "genuine":
                streak = SESSION_GOOD_STREAK.get(session_id, 0) + 1

                if streak >= GOOD_MESSAGES_TO_DECAY:
                    SESSION_WARNINGS[session_id] = 0
                    SESSION_GOOD_STREAK[session_id] = 0
                    return "allow", None

                SESSION_GOOD_STREAK[session_id] = streak
                return (
                    "recovering",
                    f"{PAUSE_MESSAGE} Recovery progress: {streak} of "
                    f"{GOOD_MESSAGES_TO_DECAY} consecutive genuine messages.",
                )

            SESSION_GOOD_STREAK[session_id] = 0
            return "pause", PAUSE_MESSAGE

        if intent == "genuine":
            streak = SESSION_GOOD_STREAK.get(session_id, 0) + 1
            SESSION_GOOD_STREAK[session_id] = streak

            if streak >= GOOD_MESSAGES_TO_DECAY:
                if warnings > 0:
                    SESSION_WARNINGS[session_id] = warnings - 1
                SESSION_GOOD_STREAK[session_id] = 0

            return "allow", None

        SESSION_GOOD_STREAK[session_id] = 0

        if intent == "offtopic":
            return (
                "redirect",
                "I'm here to help with support and guidance for "
                "difficult situations. If you're going through something "
                "and need help, please share what's happening.",
            )

        count = warnings + 1
        SESSION_WARNINGS[session_id] = count

        if count >= MAX_WARNINGS:
            return "pause", PAUSE_MESSAGE

        return (
            "warn",
            "This chat is meant to help with real situations needing "
            "support. If you're going through something, please continue "
            f"-- otherwise this conversation may be paused. "
            f"(Warning {count} of {MAX_WARNINGS})",
        )
