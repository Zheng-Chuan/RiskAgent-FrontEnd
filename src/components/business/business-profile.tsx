import { useState } from 'react'
import snapshot from '@/assets/workbench.json'
import s from './business-profile.module.css'

const projects = ['MultiAgent', 'AgenticRAG', 'MixedRAG'] as const
type Project = (typeof projects)[number]
type Metric = (typeof snapshot.profile.r14)[Project][number]
function rate(row: Metric) {
  if ('value' in row && row.value !== undefined) return 100 * row.value
  if ('count' in row && row.count !== undefined && row.total) return (100 * row.count) / row.total
  throw Error('核心指标数据缺失')
}
const percentage = (row: Metric) => rate(row).toFixed(2) + '%'
const sample = (row: Metric) =>
  'value' in row ? row.observations + ' 份' : row.count + ' / ' + row.total

export function BusinessProfile() {
  const [project, setProject] = useState<Project>('MultiAgent')
  const rows = snapshot.profile.r14[project]
  const prior = snapshot.profile.r13[project]
  return (
    <section className={s.panel} aria-label="核心业务指标">
      <div className={s.heading}>
        <h2>核心业务指标</h2>
        <div className={s.projects} role="group" aria-label="业务项目">
          {projects.map((name) => (
            <button key={name} aria-pressed={project === name} onClick={() => setProject(name)}>
              {name}
            </button>
          ))}
        </div>
      </div>
      <div className={s.columns} aria-hidden="true">
        <span>指标与目标</span>
        <span>第十三轮</span>
        <span>第十四轮</span>
        <span>百分点</span>
      </div>
      <ul aria-live="polite">
        {rows.map((row, index) => {
          const previous = prior[index]
          const delta = rate(row) - rate(previous)
          const direction = delta > 0 ? 'up' : delta < 0 ? 'down' : 'same'
          return (
            <li key={row.id}>
              <div>
                <span>{row.label}</span>
                <small data-pass={row.status === 'pass'}>
                  目标 {row.target}% · {row.status === 'pass' ? '达标' : '未达标'}
                </small>
              </div>
              <div>
                {percentage(previous)}
                <small>{sample(previous)}</small>
              </div>
              <div>
                <strong>{percentage(row)}</strong>
                <small>{sample(row)}</small>
              </div>
              <span data-change={direction}>
                {delta ? (delta > 0 ? '+' : '') + delta.toFixed(2) : '持平'}
              </span>
            </li>
          )
        })}
      </ul>
      <p>每个项目单列五项。下方 44 项验收保留原门槛。</p>
    </section>
  )
}
