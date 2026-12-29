/**
 * Gaia archive TAP access, shared by the fetch scripts.
 *
 * Async jobs only: the synchronous endpoint rejects work whenever its queue
 * is full, which after a data release is most of the time.
 */

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const TAP = 'https://gea.esac.esa.int/tap-server'
const POLL_MS = 3000

/** Session cookie if ~/.gaia-credentials holds GAIA_USER and GAIA_PASS. */
export async function login(): Promise<string | undefined> {
  const file = path.join(os.homedir(), '.gaia-credentials')
  if (!fs.existsSync(file)) return undefined

  const env = Object.fromEntries(
    fs.readFileSync(file, 'utf8').split('\n')
      .map((line) => line.match(/^\s*(\w+)\s*=\s*(.*?)\s*$/))
      .filter((m): m is RegExpMatchArray => m !== null)
      .map((m) => [m[1], m[2]]),
  )
  if (!env.GAIA_USER || !env.GAIA_PASS) {
    throw new Error(`${file} must define GAIA_USER and GAIA_PASS`)
  }

  const response = await fetch(`${TAP}/login`, {
    method: 'POST',
    body: new URLSearchParams({ username: env.GAIA_USER, password: env.GAIA_PASS }),
    redirect: 'manual',
  })
  const cookie = response.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ')
  if (!response.ok || !cookie.includes('JSESSIONID')) {
    throw new Error(`Gaia archive login failed: HTTP ${response.status}`)
  }
  return cookie
}

export async function runJob(query: string, cookie: string | undefined, firstColumn: string): Promise<Buffer> {
  const headers: Record<string, string> = cookie ? { cookie } : {}

  const submitted = await fetch(`${TAP}/tap/async`, {
    method: 'POST',
    headers,
    body: new URLSearchParams({ REQUEST: 'doQuery', LANG: 'ADQL', FORMAT: 'csv', PHASE: 'RUN', QUERY: query }),
    redirect: 'manual',
  })
  const job = submitted.headers.get('location')
  if (!job) throw new Error(`submit rejected: HTTP ${submitted.status}`)

  for (;;) {
    await new Promise((resolve) => setTimeout(resolve, POLL_MS))
    const phase = (await (await fetch(`${job}/phase`, { headers })).text()).trim()
    if (phase === 'COMPLETED') break
    if (phase === 'ERROR' || phase === 'ABORTED') {
      const detail = await (await fetch(job, { headers })).text()
      const message = detail.match(/<uws:message>([\s\S]*?)<\/uws:message>/)?.[1]?.trim()
      throw new Error(`job ${phase}: ${message ?? job}`)
    }
  }

  const result = await fetch(`${job}/results/result`, { headers })
  if (!result.ok) throw new Error(`result download: HTTP ${result.status}`)
  const body = Buffer.from(await result.arrayBuffer())
  if (!body.subarray(0, 64).toString().startsWith(firstColumn)) {
    throw new Error(`result is not the expected CSV: ${body.subarray(0, 120).toString()}`)
  }
  return body
}
