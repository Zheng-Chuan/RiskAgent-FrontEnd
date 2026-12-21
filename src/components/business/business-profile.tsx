import { useState } from 'react'
import snapshot from '@/assets/workbench.json'
import s from './business-profile.module.css'

const { turns, paths, unverified, fileNdcg, trial } = snapshot.diagnostics
const projects = ['MultiAgent', 'AgenticRAG', 'MixedRAG'] as const
type Project = (typeof projects)[number]
type Metric = (typeof snapshot.profile.r15)[Project][number]
function rate(row: Metric) {
  if ('value' in row && row.value !== undefined) return 100 * row.value
  if ('count' in row && row.count !== undefined && row.total) return (100 * row.count) / row.total
  throw Error('核心指标数据缺失')
}
const percentage = (row: Metric) => rate(row).toFixed(2) + '%'
const sample = (row: Metric) =>
  'value' in row ? row.observations + ' 份' : row.count + ' / ' + row.total

export function CoreSummary() {
  const all = Object.values(snapshot.profile.r15).flat()
  const floor = all.filter((metric) => rate(metric) >= 90).length
  const met = all.filter((metric) => metric.status === 'pass').length
  return (
    <section className={s.summary} aria-label="核心指标进度">
      <h3>三项业务 · 核心指标</h3>
      <dl>
        <div>
          <dt>达到 90%</dt>
          <dd>{floor} / {all.length}</dd>
        </div>
        <div>
          <dt>达到各项目标</dt>
          <dd>{met} / {all.length}</dd>
        </div>
      </dl>
      <p>部分指标要求 95% 或更高，验收仍按各项目标判定。</p>
    </section>
  )
}

export function BusinessProfile() {
  const [project, setProject] = useState<Project>('MultiAgent')
  const rows = snapshot.profile.r15[project]
  const prior = snapshot.profile.r14[project]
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
        <span>第十四轮</span>
        <span>第十五轮</span>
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
      <p className={s.note} aria-live="polite">
        {project === 'MultiAgent' && (
          <>另测原任务续办，{turns.writes} 次写入、{turns.requests} 次仅申请。独立裁判通过 {turns.joint}/{turns.eligible}，不计入首轮完成。</>
        )}
        {project === 'MixedRAG' && (
          <>
            分级排序按 200 题、四路排名计算，相同正文只计一次增益。
            原句证据齐全从 {paths.before}/{paths.total} 升至 {paths.after}/{paths.total}。
            {unverified} 题未核实，仍计入分母。
          </>
        )}
        {project === 'AgenticRAG' && (
          <>前五命中按原主证据计算。替代来源可支持回答，仍可能漏掉主证据。</>
        )}
      </p>
      {project === 'MixedRAG' && (
        <details className={s.trial}>
          <summary>第十六轮 · 排名回放 {(100 * trial.value).toFixed(2)}%</summary>
          <p>
            固定第十五轮候选池，按原重排顺序去重并补位。重复位置由 {trial.priorDuplicates} 个降至{' '}
            {trial.duplicates} 个，{trial.empty} 个空位计零。必要原句齐全 {trial.visible}/{paths.total}，
            新增 {trial.gain} 份、丢失 {trial.loss} 份。未重新生成回答，未计入上表。
          </p>
        </details>
      )}
      {project === 'MixedRAG' && (
        <aside className={s.history} aria-label="历史诊断">
          <span>文件级 nDCG@10</span>
          <span>{(100 * fileNdcg.r14).toFixed(2)}% → {(100 * fileNdcg.r15).toFixed(2)}%</span>
          <span>历史诊断 · 不参与验收</span>
        </aside>
      )}
    </section>
  )
}
