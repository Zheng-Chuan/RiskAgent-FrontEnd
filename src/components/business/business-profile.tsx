import { useState } from 'react'
import core from '@/assets/core-v3.json'
import snapshot from '@/assets/workbench.json'
import s from './business-profile.module.css'

const { trial } = snapshot.diagnostics
const { paths, unverified, reading, variants } = snapshot.diagnostics17
const { fileNdcg } = core
const decision = core.acceptance.current
const projects = ['MultiAgent', 'AgenticRAG', 'MixedRAG'] as const
type Project = (typeof projects)[number]
type Metric = (typeof core.profile.current)[Project][number]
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
  const completion = core.profile.current.MultiAgent.find((r) => r.id === 'single_turn')!
  return (
    <section className={s.summary} aria-label="核心指标进度">
      <h3>核心指标 · {decision.passed ? '全部通过' : '尚有 ' + decision.blockers.length + ' 项未达标'}</h3>
      <dl>
        <div>
          <dt>逐项达标</dt>
          <dd>{decision.met} / {decision.required}</dd>
        </div>
        <div>
          <dt>统一门槛</dt>
          <dd>{core.target}%</dd>
        </div>
      </dl>
      <p>12 月 23 日开发集 · 每个项目 5 项，全部计入验收。</p>
      <p>可信工单环境下，原始任务完成率 {percentage(completion)}（{sample(completion)}）。</p>
    </section>
  )
}

export function BusinessProfile() {
  const [project, setProject] = useState<Project>('MultiAgent')
  const rows = core.profile.current[project]
  const prior = core.profile.previous[project]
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
        <span>第十七轮</span>
        <span>12 月 23 日</span>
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
          <>两次均按 45 次执行计算。本次为 12 次任务提供可信工单，另 33 次保持原环境。工单条件变化会影响完成率。意图按标签完全一致计分。</>
        )}
        {project === 'MixedRAG' && (
          <>
            分级排序按 200 题、四路排名计算，相同正文只计一次增益。
            第十六至十七轮的历史对照中，原句证据齐全 {paths.before}/{paths.total} → {paths.after}/{paths.total}。
            {unverified} 题未核实，仍计入分母。
          </>
        )}
        {project === 'AgenticRAG' && (
          <>原题按主证据计算。第十六至十七轮另测 {variants.total} 条等价改写，前五命中 {variants.previous} → {variants.current}。改写结果不计入上表。</>
        )}
      </p>
      {project === 'MixedRAG' && (
        <details className={s.trial}>
          <summary>第十七轮 · 同一候选池内的排序变化</summary>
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
          <span>{(100 * fileNdcg.previous).toFixed(2)}% → {(100 * fileNdcg.current).toFixed(2)}%</span>
          <span>历史诊断 · 不参与验收</span>
        </aside>
      )}
    </section>
  )
}
