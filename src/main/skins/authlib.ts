import { join } from 'path'
import { existsSync } from 'fs'
import { P } from '../paths'
import { downloadFile, getJson } from '../net'

const LATEST = 'https://authlib-injector.yushi.moe/artifact/latest.json'
const FALLBACK = 'https://github.com/yushijinhun/authlib-injector/releases/latest/download/authlib-injector.jar'

/** Returns the path to authlib-injector.jar, downloading it on first use. */
export async function ensureAuthlib(): Promise<string> {
  const dir = join(P.tools(), 'authlib')
  try {
    const meta = await getJson<{ version: string; download_url: string; checksums?: { sha256?: string } }>(LATEST)
    const dest = join(dir, `authlib-injector-${meta.version}.jar`)
    if (existsSync(dest)) return dest
    await downloadFile({ url: meta.download_url, dest })
    return dest
  } catch (e) {
    const any = join(dir, 'authlib-injector.jar')
    if (existsSync(any)) return any
    await downloadFile({ url: FALLBACK, dest: any })
    return any
  }
}
