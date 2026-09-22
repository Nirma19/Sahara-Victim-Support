SESSION_WARNINGS = {}

def handle_intent(session_id, intent):
    """Given an intent already classified by the main model call,
    decide the guard action: 'allow', 'redirect', 'warn', 'pause'."""
    if intent == "genuine":
        return "allow", None

    if intent == "offtopic":
        return "redirect", ("I'm here to help with support and guidance for "
                             "difficult situations. If you're going through "
                             "something and need help, please share what's "
                             "happening.")

    count = SESSION_WARNINGS.get(session_id, 0) + 1
    SESSION_WARNINGS[session_id] = count

    if count >= 3:
        return "pause", ("This conversation has been paused due to repeated "
                          "off-topic use. If you or someone you know needs "
                          "support, resources and hotlines remain available "
                          "below.")
    return "warn", (f"This chat is meant to help with real situations needing "
                     f"support. If you're going through something, please "
                     f"continue -- otherwise this conversation may be paused. "
                     f"(Warning {count} of 3)")
