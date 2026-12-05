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

export interface GameEvent {
  instanceId: string
  stage: 'prepare' | 'loader' | 'client' | 'libraries' | 'assets' | 'java' | 'starting' | 'running' | 'exited' | 'error' | 'lan'
  done?: number
  total?: number
  message?: string
  code?: number | null
  port?: number
}

const running = new Map<string, ChildProcess>()
const controllers = new Map<string, AbortController>()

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
  const child = running.get(id)
  if (!child) return
  if (process.platform === 'win32') child.kill()
  else child.kill('SIGTERM')
}

export function cancelLaunch(id: string): void {
  controllers.get(id)?.abort()
  running.get(id)?.kill()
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

    let gameReady = false
    const { child } = launchGame({
      versionId,
      gameDir: inst.dir,
      javaPath,
      account: creds,
      maxMemoryMb: inst.memoryMb || s.maxMemoryMb,
      extraJvm: inst.jvmArgs.split(/\s+/).filter(Boolean),
      authlibJar,
      quickPlayServer: opts.quickPlayServer,
      onLog: (line) => {
        if (!gameReady) ev({ stage: 'starting', message: line })
        const port = parseLanPort(line)
        if (port) ev({ stage: 'lan', port })
        if (/Backend library|Sound engine started|Minecraft .* started|GLFW.*initialized|Setting user:/i.test(line)) {
          gameReady = true
          ev({ stage: 'running', message: line })
        }
      }
    })
    running.set(instanceId, child)
    ev({ stage: 'running' })
    updateInstance(instanceId, { lastPlayed: Date.now() })
    child.on('close', (code) => {
      running.delete(instanceId)
      controllers.delete(instanceId)
      ev({ stage: 'exited', code })
    })
    child.on('error', (err) => {
      running.delete(instanceId)
      ev({ stage: 'error', message: `Не удалось запустить Minecraft: ${err.message}` })
    })
  } catch (e: any) {
    controllers.delete(instanceId)
    ev({ stage: 'error', message: e?.message || String(e) })
  }
}
