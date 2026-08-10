import { spawn } from 'node:child_process'
import { rm } from 'node:fs/promises'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const npmCommand = process.platform === 'win32' ? 'npm.cmd' : 'npm'
const databaseName = `.tmp/runtime-verification-${process.pid}.db`
const databasePath = path.join(root, 'cms', databaseName)
const port = 14337 + (process.pid % 1000)
const cmsUrl = `http://127.0.0.1:${port}`
const runtimeEnv = {
  ...process.env,
  NODE_ENV: 'development',
  HOST: '127.0.0.1',
  PORT: String(port),
  DATABASE_CLIENT: 'sqlite',
  DATABASE_FILENAME: databaseName,
  APP_KEYS: 'runtime-test-app-key-1,runtime-test-app-key-2',
  API_TOKEN_SALT: 'runtime-test-api-token-salt',
  ADMIN_JWT_SECRET: 'runtime-test-admin-jwt-secret',
  TRANSFER_TOKEN_SALT: 'runtime-test-transfer-token-salt',
  JWT_SECRET: 'runtime-test-users-jwt-secret',
  ENCRYPTION_KEY: 'runtime-test-encryption-key-32-bytes',
  CRON_ENABLED: 'false',
  AUTH_RATE_LIMIT_ENABLED: 'false',
  DASHBOARD_SEED_PASSWORD: 'RuntimePass123!',
  RESEND_API_KEY: '',
  HOST_REVALIDATE_URL: '',
  STRAPI_URL: cmsUrl,
  M1_CMS_URL: cmsUrl,
  M2_CMS_URL: cmsUrl,
}

function runNpm(args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(npmCommand, args, {
      cwd: root,
      env: runtimeEnv,
      stdio: options.capture ? ['ignore', 'pipe', 'pipe'] : 'inherit',
    })
    let output = ''
    if (options.capture) {
      child.stdout.on('data', (chunk) => { output += chunk })
      child.stderr.on('data', (chunk) => { output += chunk })
    }
    child.on('error', reject)
    child.on('exit', (code, signal) => {
      if (code === 0) resolve({ child, output })
      else reject(new Error(`npm ${args.join(' ')} failed (${signal || code}).\n${output}`))
    })
  })
}

function startCms() {
  const child = spawn(npmCommand, ['--prefix', 'cms', 'run', 'start'], {
    cwd: root,
    env: runtimeEnv,
    detached: process.platform !== 'win32',
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  let output = ''
  const append = (chunk) => {
    output = `${output}${chunk}`.slice(-20_000)
  }
  child.stdout.on('data', append)
  child.stderr.on('data', append)
  return { child, output: () => output }
}

function signalProcessTree(child, signal) {
  if (!child?.pid) return

  if (process.platform === 'win32') {
    const taskkill = spawn('taskkill', ['/pid', String(child.pid), '/t', '/f'], {
      stdio: 'ignore',
      windowsHide: true,
    })
    taskkill.on('error', () => undefined)
    return
  }

  try {
    process.kill(-child.pid, signal)
  } catch (error) {
    if (error?.code !== 'ESRCH') throw error
  }
}

async function waitForCms(server) {
  const deadline = Date.now() + 120_000
  while (Date.now() < deadline) {
    if (server.child.exitCode !== null) {
      throw new Error(`CMS exited before it became ready.\n${server.output()}`)
    }
    if (/listen (?:EPERM|EADDRINUSE)/.test(server.output())) {
      throw new Error(`CMS could not bind its runtime-check port.\n${server.output()}`)
    }
    try {
      const response = await fetch(`${cmsUrl}/_health`)
      if (response.ok) return
    } catch {
      // Startup is still in progress.
    }
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  throw new Error(`CMS did not become ready within 120 seconds.\n${server.output()}`)
}

async function stopCms(server) {
  if (!server) return

  let timedOut = false
  signalProcessTree(server.child, 'SIGTERM')
  if (server.child.exitCode === null) {
    let timeoutId
    await Promise.race([
      new Promise((resolve) => server.child.once('exit', resolve)),
      new Promise((resolve) => {
        timeoutId = setTimeout(() => {
          timedOut = true
          resolve()
        }, 10_000)
      }),
    ])
    clearTimeout(timeoutId)
  }
  if (timedOut) signalProcessTree(server.child, 'SIGKILL')
  server.child.stdout?.destroy()
  server.child.stderr?.destroy()
}

let server
try {
  console.log(`Running CMS runtime checks against disposable ${databaseName}`)
  await runNpm(['--prefix', 'cms', 'run', 'build'])
  await runNpm(['--prefix', 'cms', 'run', 'seed:marketing'])
  await runNpm(['--prefix', 'cms', 'run', 'seed:dashboard'])
  await runNpm(['--prefix', 'cms', 'run', 'verify:m4'])
  await runNpm(['--prefix', 'cms', 'run', 'verify:m5'])

  server = startCms()
  await waitForCms(server)
  for (const verification of ['verify:m1', 'verify:m2', 'verify:m3', 'verify:m6']) {
    await runNpm(['--prefix', 'cms', 'run', verification])
  }
  console.log('Disposable CMS runtime checks passed.')
} catch (error) {
  if (server) console.error(server.output())
  throw error
} finally {
  await stopCms(server)
  for (const suffix of ['', '-shm', '-wal']) {
    await rm(`${databasePath}${suffix}`, { force: true })
  }
}
