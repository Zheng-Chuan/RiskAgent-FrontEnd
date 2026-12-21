import type { Answer, QueryMode } from '@/types/research'
import { isRecord } from '@/utils/quality'

const names = {
  ask: 'AgenticRAG',
  graph: 'GraphRAG',
  wiki: 'LLM Wiki',
  adaptive: '自适应检索',
  compare: '双路对比',
}
const str = (value: unknown) => (typeof value === 'string' ? value : '')
function parse(value: unknown, label: string): Answer {
  if (!isRecord(value)) throw Error('服务返回了无法识别的结果。')
  const blocked = value.status === 'failed' || value.status === 'error'
  const text = str(value.answer)
  if (!text.trim() && !blocked) throw Error('未收到有效回答，请检查服务响应。')
  const reason = isRecord(value.failure_reason)
    ? value.failure_reason
    : isRecord(value.error)
      ? value.error
      : {}
  const evidence = Array.isArray(value.evidence_set) ? value.evidence_set.filter(isRecord) : []
  const citations = Array.isArray(value.citations) ? value.citations.filter(isRecord) : []
  return {
    label,
    text,
    blocked,
    runId: str(value.run_id) || str(value.request_id),
    reason: str(reason.message) || str(reason.reason) || str(reason.code),
    citations: citations.map((row) => {
      const id = str(row.chunk_id)
      const match = id && evidence.find((r) => r.chunk_id === id)
      return {
        id,
        source: str(row.source) || (match ? str(match.source) : ''),
        location: [
          str(row.section_path),
          Number(row.page) > 0 ? '第 ' + Number(row.page) + ' 页' : '',
          Number(row.start_line) > 0 ? '行 ' + Number(row.start_line) : '',
          str(row.retrieval_type),
        ]
          .filter(Boolean)
          .join(' · '),
        excerpt:
          str(row.text) || str(row.snippet) || (match ? str(match.text) || str(match.snippet) : ''),
      }
    }),
  }
}

export async function queryService(
  question: string,
  mode: QueryMode,
  depth: number,
  key: string,
  signal: AbortSignal,
): Promise<Answer[]> {
  const pair = mode === 'compare'
  const path = mode === 'ask' ? '/rag/v1/ask' : pair ? '/graph/v1/compare-wiki' : '/graph/v1/query'
  const body =
    mode === 'ask'
      ? { question, max_rounds: depth }
      : {
          question,
          max_hops: depth,
          top_k: 8,
          ...(!pair && { retrieval_mode: mode, use_graph: mode !== 'wiki' }),
        }
  if (key && !window.isSecureContext) throw Error('请使用 HTTPS 或本机地址后再填写服务密钥。')
  const response = await fetch(path, {
    method: 'POST',
    redirect: 'error',
    credentials: 'omit',
    signal,
    headers: { 'Content-Type': 'application/json', ...(key && { 'X-API-Key': key }) },
    body: JSON.stringify(body),
  })
  if (!response.ok) {
    if (response.status === 401 || response.status === 403)
      throw Error('服务鉴权失败（' + response.status + '），请核对本项目的服务密钥。')
    if (response.status === 429) throw Error('请求已被限流，请稍后再试。')
    throw Error('服务请求失败（' + response.status + '），请检查接口与代理配置。')
  }
  const result: unknown = await response.json().catch(() => null)
  if (!isRecord(result)) throw Error('未收到 JSON 数据，请核对服务地址。')
  return pair
    ? [parse(result.graphrag, names.graph), parse(result.llm_wiki, names.wiki)]
    : [parse(result, names[mode])]
}
