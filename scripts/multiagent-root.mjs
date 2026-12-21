import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export function multiAgentRoot() {
  if (process.env.RISKAGENT_BACKEND_ROOT) return path.resolve(process.env.RISKAGENT_BACKEND_ROOT)
  const parent = fileURLToPath(new URL('../../', import.meta.url))
  const current = path.join(parent, 'MultiAgent')
  const previous = path.join(parent, 'RiskAgent-BackEnd')
  return existsSync(current) || !existsSync(previous) ? current : previous
}
