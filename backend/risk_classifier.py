import re

RISK_KEYWORDS = [
    # Self-harm / suicide
    "kill myself", "end my life", "suicide", "want to die",
    "hurt myself", "cutting myself", "overdose", "no reason to live",
    "can't go on", "cant go on",

    # Active physical danger
    "going to hurt me", "he has a knife", "he has a gun",
    "trapped", "can't escape", "cant escape", "locked in",
    "he's here now", "shes here now", "she's here now",
    "won't let me leave", "wont let me leave",

    # Recent/ongoing physical violence
    "hit me", "hitting me", "beat me", "beating me", "beat wife",
    "beat her", "beat him", "hurting me", "he hit", "she hit",
    "punched", "slapped", "strangled", "choked", "threw me",
    "attacked me", "assaulted",

    # Direct threats
    "threatened to kill", "threatening to kill", "threatens to kill",
    "threatening me", "said he'll kill", "said hell kill",
    "going to kill me",

    # Explicit urgency
    "help me now", "emergency", "in danger", "not safe right now",
    "need help urgently",

    # Hindi/Hinglish equivalents (romanized) -- expand this list as
    # real usage surfaces more phrasings
    "bachao", "mujhe bachao", "maar raha", "maar rahi",
    "jaan se maar", "madad karo", "bahut dar lag raha",
]

def normalize(text):
    text = text.lower()
    text = text.replace("'", "")  # so "can't" and "cant" both match
    return text

def check_risk(text):
    normalized = normalize(text)
    matched = [kw for kw in RISK_KEYWORDS if normalize(kw) in normalized]
    return len(matched) > 0, matched
