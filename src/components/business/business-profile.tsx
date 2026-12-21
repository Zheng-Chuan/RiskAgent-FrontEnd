import { useState } from 'react'
import core from '@/assets/acceptance.json'
import snapshot from '@/assets/workbench.json'
import s from './business-profile.module.css'

const { trial } = snapshot.diagnostics
const { turns, paths, unverified, reading, variants } = snapshot.diagnostics17
const { fileNdcg } = core
const decision = core.acceptance.r17
const projects = ['MultiAgent', 'AgenticRAG', 'MixedRAG'] as const
type Project = (typeof projects)[number]
type Metric = (typeof core.profile.r17)[Project][number]
function rate(row: Metric) {
  if ('value' in row && row.value !== undefined) return 100 * row.value
  if ('count' in row && row.count !== undefined && row.total) return (100 * row.count) / row.total
  throw Error('核心指标数据缺失')
}
const formatter = new Intl.NumberFormat('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const percentage = (row: Metric) => formatter.format(rate(row)) + '%'
const sample = (row: Metric) =>
  'value' in row ? row.observations + ' 份' : row.count + ' / ' + row.total

export function CoreSummary() {
  const tracked = core.profile.r17.MultiAgent.find((r) => 'MultiAgent.' + r.id === decision.tracked)!
  return (
    <section className={s.summary} aria-label="核心指标进度">
      <h3>核心指标 · {decision.passed ? '全部必达项通过' : '尚有 ' + decision.blockers.length + ' 项未达标'}</h3>
      <dl>
        <div>
          <dt>通过各自门槛</dt>
          <dd>{decision.met} / {decision.required}</dd>
        </div>
        <div>
          <dt>达到 90% 底线</dt>
          <dd>{decision.at_least_90} / {decision.required}</dd>
        </div>
      </dl>
      <p>14 项须逐项通过。原有 95%、97% 和 100% 门槛保留。</p>
      <p>真实任务完成率 {percentage(tracked)}（{sample(tracked)}），单独跟踪。</p>
    </section>
  )
}

export function BusinessProfile() {
  const [project, setProject] = useState<Project>('MultiAgent')
  const rows = core.profile.r17[project]
  const prior = core.profile.r16[project]
  const { met, required } = decision.projects[project]
  return (
    <section className={s.panel} aria-label="核心业务指标">
      <div className={s.heading}>
        <h2>核心业务指标 <span className={s.tally}>{met} / {required} 项达标</span></h2>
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
        <span>第十六轮</span>
        <span>第十七轮</span>
        <span>百分点</span>
      </div>
      <ul aria-live="polite">
        {rows.map((row, index) => {
          const tracked = project + '.' + row.id === decision.tracked
          const previous = prior[index]
          const delta = rate(row) - rate(previous)
          const direction = delta > 0 ? 'up' : delta < 0 ? 'down' : 'same'
          return (
            <li key={row.id}>
              <div>
                <span>{tracked ? '真实任务完成率' : row.label}</span>
                {tracked ? (
                  <small>单独跟踪 · 不计入验收</small>
                ) : (
                  <small data-pass={row.status === 'pass'}>
                    目标 {row.target}% · {row.status === 'pass' ? '达标' : '未达标'}
                  </small>
                )}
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
          <>首轮按全部 45 次计算。另测原任务续办，{turns.writes} 次写入、{turns.requests} 次仅申请。独立裁判通过 {turns.joint}/{turns.eligible}，不计入首轮完成。</>
        )}
        {project === 'MixedRAG' && (
          <>
            分级排序按 200 题、四路排名计算，相同正文只计一次增益。
            原句证据齐全 {paths.before}/{paths.total} → {paths.after}/{paths.total}。
            {unverified} 题未核实，仍计入分母。
          </>
        )}
        {project === 'AgenticRAG' && (
          <>原题按主证据计算。另测 {variants.total} 条等价改写，前五命中 {variants.previous} → {variants.current}。改写结果不计入上表。</>
        )}
      </p>
      {project === 'MixedRAG' && (
        <details className={s.trial}>
          <summary>同一候选池内的排序变化</summary>
          <p>
            800 份排名按同一套标注核算。选证前 {(reading.before * 100).toFixed(2)}%，
            选证后 {(reading.after * 100).toFixed(2)}%。其中 {reading.better} 份提高、
            {reading.worse} 份下降、{reading.unchanged} 份持平。此对照只衡量排序变化。
          </p>
        </details>
      )}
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
          <span>{(100 * fileNdcg.r16).toFixed(2)}% → {(100 * fileNdcg.r17).toFixed(2)}%</span>
          <span>历史诊断 · 不参与验收</span>
        </aside>
      )}
    </section>
  )
}
