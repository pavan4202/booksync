import os
from playwright.sync_api import sync_playwright, expect

def run_tests():
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page()

        # Listen for and print all console messages from the browser
        page.on("console", lambda msg: print(f"BROWSER LOG: {msg.text}"))

        file_path = os.path.abspath("tests.html")
        page.goto(f"file://{file_path}")

        try:
            # Wait for the test results to be displayed
            expect(page.locator("#qunit-testresult")).to_be_visible(timeout=10000)

            failed_tests = page.locator("#qunit-testresult .failed")
            failed_count = failed_tests.inner_text()
            total_tests = page.locator("#qunit-testresult .total").inner_text()

            print("\n--- QUnit Test Results ---")
            print(f"Total tests: {total_tests}")
            print(f"Failed tests: {failed_count}")
            print("--------------------------\n")

            if int(failed_count) > 0:
                failure_details = page.locator("#qunit-tests .fail").all_inner_texts()
                for i, detail in enumerate(failure_details):
                    print(f"Failure {i+1}:\n{detail.strip()}\n")
                raise Exception(f"{failed_count} QUnit tests failed.")
            else:
                print("All QUnit tests passed successfully!")

        except Exception as e:
            print(f"An error occurred during test execution: {e}")
            # Re-raise the exception to make the script fail
            raise e
        finally:
            browser.close()

if __name__ == "__main__":
    run_tests()