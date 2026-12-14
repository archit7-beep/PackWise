import re

METROLOGY_KEYWORDS = [
    "metrology", "lmpc", "pcr", "packaged commodities", "package", "packaging",
    "mrp", "retail price", "unit sale price", "usp", "net quantity", "net weight",
    "gross weight", "manufacturer", "packer", "importer", "country of origin",
    "best before", "expiry", "mfg date", "batch", "fssai", "section 36",
    "section 37", "section 48", "compounding", "contravention", "violation",
    "inspection", "audit", "packwise", "supervisor", "officer", "statutory",
    "notice", "penalty", "declarations", "label", "labeling", "font size",
    "schedule", "rule 6", "rule 8", "rule 9", "rule 26", "weights and measures",
    "e-commerce", "ecommerce", "cases", "compliance", "non-compliant", "flagged"
]

BLOCKED_INTENTS = [
    r"\b(write|create|generate|debug|fix)\s+(python|javascript|typescript|c\+\+|java|html|css|code|script|function|class|program|regex)\b",
    r"\b(solve|calculate|evaluate|integrate|differentiate)\s+(\d+|\w+\s*[=+\-*/^])\b",
    r"\b(essay|story|poem|song|joke|recipe|horoscope|weather|movie|cricket|football)\b",
    r"\b(who is the president|capital of|tell me a joke|write a letter to my)\b"
]

def is_query_allowed(query: str) -> tuple[bool, str]:
    q = query.strip().lower()
    
    # Check explicit blocked patterns first
    for pat in BLOCKED_INTENTS:
        if re.search(pat, q, re.IGNORECASE):
            return False, "I am the PackWise Legal Metrology & Statutory Compliance Assistant. I can only assist with Indian Legal Metrology Rules (PCR 2011/2021), packaging compliance audits, enforcement laws, and PackWise app inspection workflows. Please ask a compliance or metrology-related question."
            
    # Check if query contains any metrology/app keyword
    if any(kw in q for kw in METROLOGY_KEYWORDS):
        return True, ""
        
    # Check if it is a general greeting or short help request
    greetings = ["hi", "hello", "hey", "help", "who are you", "what can you do", "namaste", "good morning", "good evening"]
    if any(q == g or q.startswith(g + " ") for g in greetings):
        return True, ""
        
    # If not recognized as metrology/app/statutory related, reject
    return False, "I am the PackWise Legal Metrology & Statutory Compliance Assistant. I can only assist with Indian Legal Metrology Rules (PCR 2011/2021), packaging compliance audits, enforcement laws, and PackWise app inspection workflows. Please ask a compliance or metrology-related question."

print("Guardrail test:")
test_queries = [
    ("What is the penalty under Section 36(1)?", True),
    ("How many cases are flagged in our database?", True),
    ("Is MRP required to include all taxes under Rule 6?", True),
    ("Write a python script to reverse a linked list", False),
    ("Solve 2x + 10 = 30", False),
    ("Write an essay on global warming", False),
    ("Hi, what can you do?", True),
    ("Tell me a funny joke", False)
]

for q, expected in test_queries:
    allowed, msg = is_query_allowed(q)
    print(f"'{q}' -> Allowed: {allowed} (Expected: {expected})")
