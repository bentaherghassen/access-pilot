import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { injectSecrets } from './generate-secrets.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const BACKEND_DIR = path.join(ROOT_DIR, 'backend');
const WEB_DIR = path.join(ROOT_DIR, 'web');

export function parseCliArgs(argv = process.argv.slice(2)) {
  const flags = new Set(argv);
  return {
    help: flags.has('--help') || flags.has('-h'),
    checkOnly: flags.has('--check-only'),
    skipChecks: flags.has('--skip-checks'),
    skipMigrate: flags.has('--skip-migrate'),
    frontendOnly: flags.has('--frontend-only'),
    withWorker: flags.has('--with-worker'),
  };
}

export function normalizeLocalServiceUrl(rawUrl, dockerHost, fallbackUrl) {
  const candidate = rawUrl || fallbackUrl;
  try {
    const parsed = new URL(candidate);
    const rewritten = parsed.hostname === dockerHost;
    if (rewritten) {
      parsed.hostname = 'localhost';
    }
    return {
      url: parsed.toString(),
      host: parsed.hostname || 'localhost',
      port: Number(parsed.port) || (dockerHost === 'postgres' ? 5432 : 6379),
      rewritten,
    };
  } catch {
    return {
      url: fallbackUrl,
      host: 'localhost',
      port: dockerHost === 'postgres' ? 5432 : 6379,
      rewritten: false,
    };
  }
}

export function resolvePythonBin(backendDir = BACKEND_DIR) {
  const candidates = [
    path.join(backendDir, '.venv', 'bin', 'python'),
    path.join(backendDir, '.venv', 'Scripts', 'python.exe'),
    'python3.15',
    'python3',
    'python',
  ];

  for (const candidate of candidates) {
    if (candidate.includes(path.sep) && !fs.existsSync(candidate)) {
      continue;
    }
    const probe = spawnSync(candidate, ['--version'], {
      stdio: 'pipe',
      encoding: 'utf8',
    });
    if (probe.status === 0) {
      return {
        bin: candidate,
        version: (probe.stdout || probe.stderr || '').trim(),
      };
    }
  }
  return null;
}

function checkPythonModules(pythonBin, env) {
  const check = spawnSync(pythonBin, ['-c', 'import uvicorn, alembic, fastapi'], {
    cwd: BACKEND_DIR,
    env,
    stdio: 'pipe',
    encoding: 'utf8',
  });
  return check.status === 0;
}

export function checkTcpPort(host, port, timeoutMs = 2000) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host, port });
    let settled = false;

    const finish = (ok) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(ok);
    };

    socket.setTimeout(timeoutMs);
    socket.on('connect', () => finish(true));
    socket.on('timeout', () => finish(false));
    socket.on('error', () => finish(false));
  });
}

function printHelp() {
  console.log(`AccessPilot Localhost Runner (No Docker required)

Usage:
  npm run dev:local [-- [options]]
  node scripts/run-local.mjs [options]
  bash scripts/run-app.sh local [options]

Options:
  --with-worker     Also start the Celery background audit worker
  --skip-migrate    Skip running 'alembic upgrade head' before booting FastAPI
  --skip-checks     Skip PostgreSQL/Redis TCP reachability checks
  --frontend-only   Start only the Vite frontend dev server (localhost:5173)
  --check-only      Verify .env, Python env, PostgreSQL, and Redis, then exit
  -h, --help        Show this help message
`);
}

function printNativeServicesHelp({ pgHost, pgPort, redisHost, redisPort, pgUser, pgDb, missingPg, missingRedis }) {
  console.error('\n[local] Required native services are not reachable on localhost:');
  if (missingPg) {
    console.error(`  - PostgreSQL (${pgHost}:${pgPort}) is not accepting connections.`);
  }
  if (missingRedis) {
    console.error(`  - Redis (${redisHost}:${redisPort}) is not accepting connections.`);
  }

  console.error(`
Start PostgreSQL 16+ and Redis 7+ locally without Docker:

  macOS (Homebrew):
    brew install postgresql@16 redis
    brew services start postgresql@16
    brew services start redis

  Ubuntu / Debian:
    sudo apt-get update && sudo apt-get install -y postgresql redis-server
    sudo systemctl enable --now postgresql redis-server

  Windows (WSL2 Ubuntu or native installers):
    sudo service postgresql start && sudo service redis-server start

Create the local PostgreSQL user & database matching .env (POSTGRES_USER=${pgUser}, POSTGRES_DB=${pgDb}):
  # Use the POSTGRES_PASSWORD value written to .env (never commit .env):
  set -a && source .env && set +a
  psql -U postgres -c "CREATE USER ${pgUser} WITH PASSWORD '\${POSTGRES_PASSWORD}';"
  psql -U postgres -c "CREATE DATABASE ${pgDb} OWNER ${pgUser};"

Then re-run:
  npm run dev:local
`);
}

function printPythonSetupHelp(foundVersion) {
  console.error(
    `\n[local] Python backend dependencies are missing${foundVersion ? ` (found ${foundVersion})` : ''}.`
  );
  console.error(`Set up the Python 3.15 virtual environment once:

  cd backend
  python3.15 -m venv .venv
  source .venv/bin/activate   # Windows PowerShell: .\\.venv\\Scripts\\Activate.ps1
  pip install -e ".[dev]"
  cd ..
  npm run dev:local
`);
}

function ensureWebDependencies() {
  const viteBin = path.join(
    WEB_DIR,
    'node_modules',
    '.bin',
    process.platform === 'win32' ? 'vite.cmd' : 'vite'
  );
  if (fs.existsSync(viteBin)) {
    return true;
  }
  console.log('[local] Installing frontend dependencies in web/...');
  const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  const result = spawnSync(npmCmd, ['--prefix', 'web', 'install', '--no-audit', '--no-fund'], {
    cwd: ROOT_DIR,
    stdio: 'inherit',
  });
  return result.status === 0;
}

async function main() {
  const options = parseCliArgs();
  if (options.help) {
    printHelp();
    process.exit(0);
  }

  injectSecrets({ rootDir: ROOT_DIR, rotateAll: false });

  const dbConfig = normalizeLocalServiceUrl(
    process.env.DATABASE_URL,
    'postgres',
    'postgresql+asyncpg://accesspilot:accesspilot@localhost:5432/accesspilot'
  );
  const redisConfig = normalizeLocalServiceUrl(
    process.env.REDIS_URL,
    'redis',
    'redis://localhost:6379/0'
  );

  if (dbConfig.rewritten) {
    console.log('[local] Overriding Docker host "postgres" -> "localhost" for local run.');
  }
  if (redisConfig.rewritten) {
    console.log('[local] Overriding Docker host "redis" -> "localhost" for local run.');
  }

  const srcPath = path.join(BACKEND_DIR, 'src');
  const pythonPath = process.env.PYTHONPATH
    ? `${srcPath}${path.delimiter}${process.env.PYTHONPATH}`
    : srcPath;

  const childEnv = {
    ...process.env,
    DATABASE_URL: dbConfig.url,
    REDIS_URL: redisConfig.url,
    PYTHONPATH: pythonPath,
    VITE_API_PROXY_TARGET: process.env.VITE_API_PROXY_TARGET || 'http://127.0.0.1:8000',
  };

  if (!ensureWebDependencies()) {
    console.error('[local] Failed to install frontend dependencies in web/.');
    process.exit(1);
  }

  if (options.frontendOnly) {
    if (options.checkOnly) {
      console.log('[local] Frontend dependencies are ready.');
      process.exit(0);
    }
    const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
    console.log('[local] Starting Vite frontend on http://localhost:5173 ...');
    const webProc = spawn(npmCmd, ['--prefix', 'web', 'run', 'dev'], {
      cwd: ROOT_DIR,
      env: childEnv,
      stdio: 'inherit',
    });
    webProc.on('exit', (code) => process.exit(code ?? 0));
    return;
  }

  const python = resolvePythonBin(BACKEND_DIR);
  if (!python || !checkPythonModules(python.bin, childEnv)) {
    printPythonSetupHelp(python?.version || '');
    process.exit(1);
  }

  if (!options.skipChecks) {
    const [pgOk, redisOk] = await Promise.all([
      checkTcpPort(dbConfig.host, dbConfig.port),
      checkTcpPort(redisConfig.host, redisConfig.port),
    ]);

    if (!pgOk || !redisOk) {
      printNativeServicesHelp({
        pgHost: dbConfig.host,
        pgPort: dbConfig.port,
        redisHost: redisConfig.host,
        redisPort: redisConfig.port,
        pgUser: process.env.POSTGRES_USER || 'accesspilot',
        pgDb: process.env.POSTGRES_DB || 'accesspilot',
        missingPg: !pgOk,
        missingRedis: !redisOk,
      });
      process.exit(1);
    }
  }

  if (options.checkOnly) {
    console.log(
      `[local] Environment ready (${python.version}, Postgres ${dbConfig.host}:${dbConfig.port}, Redis ${redisConfig.host}:${redisConfig.port}).`
    );
    process.exit(0);
  }

  if (!options.skipMigrate) {
    console.log('[local] Running Alembic database migrations...');
    const migrate = spawnSync(python.bin, ['-m', 'alembic', 'upgrade', 'head'], {
      cwd: BACKEND_DIR,
      env: childEnv,
      stdio: 'inherit',
    });
    if (migrate.status !== 0) {
      console.error('[local] Database migrations failed. Verify PostgreSQL credentials in .env.');
      process.exit(migrate.status || 1);
    }
  }

  const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  const children = [];
  let shuttingDown = false;

  const shutdown = (exitCode = 0) => {
    if (shuttingDown) return;
    shuttingDown = true;
    for (const child of children) {
      if (!child.killed) {
        child.kill('SIGTERM');
      }
    }
    setTimeout(() => process.exit(exitCode), 150);
  };

  process.on('SIGINT', () => shutdown(0));
  process.on('SIGTERM', () => shutdown(0));

  console.log('[local] Starting FastAPI backend on http://127.0.0.1:8000 ...');
  const apiProc = spawn(
    python.bin,
    [
      '-m',
      'uvicorn',
      'accesspilot.main:app',
      '--app-dir',
      'src',
      '--host',
      '127.0.0.1',
      '--port',
      '8000',
      '--reload',
    ],
    {
      cwd: BACKEND_DIR,
      env: childEnv,
      stdio: 'inherit',
    }
  );
  children.push(apiProc);
  apiProc.on('exit', (code) => {
    if (!shuttingDown) {
      console.error(`[local] FastAPI backend exited with code ${code ?? 0}.`);
      shutdown(code ?? 1);
    }
  });

  if (options.withWorker) {
    console.log('[local] Starting Celery worker (queue: browser_audits)...');
    const workerProc = spawn(
      python.bin,
      [
        '-m',
        'celery',
        '-A',
        'accesspilot.modules.audits.celery_app:celery_app',
        'worker',
        '-Q',
        'browser_audits',
        '--loglevel=INFO',
        '--concurrency=2',
      ],
      {
        cwd: BACKEND_DIR,
        env: childEnv,
        stdio: 'inherit',
      }
    );
    children.push(workerProc);
    workerProc.on('exit', (code) => {
      if (!shuttingDown) {
        console.error(`[local] Celery worker exited with code ${code ?? 0}.`);
        shutdown(code ?? 1);
      }
    });
  }

  console.log('[local] Starting Vite frontend on http://localhost:5173 ...');
  const webProc = spawn(npmCmd, ['--prefix', 'web', 'run', 'dev'], {
    cwd: ROOT_DIR,
    env: childEnv,
    stdio: 'inherit',
  });
  children.push(webProc);
  webProc.on('exit', (code) => {
    if (!shuttingDown) {
      console.error(`[local] Vite frontend exited with code ${code ?? 0}.`);
      shutdown(code ?? 1);
    }
  });
}

const isCliEntry =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isCliEntry) {
  main().catch((err) => {
    console.error('[local] Startup failed:', err.message);
    process.exit(1);
  });
}
