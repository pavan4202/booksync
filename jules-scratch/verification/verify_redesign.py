import os
from playwright.sync_api import sync_playwright, expect

def run_verification():
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page()

        # Get the absolute path to the index.html file
        file_path = os.path.abspath("index.html")

        # Navigate to the local HTML file
        page.goto(f"file://{file_path}")

        # Expect the main heading to be visible to ensure the page loaded
        expect(page.get_by_role("heading", name="Sync Audio")).to_be_visible()

        # Take a screenshot for visual verification
        screenshot_path = "jules-scratch/verification/verification-redesign.png"
        page.screenshot(path=screenshot_path)

        browser.close()
        print(f"Screenshot saved to {screenshot_path}")

if __name__ == "__main__":
    run_verification()