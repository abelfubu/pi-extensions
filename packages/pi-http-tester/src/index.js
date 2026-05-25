const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn } = require('child_process');

function ensureDir(p) {
  if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true });
}

async function parseCurlToHttp(curlString) {
  // Use curlconverter's parser to build a robust .http request
  try {
    let parseFn = null;
    const cc = require('curlconverter');
    if (typeof cc.parseCurlCommand === 'function') parseFn = cc.parseCurlCommand;
    else {
      try {
        const util = require('curlconverter/util');
        if (typeof util.parseCurlCommand === 'function') parseFn = util.parseCurlCommand;
      } catch (_) {
        // ignore
      }
    }
    if (!parseFn) return { ok: false, error: 'Installed curlconverter does not expose parseCurlCommand' };

    const parsed = parseFn(curlString);
    if (!parsed || !parsed.url) return { ok: false, error: 'Could not parse URL from curl' };
    const method = (parsed.method || 'GET').toUpperCase();
    const lines = [];
    lines.push(`${method} ${parsed.url}`);
    if (parsed.headers) {
      for (const k of Object.keys(parsed.headers)) {
        lines.push(`${k}: ${parsed.headers[k]}`);
      }
    }
    if (parsed.cookies) {
      const cookieStr = Object.entries(parsed.cookies).map(([a, b]) => `${a}=${b}`).join('; ');
      if (cookieStr) lines.push(`Cookie: ${cookieStr}`);
    }
    lines.push('');
    if (parsed.data) lines.push(parsed.data);
    return { ok: true, content: lines.join('\n') };
  } catch (e) {
    return { ok: false, error: 'curlconverter not available: ' + String(e) };
  }
}


async function writeHttpFile(dir, filename, contents) {
  ensureDir(dir);
  const out = path.join(dir, filename);
  fs.writeFileSync(out, contents, 'utf8');
  return out;
}

async function runHttpyac(targetDir, options = {}) {
  // Run httpyac in-process and capture stdout/stderr into files
  ensureDir(targetDir);
  const resultsDir = path.join(targetDir, 'pi-results');
  ensureDir(resultsDir);
  const rawOut = path.join(resultsDir, 'raw.txt');
  const rawErr = path.join(resultsDir, 'raw.err.txt');
  const stdoutStream = fs.createWriteStream(rawOut);
  const stderrStream = fs.createWriteStream(rawErr);

  // Save original writers
  const origStdoutWrite = process.stdout.write.bind(process.stdout);
  const origStderrWrite = process.stderr.write.bind(process.stderr);

  // Hook writes to capture output
  process.stdout.write = (chunk, encoding, cb) => {
    try {
      if (typeof chunk === 'string' || Buffer.isBuffer(chunk)) stdoutStream.write(chunk, encoding, () => {});
    } catch (e) {}
    return true;
  };
  process.stderr.write = (chunk, encoding, cb) => {
    try {
      if (typeof chunk === 'string' || Buffer.isBuffer(chunk)) stderrStream.write(chunk, encoding, () => {});
    } catch (e) {}
    return true;
  };

  try {
    const httpyac = require('httpyac');
    // call cli.execute with args similar to: ['run', '.','--json','--silent','--interactive','false']
    const args = ['run', '.', '--json', '--silent', '--interactive', 'false'];
    await httpyac.cli.execute(args);
    // success
    stdoutStream.end();
    stderrStream.end();
    // restore writers
    process.stdout.write = origStdoutWrite;
    process.stderr.write = origStderrWrite;

    return {
      exitCode: 0,
      rawPath: rawOut,
      errPath: rawErr,
      resultsDir,
      timestamp: new Date().toISOString()
    };
  } catch (err) {
    // write error to stderr stream
    try { stderrStream.write(String(err) + '\n'); } catch (e) {}
    stdoutStream.end();
    stderrStream.end();
    process.stdout.write = origStdoutWrite;
    process.stderr.write = origStderrWrite;
    return {
      exitCode: 1,
      rawPath: rawOut,
      errPath: rawErr,
      resultsDir,
      error: String(err),
      timestamp: new Date().toISOString()
    };
  }
}

function maskSensitiveHeaders(headers) {
  const masked = {};
  for (const k of Object.keys(headers || {})) {
    if (/authorization|token|apikey|api-key/i.test(k)) masked[k] = '[REDACTED]';
    else masked[k] = headers[k];
  }
  return masked;
}

function summarizeRun(targetDir, filesRan, runResult) {
  return {
    runDir: targetDir,
    filesRan,
    exitCode: runResult.exitCode,
    raw: runResult.rawPath,
    err: runResult.errPath,
    resultsDir: runResult.resultsDir,
    timestamp: runResult.timestamp
  };
}

module.exports = {
  parseCurlToHttp,
  writeHttpFile,
  runHttpyac,
  summarizeRun,
  ensureDir,
  maskSensitiveHeaders
};
