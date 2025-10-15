const puppeteer = require('puppeteer');
const path = require('path');

(async () => {
  let browser;
  try {
    browser = await puppeteer.launch({
      headless: 'new',
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    });
    const page = await browser.newPage();

    page.on('console', msg => {
      const text = msg.text();
      // QUnit logs its results to the console, so we can parse them here.
      if (text.startsWith('Tests completed')) {
        console.log(text);
        const match = /Tests completed in \d+ milliseconds\.\n(\d+) assertions of (\d+) passed, (\d+) failed\./.exec(text);
        if (match) {
          const passed = parseInt(match[2], 10);
          const failed = parseInt(match[3], 10);
          if (failed > 0) {
            console.error(`${failed} tests failed.`);
            process.exit(1);
          } else {
            console.log(`All ${passed} tests passed!`);
            process.exit(0);
          }
        } else {
            // if the regex doesn't match, it might be another QUnit message.
            // if it contains the word "failed", we should exit with an error.
            if (text.toLowerCase().includes('failed')) {
                console.error("Tests failed, but could not parse the exact number.");
                process.exit(1);
            }
        }
      } else {
        console.log(`Browser log: ${text}`);
      }
    });

    await page.goto('file:' + path.join(__dirname, 'tests.html'), { waitUntil: 'networkidle0' });

    // Wait for QUnit to finish. We can detect this by looking for the #qunit-testresult element.
    await page.waitForSelector('#qunit-testresult', { timeout: 30000 });
    const testResult = await page.$eval('#qunit-testresult', el => el.innerText);
    console.log(testResult);

    const failedCount = await page.$eval('.failed', el => el.innerText);

    if (parseInt(failedCount, 10) > 0) {
      console.error(`${failedCount} tests failed.`);
      process.exit(1);
    } else {
      const totalCount = await page.$eval('.total', el => el.innerText);
      console.log(`All ${totalCount} tests passed!`);
      process.exit(0);
    }

  } catch (err) {
    console.error('Error running tests:', err);
    process.exit(1);
  } finally {
    if (browser) {
      await browser.close();
    }
  }
})();