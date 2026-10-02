DRAFT_KEYWORDS = [
    "write complaint", "write a complaint", "draft complaint", "draft a complaint",
    "file complaint for me", "complaint likh", "complaint bana", "draft it",
    "write it for me", "help me to write", "help me write", "help write",
    "give me a complaint", "make a complaint", "prepare complaint",
    "fill that form", "fill the form", "fill this form", "fill form",
    "help me fill", "help fill", "how to fill", "how do i fill",
    "complete the form", "form kaise bharu", "form bhar",
    "write it as a complaint", "write this as a complaint",
    "draft it as a complaint", "as a complaint", "complaint banao",
    "write this as a formal complaint", "write a formal complaint", "draft a formal complaint",
]

def wants_draft(text):
    lowered = text.lower()
    return any(kw in lowered for kw in DRAFT_KEYWORDS)
