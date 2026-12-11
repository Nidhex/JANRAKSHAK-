from fastapi import APIRouter
from pydantic import BaseModel

router = APIRouter(prefix="/support", tags=["support"])


class SupportResourceItem(BaseModel):
    id: str
    kind: str  # "helpline" | "reporting_portal"
    name: str
    number_or_url: str
    availability: str
    purpose: str
    intended_audience: str
    official_source_url: str
    last_reviewed: str
    category: str


class SupportResourcesResponse(BaseModel):
    region: str
    disclaimer: str
    helplines: list[SupportResourceItem]
    reporting_portals: list[SupportResourceItem]


VERIFIED_HELPLINES: list[SupportResourceItem] = [
    SupportResourceItem(
        id="emergency-112",
        kind="helpline",
        name="National Emergency Response Support System (ERSS)",
        number_or_url="112",
        availability="24/7",
        purpose="National emergency helpline for immediate police, fire, or medical assistance when someone is in urgent danger or facing physical threats.",
        intended_audience="Anyone in India facing an immediate emergency or physical threat.",
        official_source_url="https://cybercrime.gov.in/Webform/crmcondi.aspx",
        last_reviewed="2026-12-11",
        category="emergency",
    ),
    SupportResourceItem(
        id="cyber-1930",
        kind="helpline",
        name="National Cyber Crime Helpline",
        number_or_url="1930",
        availability="24/7",
        purpose="Official national helpline for reporting cybercrime, online harassment, financial fraud, and impersonation in India.",
        intended_audience="Citizens and residents in India experiencing cybercrime or online financial fraud.",
        official_source_url="https://cybercrime.gov.in/Webform/crmcondi.aspx",
        last_reviewed="2026-12-11",
        category="cybercrime",
    ),
    SupportResourceItem(
        id="childline-1098",
        kind="helpline",
        name="Child Helpline (1098)",
        number_or_url="1098",
        availability="24/7",
        purpose="Dedicated crisis support and protection helpline for children in distress, integrated with the Emergency Response Support System (ERSS-112) under the Ministry of Women and Child Development.",
        intended_audience="Children and teenagers in crisis or experiencing online abuse, bullying, or exploitation.",
        official_source_url="https://www.wcd.gov.in/child/child-helpline",
        last_reviewed="2026-12-11",
        category="women_child",
    ),
    SupportResourceItem(
        id="women-181",
        kind="helpline",
        name="Women Helpline",
        number_or_url="181",
        availability="24/7",
        purpose="Support, counseling, and referral to police or legal aid for women facing online or offline harassment.",
        intended_audience="Women in India seeking support or emergency referral for harassment or violence.",
        official_source_url="https://www.wcd.gov.in/",
        last_reviewed="2026-12-11",
        category="women_child",
    ),
    SupportResourceItem(
        id="telemanas-14416",
        kind="helpline",
        name="Tele-MANAS Mental Health Support",
        number_or_url="14416",
        availability="24/7",
        purpose="Free, confidential mental health counseling by trained professionals across India.",
        intended_audience="Anyone experiencing emotional distress, anxiety, or trauma from online harassment.",
        official_source_url="https://telemanas.mohfw.gov.in/",
        last_reviewed="2026-12-11",
        category="mental_health",
    ),
]

VERIFIED_REPORTING_PORTALS: list[SupportResourceItem] = [
    SupportResourceItem(
        id="ncrp-portal",
        kind="reporting_portal",
        name="National Cyber Crime Reporting Portal",
        number_or_url="https://cybercrime.gov.in/",
        availability="24/7 Online",
        purpose="Official Government of India portal to file online cyberbullying, stalking, non-consensual image sharing, and cybercrime complaints.",
        intended_audience="Victims or complainants reporting cybercrime in India.",
        official_source_url="https://cybercrime.gov.in/Webform/crmcondi.aspx",
        last_reviewed="2026-12-11",
        category="official_portal",
    ),
    SupportResourceItem(
        id="ncw-portal",
        kind="reporting_portal",
        name="National Commission for Women (NCW) Online Complaint",
        number_or_url="https://ncwapps.nic.in/",
        availability="24/7 Online",
        purpose="File complaints related to online harassment, non-consensual sharing of images, or abuse against women.",
        intended_audience="Women reporting online or offline harassment in India.",
        official_source_url="https://ncwapps.nic.in/",
        last_reviewed="2026-12-11",
        category="official_portal",
    ),
    SupportResourceItem(
        id="cert-in",
        kind="reporting_portal",
        name="CERT-In Incident Reporting",
        number_or_url="https://www.cert-in.org.in/",
        availability="24/7 Online",
        purpose="Report severe account compromise, phishing campaigns, or technical cybersecurity incidents.",
        intended_audience="Individuals and organizations reporting technical cybersecurity incidents in India.",
        official_source_url="https://www.cert-in.org.in/",
        last_reviewed="2026-12-11",
        category="official_portal",
    ),
]


@router.get("/resources", response_model=SupportResourcesResponse)
def get_support_resources() -> SupportResourcesResponse:
    """Return verified Indian helplines and official reporting portals without accessing private user data."""
    return SupportResourcesResponse(
        region="India",
        disclaimer=(
            "JANRAKSHAK prepares your information but does not submit complaints to "
            "government authorities on your behalf and is not an emergency response service."
        ),
        helplines=VERIFIED_HELPLINES,
        reporting_portals=VERIFIED_REPORTING_PORTALS,
    )
