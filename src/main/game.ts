import { ChildProcess } from 'child_process'
import { credentialsFor } from './accounts'
import { getInstance, updateInstance } from './core/instances'
import { launchGame } from './core/launch'
import { resolveJava } from './core/java'
import { installLoader } from './core/loaders'
import { ensureGameFiles } from './core/versions'
import { ensureAuthlib } from './skins/authlib'
import { startSkinServer } from './skins/server'
import { skinProfiles } from './accounts'
import { Settings } from './store'
import { join } from 'path'
import { existsSync, copyFileSync } from 'fs'

export interface GameEvent {
  instanceId: string
  stage: 'prepare' | 'loader' | 'client' | 'libraries' | 'assets' | 'java' | 'starting' | 'running' | 'exited' | 'error' | 'lan'
  done?: number
  total?: number
  message?: string
  code?: number | null
  port?: number
  log?: string
}

const running = new Map<string, ChildProcess>()
const controllers = new Map<string, AbortController>()
const launchTimers = new Map<string, ReturnType<typeof setTimeout>>()
const stopping = new Set<string>()

export function parseLanPort(line: string): number | undefined {
  // 1.20.x uses "Started serving on port ..." when the integrated server
  // is opened to LAN. Newer clients use "Local game hosted on port ...".
  // Keep the accepted phrases explicit: a random player/server port must not
  // create a friends room.
  const m = line.match(/(?:local game hosted on port|sharing server on port|opened server to lan on port|open.*lan.*port|started serving on port|начат.*обслужив.*порт|открыт.*сет.*порт|локальн.*игр.*порт).{0,20}?(\d{4,5})/i)
    || line.match(/(?:port|порт)[^0-9]{0,8}(\d{4,5}).{0,60}?(?:local|lan|локальн|сети|serving)/i)
  const port = m ? Number(m[1]) : 0
  return port >= 1024 && port <= 65535 ? port : undefined
}

export const isRunning = (id: string): boolean => running.has(id)

export function stopGame(id: string): void {
  launchTimers.get(id) && clearTimeout(launchTimers.get(id))
  launchTimers.delete(id)
  const child = running.get(id)
  if (!child) return
  stopping.add(id)
  if (process.platform === 'win32') child.kill()
  else {
    // Minecraft is launched as a detached process group. Stop the game and
    // its JVM children, but never the launcher itself.
    try { process.kill(-child.pid!, 'SIGTERM') } catch { child.kill('SIGTERM') }
  }
}

export function cancelLaunch(id: string): void {
  launchTimers.get(id) && clearTimeout(launchTimers.get(id))
  launchTimers.delete(id)
  controllers.get(id)?.abort()
  stopping.add(id)
  const child = running.get(id)
  if (child) {
    try { process.platform === 'win32' ? child.kill() : process.kill(-child.pid!, 'SIGTERM') } catch { child.kill() }
  }
}

export async function startGame(
  instanceId: string,
  accountId: string,
  s: Settings,
  emit: (e: GameEvent) => void,
  opts: { quickPlayServer?: string } = {}
): Promise<void> {
  if (running.has(instanceId)) throw new Error('ALREADY_RUNNING')
  const inst = getInstance(instanceId)
  if (!inst) throw new Error('INSTANCE_NOT_FOUND')
  const ac = new AbortController()
  controllers.set(instanceId, ac)
  const ev = (e: Omit<GameEvent, 'instanceId'>): void => emit({ instanceId, ...e })
  const preparationTimer = setTimeout(() => {
    if (!running.has(instanceId) && controllers.has(instanceId)) {
      ev({ stage: 'error', message: 'Запуск превысил лимит времени (3 минуты). Проверьте интернет и вкладку «Логи».' })
      ac.abort()
    }
  }, 180_000)

  try {
    ev({ stage: 'prepare' })
    await startSkinServer(skinProfiles)

    let versionId = inst.versionId
    if (!versionId) {
      ev({ stage: 'loader' })
      versionId = await installLoader(inst.type, inst.mcVersion, inst.loaderVersion, s.downloadThreads, (m) => ev({ stage: 'loader', message: m }))
      updateInstance(instanceId, { versionId })
    }

    const vj = await ensureGameFiles(versionId, s.downloadThreads, (stage, done, total) => ev({ stage: stage as any, done, total }), ac.signal)

    ev({ stage: 'java' })
    const javaPath = await resolveJava(vj, inst.javaPath || s.javaPath, s.downloadThreads, (done, total) => ev({ stage: 'java', done, total }))

    const creds = await credentialsFor(accountId)
    const authlibJar = creds.authlibUrl ? await ensureAuthlib() : undefined

    if (ac.signal.aborted) throw new Error('aborted')
    ev({ stage: 'starting' })

    // Keep a per-instance icon next to the game directory. This is useful to
    // desktop integrations and gives Minecraft-side launch wrappers a stable
    // icon matching the selected build.
    const launcherIcon = join(__dirname, '../../build/icon.png')
    const instanceIcon = join(inst.dir, 'icon.png')
    if (!existsSync(instanceIcon) && existsSync(launcherIcon)) {
      try { copyFileSync(launcherIcon, instanceIcon) } catch { /* optional */ }
    }

    let gameReady = false
    const { child } = launchGame({
      versionId,
      gameDir: inst.dir,
      javaPath,
      account: creds,
      maxMemoryMb: inst.memoryMb || s.maxMemoryMb,
      authlibJar,
      quickPlayServer: opts.quickPlayServer,
      // Minecraft's GLFW title/icon support is loader/version dependent. The
      // instance icon is still exposed as a stable file for launchers/mods
      // and is passed through the standard JVM icon property when supported.
      extraJvm: [
        ...inst.jvmArgs.split(/\s+/).filter(Boolean),
        ...(existsSync(join(inst.dir, 'icon.png')) ? [`-Dhust.instance.icon=${join(inst.dir, 'icon.png')}`] : [])
      ],
      onLog: (line) => {
        // Forward every line to the launch dialog, not only the last status.
        ev({ stage: gameReady ? 'running' : 'starting', message: line, log: line })
        const port = parseLanPort(line)
        if (port) ev({ stage: 'lan', port })
        if (/Backend library|Sound engine started|OpenGL (?:Vendor|Renderer|Version)|Created window|Minecraft .* started|GLFW.*(?:window|created)|LWJGL.*initialized|Setting user:/i.test(line)) {
          gameReady = true
          ev({ stage: 'running', message: line })
        }
      }
    })
    running.set(instanceId, child)
    // Do not announce "running" merely because Java was spawned. Minecraft
    // can exit immediately (for example after a native LWJGL error). The
    // onLog handler emits running only after the client reports a real backend
    // or window initialization line.
    updateInstance(instanceId, { lastPlayed: Date.now() })
    launchTimers.set(instanceId, setTimeout(() => {
      if (running.has(instanceId)) {
        ev({ stage: 'error', message: 'Minecraft не показал окно за 90 секунд. Откройте вкладку «Логи» для подробностей.' })
        stopGame(instanceId)
      }
    }, 90_000))
    child.on('close', (code) => {
      clearTimeout(preparationTimer)
      const timer = launchTimers.get(instanceId)
      if (timer) clearTimeout(timer)
      launchTimers.delete(instanceId)
      running.delete(instanceId)
      controllers.delete(instanceId)
      const wasStopped = stopping.delete(instanceId)
      if (wasStopped || code === 0 || code === null) ev({ stage: 'exited', code })
      else ev({ stage: 'error', code, message: `Minecraft завершился с кодом ${code}. Откройте вкладку «Логи» для подробностей.` })
    })
    child.on('error', (err) => {
      clearTimeout(preparationTimer)
      const timer = launchTimers.get(instanceId)
      if (timer) clearTimeout(timer)
      launchTimers.delete(instanceId)
      stopping.delete(instanceId)
      running.delete(instanceId)
      ev({ stage: 'error', message: `Не удалось запустить Minecraft: ${err.message}` })
    })
  } catch (e: any) {
    clearTimeout(preparationTimer)
    const timer = launchTimers.get(instanceId)
    if (timer) clearTimeout(timer)
    launchTimers.delete(instanceId)
    controllers.delete(instanceId)
    ev({ stage: 'error', message: e?.message || String(e) })
  }
}
