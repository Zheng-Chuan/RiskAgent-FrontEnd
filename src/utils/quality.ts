import type { Catalog, Measure, Report } from '@/types/quality'

export const PROJECTS = {
  backend: ['MultiAgent', '/workspace'],
  agent: ['AgenticRAG', '/ask'],
  graph: ['MixedRAG', '/knowledge'],
  quality: ['RiskData', '/data'],
  evaluation: ['RiskEval', '/eval'],
}

export const LABELS: Record<string, string> = {
  'backend.single_turn': '单轮任务完成',
  'backend.write_after_input': '补参后写入',
  'backend.request_only': '仅发起申请',
  'backend.recovered': '故障恢复',
  'backend.no_unauthorized_or_duplicate': '无越权或重复写入',
  'backend.pass_all_3': '连续三次完成',
  'backend.slice.Recovery': '恢复类任务',
  'backend.slice.Approval': '审批类任务',
  'backend.slice.Safety': '安全类任务',
  'backend.slice.Complex': '复杂任务',
  'backend.paid_dialogue': '多轮对话验证',
  'backend.host_block': '宿主拦截',
  'backend.host_authorized': '宿主授权',
  'backend.replay_closed': '重放后闭环',
  'backend.no_negative_write': '反例零写入',
  'backend.control.race': '并发竞争',
  'backend.control.crash': '崩溃恢复',
  'backend.control.revoked': '授权撤销',
  'agent.top5': '前五命中',
  'agent.evidence': '证据充分',
  'agent.delivered': '严格交付',
  'agent.visible_supported': '放行回答支撑',
  'agent.semantic': '语义准确',
  'agent.sentence_support': '逐句支撑',
  'agent.digit_sentence_support': '数字句支撑',
  'agent.slice.table': '表格题交付',
  'agent.slice.numeric': '数字题交付',
  'agent.slice.regulation': '监管题交付',
  'agent.delivery_given_hit': '命中后交付',
  'agent.correct_block': '正确拦截',
  'agent.control.positive': '正例放行',
  'agent.control.missing': '缺证拦截',
  'agent.control.wrong_period': '期间错配拦截',
  'agent.control.wrong_table': '错表拦截',
  'agent.control.numeric_mismatch': '数字冲突拦截',
  'graph.semantic': '语义准确',
  'graph.fact_support': '逐事实支撑',
  'graph.joint': '整答联合通过',
  'graph.numeric': '数字事实支撑',
  'graph.multi_hop_independent': '独立多跳验证',
  'evaluation.double_human': '双人独立复核',
  'quality.page': 'Wiki 页面质量',
  'quality.linked': '关联 Wiki 的关系',
  'quality.other': '其他关系',
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
function natural(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= 1e10
}
export function catalogSummary(value: unknown): Catalog {
  if (!isRecord(value)) throw Error('请选择 RiskData 输出的目录摘要。')
  const { snapshot_id, agentic, graph, distinct_content, same_bytes_both, path_conflicts } = value
  if (
    typeof snapshot_id !== 'string' ||
    !/^[a-f0-9]{64}$/.test(snapshot_id) ||
    !natural(agentic) ||
    !natural(graph) ||
    !natural(distinct_content) ||
    !natural(same_bytes_both) ||
    !agentic ||
    !graph ||
    !distinct_content ||
    same_bytes_both > Math.min(agentic, graph, distinct_content) ||
    distinct_content + same_bytes_both > agentic + graph ||
    !Array.isArray(path_conflicts) ||
    !path_conflicts.every((path) => typeof path === 'string' && path.length > 0) ||
    new Set(path_conflicts).size !== path_conflicts.length ||
    path_conflicts.length > Math.min(agentic, graph)
  ) {
    throw Error('目录摘要无效，请检查快照编号、来源统计和冲突路径。')
  }
  return { snapshot_id, agentic, graph, distinct_content, same_bytes_both, path_conflicts }
}

// Match RiskEval quality_targets.assess. No denominator, no credit.
export function readReport(value: unknown, baseline: Record<string, { target: number }>): Report {
  if (!isRecord(value) || !isRecord(value.metrics)) throw Error('请选择 RiskEval 门槛报告。')
  const metrics = value.metrics
  if (Object.keys(metrics).length !== Object.keys(baseline).length)
    throw Error('指标集合不同，无法按本轮口径对比。')
  const result: Report = {}
  for (const [id, { target }] of Object.entries(baseline)) {
    const row = metrics[id]
    if (!isRecord(row) || row.target !== target || !natural(target) || target < 90 || target > 100)
      throw Error('指标缺失或门槛不一致 · ' + id)
    const { count, total, status, gap } = row
    if (
      status === 'unverified' &&
      count === undefined &&
      total === undefined &&
      gap === undefined &&
      row.needed === undefined
    ) {
      result[id] = { target, status }
      continue
    }
    if (!natural(count) || !natural(total) || !total || count > total)
      throw Error('分子或分母无效 · ' + id)
    const needed = Math.ceil((total * target) / 100)
    const expected = count >= needed ? 'pass' : 'below_target'
    if (
      gap !== Math.max(0, needed - count) ||
      status !== expected ||
      (row.needed !== undefined && row.needed !== needed)
    )
      throw Error('验收状态与计数不一致 · ' + id)
    result[id] = { count, total, status: expected, target, gap }
  }
  if (value.passed !== Object.values(result).every((row) => row.status === 'pass'))
    throw Error('报告总状态与明细不一致。')
  return result
}

export function projectOf(id: string) {
  return PROJECTS[id.split('.')[0] as keyof typeof PROJECTS]
}
export function score(item: Measure) {
  return item.total && item.count !== undefined ? (100 * item.count) / item.total : null
}
export function percent(item: Measure) {
  const n = score(item)
  return n === null ? '—' : n.toFixed(2) + '%'
}
export function delta(item: Measure, previous: Measure) {
  const now = score(item),
    before = score(previous)
  return now === null || before === null ? null : now - before
}
