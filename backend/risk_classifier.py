RISK_KEYWORDS = [
    "kill myself", "end my life", "suicide", "want to die",
    "going to hurt me", "he has a knife", "he has a gun",
    "trapped", "can't escape", "locked in", "he's here now",
    "she's here now", "right now", "happening right now",
    "help me now", "emergency", "in danger", "not safe right now",
]

def check_risk(text):
    lowered = text.lower()
    matched = [kw for kw in RISK_KEYWORDS if kw in lowered]
    return len(matched) > 0, matched
