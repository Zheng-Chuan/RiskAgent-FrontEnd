import { useState } from 'react'
import data from '@/assets/workbench.json'
import { Icon } from '@/components/base/icon'
import s from '@/pages/platform.module.css'

function label(name: string) {
  return name
    .split('/')
    .pop()!
    .split('::')[0]
    .replace(/\.(md|txt)$/, '')
    .replaceAll('_', ' ')
}

const pages = [...data.pages].sort(
  (a, b) => Number(b.name.startsWith('syntheses')) - Number(a.name.startsWith('syntheses')),
)
export function WikiBrowser({ onTopic }: { onTopic: (topic: string) => void }) {
  const [filter, setFilter] = useState('')
  const [name, setName] = useState('syntheses/market_risk_var_vs_es.md')
  const [chosen, setChosen] = useState('')
  const list = pages.filter((item) =>
    [item.name, label(item.name), ...item.chunks.map((c) => c.id)]
      .join(' ')
      .toLowerCase()
      .includes(filter.trim().toLowerCase()),
  )
  const current = list.find((item) => item.name === name) ?? list[0]
  const sources = [...new Set(current?.chunks.map((chunk) => chunk.id.split('::')[0]) ?? [])]
  const source = sources.includes(chosen) ? chosen : sources[0]
  return (
    <section className={s.card}>
      <div className={s.cardHeading}>
        <h2>
          Wiki 引用追踪 <small>第十二轮 · {list.length} 页</small>
        </h2>
        <label className={s.search}>
          <Icon name="search" size={16} />
          <input
            aria-label="搜索 Wiki"
            placeholder="搜索 Wiki 或原文块"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
        </label>
      </div>
      {!current ? (
        <p className={s.empty}>
          未找到页面。
          <button className={s.text} onClick={() => setFilter('')}>
            重置
          </button>
        </p>
      ) : (
        <div className={s.split}>
          <div className={s.library}>
            {list.map((item) => (
              <button
                key={item.name}
                aria-pressed={item === current}
                onClick={() => {
                  setName(item.name)
                  setChosen('')
                }}
              >
                <Icon name={item.name.startsWith('syntheses') ? 'layers' : 'file'} size={16} />
                {label(item.name)}
              </button>
            ))}
          </div>
          <div className={s.source}>
            <div className={s.cardHeading}>
              <h2>{label(current.name)}</h2>
              <button className={s.text} onClick={() => onTopic(label(current.name))}>
                填入问题
                <Icon name="send" size={14} />
              </button>
            </div>
            <p className={s.note}>
              {current.name} · 引用 {sources.length} 份文档、{current.chunks.length} 个原文块
            </p>
            <div className={s.tree}>
              {sources.map((src) => (
                <button key={src} aria-pressed={source === src} onClick={() => setChosen(src)}>
                  <Icon name="file" size={16} />
                  {label(src)}
                </button>
              ))}
            </div>
            {current.chunks
              .filter((chunk) => chunk.id.split('::')[0] === source)
              .map((chunk) => (
                <div key={chunk.id} className={s.chunk}>
                  <code>{chunk.id}</code>
                  <span>{chunk.edges} 条关系</span>
                </div>
              ))}
            <p className={s.note}>
              关系数来自该原文块在知识图谱中的记录。Wiki 引用原文块，不代表页面认可其中的每条关系。
            </p>
          </div>
        </div>
      )}
    </section>
  )
}
