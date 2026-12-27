import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import snapshot from '@/assets/workbench.json'
import { Icon } from '@/components/base/icon'
import { BusinessProfile, CoreSummary } from '@/components/business/business-profile'
import { ReportInput } from '@/components/business/report-input'
import { AppShell } from '@/components/layout/app-shell'
import { LABELS, PROJECTS, projectOf, readReport, score, percent, delta } from '@/utils/quality'
import type { Report, Measure } from '@/types/quality'
import s from './platform.module.css'

const latest = readReport({ metrics: snapshot.r17, passed: false }, snapshot.r17)
const prior = readReport({ metrics: snapshot.r16, passed: false }, snapshot.r17)
const statuses = { pass: '达标', below_target: '未达标', unverified: '未验证' }
const highlights = [
  'backend.single_turn',
  'agent.delivered',
  'graph.semantic',
  'graph.fact_support',
  'graph.joint',
]
const priority = [...highlights, 'agent.top5', 'graph.numeric', 'quality.linked', 'quality.other']
const order = [...new Set([...priority, ...Object.keys(latest)])]
const tones = { pass: '#22836a', below_target: '#ce8544', unverified: '#aaa' }

function Change({ value }: { value: number | null }) {
  return (
    <span className={value && value > 0 ? s.up : value && value < 0 ? s.down : s.quiet}>
      {value === null ? '—' : value === 0 ? '持平' : (value > 0 ? '+' : '') + value.toFixed(2)}
    </span>
  )
}
function counts(value: Measure) {
  return value.total ? value.count + ' / ' + value.total : '未验证'
}
function exportRows(ids: string[], rows: Report, before: Report) {
  const content = [
    ['系统', '指标', '标识', '分子', '分母', '目标 (%)', '状态', '缺口', '基线分子', '基线分母'],
    ...ids.map((id) => [
      projectOf(id)[0],
      LABELS[id],
      id,
      rows[id].count,
      rows[id].total,
      rows[id].target,
      statuses[rows[id].status],
      rows[id].gap,
      before[id].count,
      before[id].total,
    ]),
  ]
  const url = URL.createObjectURL(
    new Blob(['\ufeff' + content.map((line) => line.join(',')).join('\r\n')], {
      type: 'text/csv;charset=utf-8',
    }),
  )
  const a = document.createElement('a')
  a.download = 'riskeval-filtered.csv'
  a.href = url
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function EvalPage() {
  const [params, setParams] = useSearchParams()
  const [imported, setImported] = useState<Report | null>(null)
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const [selected, setSelected] = useState('')
  const group = params.get('project') ?? ''
  const rows = imported ?? latest
  const before = imported ? latest : prior
  const base = imported ? '第十七轮' : '第十六轮'
  const keys = Object.keys(statuses) as Array<Measure['status']>
  const summary = keys.map((key) => ({ key, n: order.filter((id) => rows[id].status === key).length }))
  const ids = order.filter(
    (id) =>
      (!group || id.startsWith(group + '.')) &&
      (!status || rows[id].status === status) &&
      (id + LABELS[id] + projectOf(id)[0]).toLowerCase().includes(query.trim().toLowerCase()),
  )
  const n = summary[0].n,
    total = order.length
  const reset = () => {
    setQuery('')
    setStatus('')
    setSelected('')
    setParams({})
  }
  return (
    <AppShell
      headline="评测中心"
      subline={imported
        ? '本地导入 · 对比' + base + '，按各项原始门槛验收。'
        : '12 月 23 日核心指标统一按 90% 验收。44 项发布检查保留第十七轮快照和原门槛。'}
      actions={
        <>
          {imported && (
            <button
              className={s.secondary}
              onClick={() => {
                setImported(null)
                reset()
              }}
            >
              返回快照
            </button>
          )}
          <ReportInput
            title="导入报告"
            onImport={(data) => {
              setImported(readReport(data, latest))
              reset()
            }}
          />
          <button
            className={s.primary}
            disabled={!ids.length}
            onClick={() => exportRows(ids, rows, before)}
          >
            <Icon name="export" size={16} />
            导出明细
          </button>
        </>
      }
    >
      <div className={s.overview}>
        <section className={s.card}>
          <div className={s.cardHeading}>
            <h2>原 44 项验收</h2>
            <span className={s.badge} data-status={n === total ? 'pass' : 'below_target'}>
              {n === total ? '全部通过' : '尚未全部达标'}
            </span>
          </div>
          <div className={s.radial}>
            <div className={s.ring}>
              <svg viewBox="0 0 120 120" aria-hidden="true">
                {summary.map(
                  ({ key, n }, i) =>
                    n > 0 && (
                      <circle
                        key={key}
                        cx="60"
                        cy="60"
                        r="51"
                        fill="none"
                        stroke={tones[key]}
                        strokeWidth="12"
                        pathLength="100"
                        strokeDasharray={`${(100 * n) / total - (n === total ? 0 : 0.7)} 100`}
                        strokeDashoffset={
                          (-100 * summary.slice(0, i).reduce((a, b) => a + b.n, 0)) / total
                        }
                      />
                    ),
                )}
              </svg>
              <div>
                <strong>
                  {n}
                  <small> / {total}</small>
                </strong>
                <span>达标项</span>
              </div>
            </div>
            <div className={s.legend}>
              {summary.map(({ key, n }) => (
                <button
                  key={key}
                  onClick={() => {
                    reset()
                    setStatus(status === key ? '' : key)
                  }}
                  aria-pressed={status === key}
                >
                  <i style={{ background: tones[key] }} />
                  {statuses[key]}
                  <b>{n}</b>
                </button>
              ))}
            </div>
          </div>
          <p className={s.note}>保留原始门槛和单轮任务完成率。未验证项单列。</p>
          {!imported && <CoreSummary />}
        </section>
        {!imported ? <BusinessProfile /> : (
          <section className={s.card}>
            <div className={s.cardHeading}>
              <h2>导入报告重点指标</h2>
              <span className={s.note}>竖线为门槛 · 变化单位为百分点</span>
            </div>
            <div className={s.bars}>
              {highlights.map((id) => (
                <button
                  key={id}
                  onClick={() => {
                    reset()
                    setQuery(id)
                    setSelected(id)
                  }}
                >
                  <span>
                    <small>{projectOf(id)[0]}</small>
                    {LABELS[id]}
                  </span>
                  <span className={s.track}>
                    <i
                      style={{ width: (score(rows[id]) ?? 0) + '%', background: tones[rows[id].status] }}
                    />
                    <b style={{ left: rows[id].target + '%' }} />
                  </span>
                  <strong>{percent(rows[id])}</strong>
                  <Change value={delta(rows[id], before[id])} />
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
      <section className={s.card}>
        <div className={s.cardHeading}>
          <h2>
            指标明细 <small>{ids.length} 项</small>
          </h2>
          <div className={s.tools}>
            <label className={s.search}>
              <Icon name="search" size={16} />
              <input
                aria-label="搜索指标"
                placeholder="搜索指标"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <select
              aria-label="项目"
              value={group}
              onChange={(e) => setParams(e.target.value ? { project: e.target.value } : {})}
            >
              <option value="">全部项目</option>
              {Object.entries(PROJECTS).map(([k, [name]]) => (
                <option key={k} value={k}>
                  {name}
                </option>
              ))}
            </select>
            <select aria-label="验收状态" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">全部状态</option>
              {keys.map((k) => (
                <option key={k} value={k}>
                  {statuses[k]}
                </option>
              ))}
            </select>
            {(status || query || group) && (
              <button className={s.text} onClick={reset}>
                重置
              </button>
            )}
          </div>
        </div>
        <div className={s.tableWrap}>
          <table>
            <thead>
              <tr>
                {['项目 / 指标', '原始计数', '本轮', '门槛', '变化 (百分点)', '状态', '缺口'].map(
                  (col) => (
                    <th key={col}>{col}</th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {ids.map((id) => {
                const v = rows[id],
                  last = before[id],
                  [name, path] = projectOf(id)
                return (
                  <MetricRow
                    key={id}
                    id={id}
                    current={v}
                    previous={last}
                    base={base}
                    name={name}
                    path={path}
                    show={selected === id}
                    toggle={() => setSelected(selected === id ? '' : id)}
                  />
                )
              })}
            </tbody>
          </table>
        </div>
        {!ids.length && (
          <p className={s.empty}>
            没有匹配的指标。
            <button className={s.text} onClick={reset}>
              清除筛选
            </button>
          </p>
        )}
      </section>
    </AppShell>
  )
}

interface RowProps {
  id: string
  current: Measure
  previous: Measure
  base: string
  name: string
  path: string
  show: boolean
  toggle: () => void
}

function MetricRow({ id, current: v, previous: last, base, name, path, show, toggle }: RowProps) {
  return (
    <>
      <tr>
        <td>
          <button className={s.rowName} aria-expanded={show} onClick={toggle}>
            <Icon name="arrow" size={14} />
            <small>{name}</small>
            {LABELS[id]}
          </button>
        </td>
        <td>{counts(v)}</td>
        <td>
          <strong>{percent(v)}</strong>
        </td>
        <td>{v.target}%</td>
        <td>
          <Change value={delta(v, last)} />
        </td>
        <td>
          <span className={s.badge} data-status={v.status}>
            {statuses[v.status]}
          </span>
        </td>
        <td>{v.gap ?? '—'}</td>
      </tr>
      {show && (
        <tr>
          <td colSpan={7} className={s.detail}>
            <div className={s.tools}>
              <code>{id}</code>
              <span>
                {base} {counts(last)} · {percent(last)}
              </span>
              <span>
                {v.gap === undefined
                  ? '缺少独立验收材料'
                  : v.gap
                    ? '按当前分母，还需通过 ' + v.gap + ' 项。'
                    : '达到本项门槛。'}
              </span>
              {v.total && last.total && v.total !== last.total && <strong>两轮分母有变化</strong>}
              {path !== '/eval' && (
                <Link to={path} className={s.text}>
                  打开 {name}
                  <Icon name="send" size={15} />
                </Link>
              )}
            </div>
          </td>
        </tr>
      )}
    </>
  )
}
