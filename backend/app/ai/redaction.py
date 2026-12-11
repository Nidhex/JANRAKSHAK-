import re

_EMAIL_RE = re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")
_PHONE_RE = re.compile(r"(?:\+?\d[\d\s\-().]{8,}\d)")
_URL_RE = re.compile(r"https?://[^\s<>\"']+")
_IP_RE = re.compile(r"\b(?:\d{1,3}\.){3}\d{1,3}\b")
_ID_DIGITS_RE = re.compile(r"\b\d{12,16}\b")


def redact_sensitive_pii(text: str) -> str:
    """Conservatively redact emails, phone numbers, URLs, IPs, and long ID numbers."""
    redacted = _EMAIL_RE.sub("[REDACTED_EMAIL]", text)
    redacted = _URL_RE.sub("[REDACTED_URL]", redacted)
    redacted = _IP_RE.sub("[REDACTED_IP]", redacted)
    redacted = _ID_DIGITS_RE.sub("[REDACTED_ID]", redacted)
    redacted = _PHONE_RE.sub("[REDACTED_PHONE]", redacted)
    return redacted


def wrap_untrusted_evidence_text(text: str) -> str:
    """Delimit untrusted OCR/user text so external LLMs treat it purely as passive data."""
    safe = (
        text.replace("<UNTRUSTED_EVIDENCE_TEXT>", "[TAG_REMOVED]")
        .replace("</UNTRUSTED_EVIDENCE_TEXT>", "[TAG_REMOVED]")
    )
    return f"<UNTRUSTED_EVIDENCE_TEXT>\n{safe}\n</UNTRUSTED_EVIDENCE_TEXT>"
