import os
from playwright.sync_api import sync_playwright, expect

def run_verification():
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page()

        file_path = os.path.abspath("index.html")
        page.goto(f"file://{file_path}")

        # 1. Verify and screenshot Music Mode (default)
        expect(page.locator(".player-container")).to_be_visible()
        music_mode_path = "jules-scratch/verification/verification-music-mode.png"
        page.screenshot(path=music_mode_path)
        print(f"Screenshot saved to {music_mode_path}")

        # 2. Switch to Audiobook Mode
        audiobook_button = page.get_by_role("button", name="Audiobook")
        audiobook_button.click()

        # 3. Verify and screenshot Audiobook Mode
        expect(page.get_by_role("button", name="replay_10")).to_be_visible()
        audiobook_mode_path = "jules-scratch/verification/verification-audiobook-mode.png"
        page.screenshot(path=audiobook_mode_path)
        print(f"Screenshot saved to {audiobook_mode_path}")

        browser.close()

if __name__ == "__main__":
    run_verification()