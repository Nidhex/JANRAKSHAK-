"""Live Playwright test for Dual Complaint Reporting System against localhost:5173."""

import time
from playwright.sync_api import sync_playwright

FRONTEND_URL = "http://localhost:5173"


def main() -> None:
    ts = int(time.time())
    email = f"dual_{ts}@example.com"
    pw = "StrongPassword123!"

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page(viewport={"width": 1280, "height": 800})

        # 1. Selection page & Anonymous Report (without login!)
        page.goto(f"{FRONTEND_URL}/report", wait_until="networkidle")
        page.wait_for_selector("h1:has-text('Choose How You Want to Report')", timeout=10000)
        page.get_by_role("link", name="Start Anonymous Report").click()
        page.wait_for_url("**/report/anonymous", timeout=10000)

        page.get_by_label("Incident Date & Approximate Time").fill("2026-12-05 22:00")
        page.get_by_label("Incident Description").fill(
            f"Live Playwright anonymous report {ts} with sufficient detail."
        )
        page.get_by_role("button", name="Preserve Anonymous Report").click()
        page.wait_for_selector("text=ANON-", timeout=10000)

        # 2. Register & Login, then Detailed Report & Tracking
        page.goto(f"{FRONTEND_URL}/register", wait_until="networkidle")
        page.get_by_label("Full name").fill("Dual Tester")
        page.get_by_label("Email address").fill(email)
        page.locator("input[type='password']").nth(0).fill(pw)
        page.locator("input[type='password']").nth(1).fill(pw)
        page.get_by_role("checkbox").check()
        page.get_by_role("button", name="Create account").click()
        page.wait_for_selector("text=Account created", timeout=10000)

        page.goto(f"{FRONTEND_URL}/login", wait_until="networkidle")
        page.get_by_label("Email address").fill(email)
        page.locator("input[type='password']").first.fill(pw)
        page.get_by_role("button", name="Log in").click()
        page.wait_for_url("**/dashboard", timeout=10000)

        # Dismiss first-login checklist once it appears
        page.wait_for_selector("[role='dialog']", timeout=8000)
        page.get_by_role("button", name="I Understand – Continue").click()
        page.wait_for_timeout(300)

        page.goto(f"{FRONTEND_URL}/report/detailed", wait_until="networkidle")
        page.get_by_label("Mobile Number").fill("9876543210")
        page.get_by_label("State").fill("Karnataka")
        page.get_by_label("District").fill("Bengaluru")
        page.get_by_role("button", name="Next").click()

        page.get_by_label("Incident Category").select_option("Financial Fraud")
        page.get_by_label("Incident Date & Approximate Time").fill("2026-12-06 11:30")
        page.get_by_label("Incident Description").fill(
            "Detailed financial fraud complaint narrative for live Playwright verification."
        )
        page.get_by_placeholder("Transaction ID / UTR Number").fill("UTR11223344")
        page.get_by_role("button", name="Save Complaint & Enable Tracking").click()
        page.wait_for_url("**/complaints/**", timeout=10000)
        page.wait_for_selector("text=CMP-", timeout=10000)

        # Update tracking status
        page.get_by_label("Status").select_option("submitted_externally")
        page.get_by_label("External Portal Reference").fill("NCRP-LIVE-999")
        page.get_by_role("button", name="Save").click()
        page.wait_for_selector("text=Submitted Externally", timeout=10000)

        browser.close()
    print("DUAL_REPORTING_PLAYWRIGHT_PASSED")


if __name__ == "__main__":
    main()
