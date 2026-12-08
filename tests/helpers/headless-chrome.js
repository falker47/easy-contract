'use strict';

// Minimal Chrome DevTools Protocol driver over --remote-debugging-pipe.
// No dependencies: used by the layout tests to measure real viewports.

const { spawn, execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

function findChrome() {
  const fromEnv = process.env.CHROME_PATH;
  if (fromEnv && fs.existsSync(fromEnv)) return fromEnv;

  let candidates;
  if (process.platform === 'win32') {
    const programFiles = process.env.PROGRAMFILES || 'C:\\Program Files';
    const programFilesX86 = process.env['PROGRAMFILES(X86)'] || 'C:\\Program Files (x86)';
    candidates = [
      path.join(programFiles, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      path.join(programFilesX86, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      path.join(process.env.LOCALAPPDATA || '', 'Google', 'Chrome', 'Application', 'chrome.exe'),
      path.join(programFilesX86, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
      path.join(programFiles, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
    ];
  } else if (process.platform === 'darwin') {
    candidates = [
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Chromium.app/Contents/MacOS/Chromium',
    ];
  } else {
    candidates = ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser'].map((name) => {
      try {
        return execFileSync('which', [name], { encoding: 'utf8' }).trim();
      } catch {
        return null;
      }
    });
  }

  return candidates.find((candidate) => candidate && fs.existsSync(candidate)) || null;
}

async function launchChrome() {
  const executable = findChrome();
  if (!executable) return null;

  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'easy-contract-chrome-'));
  const args = [
    '--headless=new',
    '--remote-debugging-pipe',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-gpu',
    '--hide-scrollbars',
    '--mute-audio',
    `--user-data-dir=${userDataDir}`,
    'about:blank',
  ];
  if (process.platform === 'linux') args.push('--no-sandbox');

  const child = spawn(executable, args, { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
  const writer = child.stdio[3];
  const reader = child.stdio[4];
  const pending = new Map();
  let nextId = 1;
  let buffer = Buffer.alloc(0);

  reader.on('data', (chunk) => {
    buffer = Buffer.concat([buffer, chunk]);
    let end;
    while ((end = buffer.indexOf(0)) !== -1) {
      const message = JSON.parse(buffer.subarray(0, end).toString('utf8'));
      buffer = buffer.subarray(end + 1);
      const request = pending.get(message.id);
      if (!request) continue;
      pending.delete(message.id);
      if (message.error) request.reject(new Error(`${request.method}: ${message.error.message}`));
      else request.resolve(message.result);
    }
  });

  child.on('exit', () => {
    for (const request of pending.values()) request.reject(new Error('Chrome exited'));
    pending.clear();
  });

  function send(method, params = {}, sessionId) {
    const id = nextId++;
    const message = { id, method, params };
    if (sessionId) message.sessionId = sessionId;
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject, method });
      writer.write(`${JSON.stringify(message)}\0`);
    });
  }

  async function newPage({ width, height, mobile }) {
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const pageSend = (method, params) => send(method, params, sessionId);

    await pageSend('Page.enable');
    await pageSend('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile });
    if (mobile) await pageSend('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });

    async function evaluate(expression) {
      const { result, exceptionDetails } = await pageSend('Runtime.evaluate', {
        expression,
        awaitPromise: true,
        returnByValue: true,
      });
      if (exceptionDetails) {
        throw new Error(exceptionDetails.exception?.description || exceptionDetails.text);
      }
      return result.value;
    }

    async function open(filePath) {
      await pageSend('Page.navigate', { url: pathToFileURL(filePath).href });
      const deadline = Date.now() + 15000;
      while (Date.now() < deadline) {
        const ready = await evaluate('document.readyState').catch(() => null);
        if (ready === 'complete') break;
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      await evaluate('document.fonts.ready.then(() => true)');
    }

    async function screenshot(file) {
      const { data } = await pageSend('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(file, Buffer.from(data, 'base64'));
    }

    return {
      evaluate,
      open,
      screenshot,
      close: () => send('Target.closeTarget', { targetId }),
    };
  }

  async function close() {
    try {
      await send('Browser.close');
    } catch {
      child.kill();
    }
    await new Promise((resolve) => (child.exitCode !== null ? resolve() : child.once('exit', resolve)));
    fs.rmSync(userDataDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  }

  return { newPage, close };
}

module.exports = { launchChrome, findChrome };
