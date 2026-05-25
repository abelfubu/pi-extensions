#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const { parseCurlToHttp, writeHttpFile, runHttpyac, summarizeRun } = require('../src/index');

async function main() {
  const argv = process.argv.slice(2);
  const curls = [];
  const p = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--curl') curls.push(argv[++i]);
    else if (argv[i] === '--path') p.push(argv[++i]);
  }
  if (!curls.length && !p.length) {
    console.error('Usage: pi-http-tester --curl "<curl>" | --path <fileOrDir>');
    process.exit(2);
  }
  const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'pi-http-tester-'));
  const testsDir = path.join(tmp, 'tests');
  fs.mkdirSync(testsDir, { recursive: true });
  const files = [];
  for (let i = 0; i < curls.length; i++) {
    const parsed = await parseCurlToHttp(curls[i]);
    if (!parsed.ok) { console.error(parsed.error); continue; }
    const filename = `request-${Date.now()}-${i+1}.http`;
    await writeHttpFile(testsDir, filename, parsed.content);
    files.push(filename);
  }
  for (const pp of p) {
    const abs = path.resolve(pp);
    const stat = fs.statSync(abs);
    if (stat.isFile()) fs.copyFileSync(abs, path.join(testsDir, path.basename(abs))), files.push(path.basename(abs));
    else {
      const entries = fs.readdirSync(abs);
      for (const e of entries) if (e.endsWith('.http')||e.endsWith('.yml')||e.endsWith('.yaml')) fs.copyFileSync(path.join(abs,e), path.join(testsDir,e)), files.push(e);
    }
  }
  const result = await runHttpyac(testsDir);
  const sum = summarizeRun(tmp, files, result);
  console.log(JSON.stringify(sum, null, 2));
}

main().catch(e=>{console.error(e); process.exit(1);});
