import os
from playwright.sync_api import sync_playwright, expect

def run_verification():
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page()

        file_path = os.path.abspath("index.html")
        page.goto(f"file://{file_path}")

        # Verify that the player container is visible
        expect(page.locator(".player-container")).to_be_visible()

        # Verify the initial text is correct
        expect(page.get_by_role("heading", name="No track selected")).to_be_visible()

        # Take a screenshot for visual verification
        screenshot_path = "jules-scratch/verification/verification-metadata-initial.png"
        page.screenshot(path=screenshot_path)

        browser.close()
        print(f"Screenshot saved to {screenshot_path}")

if __name__ == "__main__":
    run_verification()