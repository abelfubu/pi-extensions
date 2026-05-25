pi-http-tester — Pi extension (PoC)

This package provides helpers to convert curl commands to httpyac .http files and run httpyac tests programmatically or from a CLI. It's designed to be used by Pi subagents or other automation.

Quick start (after installing dependencies from monorepo root):

1. From the monorepo root:
   npm install

2. Run the CLI locally:
   node packages/pi-http-tester/bin/cli.js --curl "curl https://httpbin.org/get"

3. From a Pi subagent, require('@abelfubu/pi-http-tester') and call the exported functions.

Notes
- The package currently calls `npx --yes httpyac run .` inside the test folder. For CI/non-interactive runs ensure CI=1 in env or install httpyac into the environment.
- The parseCurlToHttp function attempts to require('curlconverter') if available; otherwise it uses a fallback naive parser. Use `npm install` to ensure dependencies are present.

Next steps
- Replace fallback parser with direct usage of curlconverter's toHttp conversion for more accurate curl → http translation.
- Add unit tests and a build step.
- Publish or symlink the package into Pi's agent node_modules when ready.
