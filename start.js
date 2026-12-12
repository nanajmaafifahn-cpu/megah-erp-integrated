const { spawn } = require('child_process');
const path = require('path');

const rootDir = __dirname;
const backendDir = path.join(rootDir, 'backend');
const frontendDir = path.join(rootDir, 'frontend');
const viteBin = path.join(frontendDir, 'node_modules', 'vite', 'bin', 'vite.js');

console.log('\n======================================================');
console.log('  PT Megah Abadi - ERP Inventory & Warehouse System');
console.log('======================================================');
console.log('  Menjalankan Backend (port 5000) & Frontend (port 5173)...');
console.log('  Tekan Ctrl + C untuk menghentikan kedua server.\n');

const backend = spawn(process.execPath, ['server.js'], {
  cwd: backendDir,
  stdio: ['ignore', 'pipe', 'pipe'],
});

const frontend = spawn(process.execPath, [viteBin, '--port', '5173'], {
  cwd: frontendDir,
  stdio: ['ignore', 'pipe', 'pipe'],
});

function pipeWithPrefix(stream, prefix, isErr = false) {
  stream.on('data', (chunk) => {
    const lines = chunk.toString().split(/\r?\n/);
    for (const line of lines) {
      if (line.trim()) {
        const out = `${prefix} ${line}`;
        if (isErr) console.error(out);
        else console.log(out);
      }
    }
  });
}

pipeWithPrefix(backend.stdout, '[BACKEND ]');
pipeWithPrefix(backend.stderr, '[BACKEND ]', true);
pipeWithPrefix(frontend.stdout, '[FRONTEND]');
pipeWithPrefix(frontend.stderr, '[FRONTEND]', true);

function shutdown() {
  console.log('\nMenghentikan Backend & Frontend...');
  try { backend.kill(); } catch {}
  try { frontend.kill(); } catch {}
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

backend.on('exit', (code) => {
  if (code !== null && code !== 0) {
    console.error(`[BACKEND ] Berhenti dengan kode ${code}`);
  }
});

frontend.on('exit', (code) => {
  if (code !== null && code !== 0) {
    console.error(`[FRONTEND] Berhenti dengan kode ${code}`);
  }
});
