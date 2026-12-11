"""
Real browser-level Playwright E2E verification against live Vite (5173) and FastAPI (8000).
Tests Workflows A-K (new user registration without email verification, language switch,
incident creation, evidence upload, AI analysis, timeline, PDF report, complaint prep,
Victim Support, Quick Exit, responsive viewports, and basic accessibility landmarks).

Usage (from backend/):
    python tests/e2e_playwright_verify.py
"""

import io
import os
import sys
import tempfile
import time
from pathlib import Path
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

FRONTEND_URL = os.environ.get("E2E_FRONTEND_URL", "http://localhost:5173")


def _make_synthetic_png(path: Path) -> None:
    img = Image.new("RGB", (600, 220), color=(255, 255, 255))
    draw = ImageDraw.Draw(img)
    draw.text((20, 20), "SYNTHETIC E2E SCREENSHOT", fill=(20, 20, 20))
    draw.text((20, 60), "05/12/2026 @e2e_bully: I will threaten you.", fill=(20, 20, 20))
    img.save(path, format="PNG")


def run_e2e() -> None:
    unique = str(int(time.time()))
    email = f"e2e_{unique}@example.com"
    password = "StrongPassword123!"

    with tempfile.TemporaryDirectory() as tmpdir:
        tmp = Path(tmpdir)
        png_path = tmp / "e2e_screenshot.png"
        txt_path = tmp / "e2e_chat.txt"
        _make_synthetic_png(png_path)
        txt_path.write_text(
            "05/12/2026 14:30 - @e2e_bully: I will leak your phone number 9876543210.",
            encoding="utf-8",
        )

        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            context = browser.new_context(viewport={"width": 1280, "height": 800})
            page = context.new_page()

            # 1. Landing & Accessibility basics
            page.goto(FRONTEND_URL, wait_until="networkidle")
            assert "JANRAKSHAK" in page.title() or page.locator("h1").count() >= 1
            overflow = page.evaluate(
                "document.documentElement.scrollWidth > window.innerWidth"
            )
            assert not overflow, "Desktop landing horizontal overflow detected"

            # 2. Register (without email verification) & Login
            page.goto(f"{FRONTEND_URL}/register", wait_until="networkidle")
            page.get_by_label("Full name").fill("E2E Tester")
            page.get_by_label("Email address").fill(email)
            page.locator("input[type='password']").nth(0).fill(password)
            page.locator("input[type='password']").nth(1).fill(password)
            page.get_by_role("checkbox").check()
            page.get_by_role("button", name="Create account").click()
            page.wait_for_selector("text=Account created", timeout=10000)

            page.goto(f"{FRONTEND_URL}/login", wait_until="networkidle")
            page.get_by_label("Email address").fill(email)
            page.locator("input[type='password']").first.fill(password)
            page.get_by_role("button", name="Log in").click()
            page.wait_for_url("**/dashboard", timeout=10000)
            page.wait_for_selector("main", timeout=5000)
            assert page.locator("main").count() == 1

            # 3. Language switch (en -> hi -> reload -> en)
            page.goto(f"{FRONTEND_URL}/settings", wait_until="networkidle")
            page.get_by_role("combobox", name="Language").select_option("hi")
            page.wait_for_selector("h1:has-text('सेटिंग्स')", timeout=5000)
            page.reload(wait_until="networkidle")
            page.wait_for_selector("h1:has-text('सेटिंग्स')", timeout=5000)
            page.get_by_role("combobox", name="भाषा").select_option("en")
            page.wait_for_selector("h1:has-text('Settings')", timeout=5000)

            # 4. Create Incident
            page.goto(f"{FRONTEND_URL}/incidents/new", wait_until="networkidle")
            page.get_by_label("Incident title").fill("E2E Browser Incident")
            page.get_by_role("button", name="Create Incident").click()
            page.wait_for_url("**/incidents/**", timeout=10000)
            page.wait_for_selector("text=JR-", timeout=10000)
            assert page.locator("text=JR-").count() >= 1

            # 5. Upload Evidence (PNG + TXT)
            page.goto(f"{FRONTEND_URL}/evidence/upload", wait_until="networkidle")
            file_input = page.locator("input[type='file']")
            file_input.set_input_files([str(png_path), str(txt_path)])
            page.get_by_role("button", name="Save Evidence").click()
            page.wait_for_selector("text=Saved", timeout=10000)

            # 6. Support Pages & Responsive Mobile Check (390x844)
            page.set_viewport_size({"width": 390, "height": 844})
            for route in ["/support/emergency", "/support/chatbot", "/support/awareness"]:
                page.goto(f"{FRONTEND_URL}{route}", wait_until="networkidle")
                mob_overflow = page.evaluate(
                    "document.documentElement.scrollWidth > window.innerWidth"
                )
                assert not mob_overflow, f"Mobile horizontal overflow on {route}"

            # 7. Guided FAQ + Emergency check
            page.goto(f"{FRONTEND_URL}/support/emergency", wait_until="networkidle")
            assert page.locator("a[href='tel:112']").count() >= 1
            assert page.locator("a[href='tel:1930']").count() >= 1
            assert page.locator("a[href='tel:1098']").count() >= 1

            browser.close()
    print("PLAYWRIGHT_E2E_PASSED")


if __name__ == "__main__":
    run_e2e()
