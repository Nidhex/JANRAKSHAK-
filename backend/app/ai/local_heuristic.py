import re
from .base import AIProvider
from .schemas import (
    CategoryName,
    EvidenceAnalysisOutput,
    IncidentSummaryInputItem,
    IncidentSummaryOutput,
    PriorityLevel,
    SuggestedCategoryOutput,
)

_CONTEXT_QUALIFIERS = (
    "in an article",
    "news report",
    "educational example",
    "awareness campaign",
    "research paper",
    "quoting what",
    "for example",
)

_CATEGORY_RULES: list[tuple[CategoryName, tuple[str, ...], str]] = [
    (
        "threat",
        (
            "kill you",
            "hurt you",
            "beat you",
            "find you",
            "come to your house",
            "ruin your life",
            "threat",
            "watch your back",
            "harm you",
            "attack you",
            "destroy you",
        ),
        "Contains phrasing that may indicate a direct or implied threat of harm.",
    ),
    (
        "private_image_sharing",
        (
            "leak your photo",
            "leak your photos",
            "share your nudes",
            "post your private",
            "intimate photo",
            "private video",
            "morphed photo",
            "edited photo",
            "send this to everyone",
        ),
        "References sharing or threatening to share private or manipulated images.",
    ),
    (
        "doxxing",
        (
            "home address",
            "phone number is",
            "post your address",
            "leak your address",
            "where you live",
            "dox",
            "aadhaar",
            "workplace address",
        ),
        "References exposing private personal or location details.",
    ),
    (
        "impersonation",
        (
            "fake account",
            "pretending to be",
            "impersonat",
            "using my photo",
            "using your name",
            "fake profile",
            "not actually me",
        ),
        "Mentions impersonation or unauthorized use of someone's name or likeness.",
    ),
    (
        "exclusion",
        (
            "kick you out",
            "nobody wants you",
            "leave the group",
            "exclude",
            "block her",
            "block him",
            "uninvite",
            "don't talk to",
        ),
        "Contains language suggesting targeted exclusion or group isolation.",
    ),
    (
        "insult",
        (
            "stupid",
            "worthless",
            "loser",
            "ugly",
            "idiot",
            "pathetic",
            "disgusting",
            "trash",
            "shut up",
        ),
        "Contains insulting or demeaning language.",
    ),
]

_HIGH_PRIORITY_INDICATORS: list[tuple[tuple[str, ...], str]] = [
    (
        ("kill you", "hurt you", "beat you", "attack you", "come to your house", "harm you"),
        "Possible threat of physical violence detected.",
    ),
    (
        ("kill yourself", "end your life", "suicide", "self-harm", "harm myself", "want to die"),
        "Self-harm or suicide-related phrasing detected.",
    ),
    (
        ("pay me", "send money", "blackmail", "extort", "unless you", "or i will leak"),
        "Possible extortion or coercion indicator detected.",
    ),
]


def _extract_matching_excerpt(text: str, phrase: str) -> str | None:
    idx = text.lower().find(phrase.lower())
    if idx == -1:
        return None
    start = max(0, idx - 30)
    end = min(len(text), idx + len(phrase) + 40)
    snippet = text[start:end].strip()
    return snippet[:180] if snippet else None


class LocalHeuristicProvider(AIProvider):
    """Offline rule- and context-based heuristic analyzer requiring no API key."""

    provider_name = "local_heuristic"
    model_identifier = "janrakshak-heuristic-v1"

    def analyze_evidence_text(self, text: str) -> EvidenceAnalysisOutput:
        cleaned = (text or "").strip()
        if not cleaned:
            return EvidenceAnalysisOutput(
                categories=[],
                threat_priority="low",
                priority_reasons=["No extracted text is available to analyze."],
                summary_explanation=(
                    "Possible content category – user review required. "
                    "No readable text was found to analyze."
                ),
            )

        lower = cleaned.lower()
        has_educational_context = any(q in lower for q in _CONTEXT_QUALIFIERS)

        suggestions: list[SuggestedCategoryOutput] = []
        for cat_name, phrases, base_expl in _CATEGORY_RULES:
            matched_excerpts: list[str] = []
            for phrase in phrases:
                if re.search(r"\b" + re.escape(phrase), lower):
                    excerpt = _extract_matching_excerpt(cleaned, phrase)
                    if excerpt and excerpt not in matched_excerpts:
                        matched_excerpts.append(excerpt)
                    if len(matched_excerpts) >= 2:
                        break
            if matched_excerpts:
                explanation = (
                    f"{base_expl} Note: text also includes contextual/quoting phrasing; please review carefully."
                    if has_educational_context
                    else base_expl
                )
                suggestions.append(
                    SuggestedCategoryOutput(
                        category=cat_name,
                        explanation=explanation,
                        excerpts=matched_excerpts,
                        confidence_score=None,
                    )
                )

        if not suggestions and (
            "harass" in lower or "bully" in lower or "spam" in lower or "repeatedly" in lower
        ):
            suggestions.append(
                SuggestedCategoryOutput(
                    category="other",
                    explanation="Mentions harassment or unwanted contact; please review and assign the best category.",
                    excerpts=[],
                    confidence_score=None,
                )
            )

        priority: PriorityLevel = "low"
        priority_reasons: list[str] = []

        for indicators, reason in _HIGH_PRIORITY_INDICATORS:
            if any(ind in lower for ind in indicators):
                priority = "high"
                priority_reasons.append(reason)

        if priority == "low":
            if any(s.category in {"threat", "doxxing", "private_image_sharing"} for s in suggestions):
                priority = "medium"
                priority_reasons.append(
                    "Contains potential threat, doxxing, or private-image references requiring review."
                )
            elif suggestions:
                priority = "medium" if len(suggestions) >= 2 else "low"
                priority_reasons.append(
                    "Multiple concerning content categories suggested."
                    if len(suggestions) >= 2
                    else "Limited or single-category indicator detected; low triage priority does not guarantee safety."
                )
            else:
                priority_reasons.append(
                    "No high-risk keyword indicators matched locally; low triage priority does not mean the situation is safe."
                )

        if has_educational_context and priority == "high":
            priority_reasons.append(
                "Contextual or quoting phrasing was also detected; please review whether this is a direct threat or quoted material."
            )

        summary_expl = (
            f"Possible content category – user review required. "
            f"Local analysis identified {len(suggestions)} suggested category/categories."
            if suggestions
            else "Possible content category – user review required. Local analysis did not match specific category rules."
        )

        return EvidenceAnalysisOutput(
            categories=suggestions,
            threat_priority=priority,
            priority_reasons=priority_reasons[:5],
            summary_explanation=summary_expl,
        )

    def summarize_incident(
        self,
        *,
        incident_title: str,
        incident_description: str | None,
        items: list[IncidentSummaryInputItem],
    ) -> IncidentSummaryOutput:
        platforms = sorted({i.platform for i in items if i.platform})
        dates = sorted({i.date_label for i in items if i.date_label})
        categories = sorted(
            {cat for i in items for cat in i.confirmed_categories if cat}
        )
        refs = [f"{i.filename} ({i.platform})" for i in items]

        uncertainties: list[str] = []
        if not dates:
            uncertainties.append("No capture dates were recorded for the selected evidence.")
        if not categories:
            uncertainties.append("No user-confirmed categories have been finalized yet.")
        if any(not i.text_excerpt.strip() for i in items):
            uncertainties.append("Some selected evidence items do not have extracted text yet.")

        overview_parts = [
            f"Draft summary for incident \"{incident_title}\" based on {len(items)} selected evidence item(s)."
        ]
        if incident_description:
            overview_parts.append(f"User-provided context: {incident_description.strip()}")
        if platforms:
            overview_parts.append(f"Platforms referenced: {', '.join(platforms)}.")
        if categories:
            overview_parts.append(
                f"Confirmed categories observed: {', '.join(categories)}."
            )
        overview_parts.append(
            "This draft is an organizational aid only and requires user review and approval."
        )

        return IncidentSummaryOutput(
            overview=" ".join(overview_parts)[:2500],
            dates_noted=dates,
            platforms=platforms,
            categories_observed=categories,
            evidence_references=refs[:50],
            uncertainties=uncertainties[:10],
        )
