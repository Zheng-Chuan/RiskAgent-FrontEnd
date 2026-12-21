import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { AppShell } from '@/components/layout/app-shell'
import { Icon } from '@/components/base/icon'
import { WikiBrowser } from '@/components/business/wiki-browser'
import { queryService } from '@/api/research'
import type { Answer, QueryMode } from '@/types/research'
import s from './platform.module.css'

const examples = [
  '交易对手信用风险如何计量？请标明来源和适用范围。',
  '如何区分市场风险和信用风险？请分别列出依据。',
  '比较两期资本充足率时，需要核对哪些表头和单位？',
]
export function ResearchPage({ graph }: { graph: boolean }) {
  const initial = useLocation().state?.question
  const [question, setQuestion] = useState(typeof initial === 'string' ? initial : '')
  const [mode, setMode] = useState<QueryMode>(graph ? 'graph' : 'ask')
  const [depth, setDepth] = useState(2)
  const [key, setKey] = useState('')
  const [result, setResult] = useState<{ question: string; answers: Answer[] } | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const controller = useRef<AbortController | null>(null)
  const input = useRef<HTMLTextAreaElement>(null)
  useEffect(() => () => controller.current?.abort(), [])
  function fill(text: string) {
    if (busy) return
    setQuestion(text)
    input.current?.focus()
  }
  async function submit() {
    const q = question.trim()
    if (!q || controller.current) return
    const request = new AbortController()
    controller.current = request
    setError('')
    setResult(null)
    setBusy(true)
    try {
      const answers = await queryService(q, mode, depth, key.trim(), request.signal)
      if (!request.signal.aborted) setResult({ question: q, answers })
    } catch (err) {
      setError(
        request.signal.aborted
          ? '已停止等待，服务端可能仍在处理。'
          : err instanceof Error && !(err instanceof TypeError)
            ? err.message
            : '无法连接服务，请检查代理和网络。',
      )
    } finally {
      controller.current = null
      setBusy(false)
    }
  }
  return (
    <AppShell
      headline={graph ? '知识推理' : '文档问答'}
      subline={
        graph
          ? '比较图谱多跳检索和 LLM Wiki 引导的回答，核对两路引用。'
          : '检查回答能否追溯到文档、页码和原文片段。'
      }
      actions={
        <>
          <a
            className={s.secondary}
            href={graph ? '/tools/graph/' : '/tools/agentic/'}
            target="_blank"
            rel="noreferrer"
          >
            <Icon name={graph ? 'graph' : 'ask'} size={16} />
            {graph ? '路径与消融' : '多轮与证据'}
            <Icon name="link" size={13} />
          </a>
          <Link className={s.secondary} to={'/eval?project=' + (graph ? 'graph' : 'agent')}>
            <Icon name="chart" size={16} />
            查看评测
          </Link>
        </>
      }
    >
      <section className={s.card}>
        <div className={s.cardHeading}>
          <h2>提出问题</h2>
          <div className={s.tools}>
            {graph && (
              <select
                aria-label="检索模式"
                disabled={busy}
                value={mode}
                onChange={(e) => setMode(e.target.value as QueryMode)}
              >
                <option value="graph">图谱多跳</option>
                <option value="wiki">LLM Wiki</option>
                <option value="compare">图谱与 Wiki 对比</option>
                <option value="adaptive">自适应检索</option>
              </select>
            )}
            {(!graph || mode === 'compare' || mode === 'graph') && (
              <select
                aria-label={graph ? '跳数' : '检索轮次'}
                value={depth}
                disabled={busy}
                onChange={(e) => setDepth(Number(e.target.value))}
              >
                {(graph ? [1, 2, 3] : [1, 2, 3, 4, 5]).map((n) => (
                  <option key={n} value={n}>
                    最多 {n} {graph ? '跳' : '轮'}
                  </option>
                ))}
              </select>
            )}
            <label className={s.search}>
              <Icon name="key" size={15} />
              <input
                type="password"
                aria-label="服务密钥"
                placeholder="服务密钥（按需）"
                autoComplete="off"
                value={key}
                onChange={(e) => setKey(e.target.value)}
              />
            </label>
          </div>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void submit()
          }}
        >
          <textarea
            ref={input}
            value={question}
            disabled={busy}
            onChange={(e) => setQuestion(e.target.value)}
            aria-label="问题"
            placeholder="输入要核实的条款、数值或业务问题…"
            maxLength={1000}
          />
          <div className={s.cardHeading}>
            <span className={s.note}>
              {mode === 'compare'
                ? '将请求两路回答，可能产生两次生成费用。'
                : '提交后调用目标服务，可能产生模型费用。'}
            </span>
            <div className={s.tools}>
              {!busy && question.trim() && (
                <Link to={graph ? '/ask' : '/knowledge'} state={{ question }} className={s.text}>
                  带入{graph ? '文档问答' : '知识推理'}
                  <Icon name="send" size={14} />
                </Link>
              )}
              {busy ? (
                <button
                  type="button"
                  className={s.secondary}
                  onClick={() => controller.current?.abort()}
                >
                  停止等待
                </button>
              ) : (
                <button type="submit" disabled={!question.trim()} className={s.primary}>
                  {mode === 'compare' ? '开始对比' : '提交问题'}
                  <Icon name="send" size={16} />
                </button>
              )}
            </div>
          </div>
        </form>
        {error && (
          <p className={s.error} role="alert">
            {error}
          </p>
        )}
        {busy && (
          <p className={s.note} role="status">
            正在检索证据并生成回答…
          </p>
        )}
      </section>
      {result && (
        <section className={s.card}>
          <div className={s.cardHeading}>
            <h2>回答与引用</h2>
          </div>
          <p>{result.question}</p>
          <div className={s.answers}>
            {result.answers.map((item) => (
              <AnswerPanel key={item.label} answer={item} />
            ))}
          </div>
        </section>
      )}
      {graph ? (
        <WikiBrowser
          onTopic={(topic) => fill('请解释 ' + topic + ' 的主要风险、适用条件和证据来源。')}
        />
      ) : (
        <section className={s.card}>
          <div className={s.cardHeading}>
            <h2>试试这些问题</h2>
            <Link className={s.text} to="/data">
              从资料中选题
              <Icon name="send" size={15} />
            </Link>
          </div>
          {examples.map((q) => (
            <button key={q} className={s.example} disabled={busy} onClick={() => fill(q)}>
              <Icon name="ask" />
              {q}
              <Icon name="arrow" size={14} />
            </button>
          ))}
        </section>
      )}
    </AppShell>
  )
}

function AnswerPanel({ answer }: { answer: Answer }) {
  return (
    <article>
      <div className={s.cardHeading}>
        <h2>{answer.label}</h2>
        <span className={s.badge} data-status={answer.blocked ? 'below_target' : 'unverified'}>
          {answer.blocked ? '未放行' : answer.citations.length + ' 条引用'}
        </span>
      </div>
      {answer.reason && <p className={s.error}>{answer.reason}</p>}
      <p className={s.prose}>{answer.text}</p>
      {answer.runId && <p className={s.note}>请求编号 · {answer.runId}</p>}
      {!answer.citations.length && <p className={s.error}>本次没有返回可核对的引用。</p>}
      {answer.citations.map((cite, i) => (
        <details key={i}>
          <summary>
            {i + 1}. {cite.source || cite.id || '来源未标注'} {cite.location}
          </summary>
          <code>{cite.id}</code>
          <p className={s.prose}>{cite.excerpt || '接口未返回原文片段。'}</p>
        </details>
      ))}
    </article>
  )
}
