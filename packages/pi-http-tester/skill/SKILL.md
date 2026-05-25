---
name: pi-http-tester
description: Pi skill exposing programmatic helpers to convert curl -> httpyac requests and run httpyac tests.
---

This package exposes tools for other agents to convert curl commands into httpyac .http files, run httpyac test suites, and produce structured results.

Exported JS API

- parseCurlToHttp(curlString): Promise<{ ok: boolean, content?: string, error?: string }>
  - Attempts to use the `curlconverter` package if installed; falls back to a lightweight parser.
- writeHttpFile(dir, filename, contents): Promise<string>
  - Writes contents into dir/filename and returns the absolute path.
- runHttpyac(targetDir, options?): Promise<{ exitCode, rawPath, errPath, resultsDir, timestamp }>
  - Runs `httpyac` via npx inside targetDir and stores raw logs under targetDir/pi-results/.
- summarizeRun(targetDir, filesRan, runResult): object
  - Returns a concise summary object with paths and exit code.

Usage from a subagent

In a subagent prompt or script, require the package and call the API. Example (Node):

const tester = require('@abelfubu/pi-http-tester');
const tmp = require('os').tmpdir();

(async () => {
  const tmpRun = fs.mkdtempSync(path.join(tmp, 'pi-http-test-'));
  const parsed = await tester.parseCurlToHttp("curl https://httpbin.org/get");
  await tester.writeHttpFile(path.join(tmpRun, 'tests'), 'request.http', parsed.content);
  const result = await tester.runHttpyac(path.join(tmpRun, 'tests'));
  console.log(tester.summarizeRun(tmpRun, ['request.http'], result));
})();

Notes
- This skill expects `httpyac` and `curlconverter` to be available as dependencies (the package.json includes them). Run `npm install` from the monorepo root to install them.
- The implementation uses `npx httpyac` for robustness and to avoid interactive prompts. If you prefer bundling `httpyac` programmatically, update src/index.js to import and use httpyac's API directly.

Security
- The skill will NOT automatically commit any generated test files. It writes to temp directories by default. Avoid embedding secrets in commands; use env files and variables.
