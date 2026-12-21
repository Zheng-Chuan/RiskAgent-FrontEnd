import { useState } from 'react'
import { Link } from 'react-router'
import { Icon } from '@/components/base/icon'
import { AppShell } from '@/components/layout/app-shell'
import { ReportInput } from '@/components/business/report-input'
import { catalogSummary } from '@/utils/quality'
import type { Catalog } from '@/types/quality'
import data from '@/assets/workbench.json'
import s from './platform.module.css'

const names: Record<string, string> = {
  'corporate-spreads': '企业信用利差',
  'credit-cycle': '信用周期',
  'money-market': '货币市场',
  'time-preference': '时间偏好',
  'compound-interest': '复利',
  'project-and-portfolio': '项目与资产组合',
  'model-controls': '模型治理',
  'trading-capacity': '交易容量',
  'debt-and-equity': '债务与权益',
  'trade-settlement': '交易结算',
  'derivative-models': '衍生品定价模型',
  'market-capital': '市场风险资本',
  'off-balance': '表外业务',
  'valuation-bases': '估值基础',
}
const notes = data.notes.map((row) => {
  const topic = row.chunk_id.split('/')[1].split('.')[0]
  return { ...row, topic, title: names[topic] ?? topic }
})
const { retained, restored, both_reject, disagree, no_anchored_proposal } = data.outcomes
const isolated = both_reject + disagree + no_anchored_proposal
const buckets = [
  ['保留', retained, '#07896e'],
  ['复核恢复', restored, '#60c8ac'],
  ['双票否决', both_reject, '#e39754'],
  ['意见分歧', disagree, '#f6c890'],
  ['缺少定位', no_anchored_proposal, '#a2b3c6'],
] as const

export function DataPage() {
  const [catalog, setCatalog] = useState<Catalog | null>(null)
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState(notes[0].topic)
  const results = notes.filter((row) =>
    [row.title, row.topic, row.text, ...row.provenance]
      .join(' ')
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  )
  const active = results.find((row) => row.topic === selected) ?? results[0]
  return (
    <AppShell
      headline="语料治理"
      subline={'第十二轮知识快照 · 版本 ' + data.release.slice(0, 12)}
      actions={
        <>
          <ReportInput title="导入目录摘要" onImport={(raw) => setCatalog(catalogSummary(raw))} />
          <Link to="/eval?project=quality" className={s.primary}>
            查看质量指标
            <Icon name="send" size={16} />
          </Link>
        </>
      }
    >
      {catalog && (
        <section className={s.card}>
          <div className={s.cardHeading}>
            <h2>本地目录核对</h2>
            <button className={s.text} onClick={() => setCatalog(null)}>
              移除摘要
            </button>
          </div>
          <p className={s.note}>导入快照 {catalog.snapshot_id} · 与下方第十二轮快照分开统计</p>
          <p>
            AgenticRAG {catalog.agentic} 份 · MixedRAG {catalog.graph} 份 · 去重后{' '}
            {catalog.distinct_content} 份 · 跨库同内容 {catalog.same_bytes_both} 份
          </p>
          <details>
            <summary>同名异文 {catalog.path_conflicts.length} 处</summary>
            {catalog.path_conflicts.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </details>
        </section>
      )}
      <div className={s.overview}>
        <section className={s.card}>
          <div className={s.cardHeading}>
            <h2>图谱语料</h2>
            <Link to="/knowledge" className={s.text}>
              查 Wiki 引用
              <Icon name="send" size={16} />
            </Link>
          </div>
          <div className={s.stats}>
            {[
              [data.sources, '来源文档'],
              [data.chunks, '原文块'],
              [data.edges, '可用关系'],
              [data.pages.length, 'Wiki 页面'],
            ].map(([n, label]) => (
              <div key={label}>
                <span>{label}</span>
                <strong>{n.toLocaleString('en-US')}</strong>
              </div>
            ))}
          </div>
        </section>
        <section className={s.card}>
          <div className={s.cardHeading}>
            <h2>关系审核</h2>
            <span className={s.note}>共 {(isolated + data.edges).toLocaleString()} 条</span>
          </div>
          <div className={s.progress}>
            {buckets.map(([name, n, color]) => (
              <i key={name} style={{ background: color, flex: n }} />
            ))}
          </div>
          <div className={s.bucket}>
            {buckets.map(([name, n, color]) => (
              <span key={name}>
                <i style={{ background: color }} />
                {name} <strong>{n.toLocaleString()}</strong>
              </span>
            ))}
          </div>
          <p className={s.note}>
            保留和复核恢复的关系进入图谱。其余 {isolated.toLocaleString()} 条隔离，保留复核记录。
          </p>
        </section>
      </div>
      <section className={s.card}>
        <div className={s.cardHeading}>
          <h2>
            补充资料{' '}
            <small>
              {results.length} / {notes.length}
            </small>
          </h2>
          <label className={s.search}>
            <Icon name="search" size={16} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索主题、正文或来源"
              aria-label="搜索资料"
            />
          </label>
        </div>
        {active ? (
          <div className={s.split}>
            <div className={s.library}>
              {results.map((note) => (
                <button
                  key={note.topic}
                  aria-pressed={active.topic === note.topic}
                  onClick={() => setSelected(note.topic)}
                >
                  <Icon name="file" size={16} />
                  {note.title}
                  <small>{note.provenance.length} 个来源</small>
                </button>
              ))}
            </div>
            <article className={s.source}>
              <div className={s.cardHeading}>
                <h2>{active.title}</h2>
                <span className={s.badge}>公开资料摘要</span>
              </div>
              <p lang="en">{active.text}</p>
              <details>
                <summary>核对来源与内容摘要</summary>
                <code>{active.chunk_id}</code>
                <p className={s.note}>SHA-256 · {active.sha256}</p>
              </details>
              <div className={s.links}>
                {active.provenance.map((url) => (
                  <a href={url} key={url} title={url} target="_blank" rel="noreferrer">
                    <Icon name="link" size={14} />
                    {new URL(url).hostname}
                  </a>
                ))}
              </div>
              <p className={s.note}>将主题带入问答。只填入问题，检索结果以目标服务的实际索引为准。</p>
              <div className={s.tools}>
                {[
                  ['/ask', '文档问答'],
                  ['/knowledge', '知识推理'],
                ].map(([path, label]) => (
                  <Link
                    className={s.secondary}
                    key={path}
                    to={path}
                    state={{
                      question:
                        '请解释' +
                        active.title +
                        '（' +
                        active.topic.replaceAll('-', ' ') +
                        '）的含义、适用范围和风险，并列出证据。',
                    }}
                  >
                    {label}
                    <Icon name="send" size={15} />
                  </Link>
                ))}
              </div>
            </article>
          </div>
        ) : (
          <p className={s.empty}>
            没有匹配的资料。
            <button className={s.text} onClick={() => setQuery('')}>
              清除搜索
            </button>
          </p>
        )}
      </section>
    </AppShell>
  )
}
