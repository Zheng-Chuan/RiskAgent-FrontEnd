import type snapshot from '@/assets/core-v3.json'

export const projects = ['MultiAgent', 'AgenticRAG', 'MixedRAG'] as const
export type Project = (typeof projects)[number]
type Metric = (typeof snapshot.profile.current)[Project][number]

const formatter = new Intl.NumberFormat('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

function rate(row: Metric) {
  if ('value' in row && row.value !== undefined) return 100 * row.value
  if ('count' in row && row.count !== undefined && row.total) return (100 * row.count) / row.total
  throw Error('核心指标数据缺失')
}

export function measurement(row: Metric) {
  return {
    percent: formatter.format(rate(row)) + '%',
    sample: 'value' in row ? row.observations + ' 份' : row.count + ' / ' + row.total,
  }
}

// Pair by project and metric ID. RiskEval supplies the decision on the unrounded value.
export function comparisons(profile: typeof snapshot.profile, project: Project) {
  const earlier = profile.previous[project]
  const latest = profile.current[project]
  const prior = new Map(earlier.map((row) => [row.id, row]))
  if (prior.size !== earlier.length || prior.size !== latest.length) throw Error('核心指标集合不一致')
  return latest.map((row) => {
    const previous = prior.get(row.id)
    if (!previous) throw Error('核心指标无法配对 · ' + row.id)
    prior.delete(row.id)
    const delta = rate(row) - rate(previous)
    return {
      id: row.id,
      label: row.label,
      target: row.target,
      passed: row.status === 'pass',
      before: measurement(previous),
      after: measurement(row),
      change: delta ? (delta > 0 ? '+' : '') + delta.toFixed(2) : '持平',
      direction: delta > 0 ? 'up' : delta < 0 ? 'down' : 'same',
    }
  })
}
