import data from '@/assets/workbench.json'
import { LABELS, readReport, percent, delta, catalogSummary, projectOf } from '@/utils/quality'
import { queryService } from '@/api/research'

describe('platform report contracts', () => {
  it('preserves each threshold and the real denominators', () => {
    const baseline = readReport({ passed: false, metrics: data.r11 }, data.r12)
    const current = readReport({ passed: false, metrics: data.r12 }, data.r12)
    expect(new Set(Object.keys(LABELS))).toEqual(new Set(Object.keys(current)))
    for (const id of Object.keys(current)) expect(projectOf(id)).toBeDefined()
    expect(Object.values(current).filter((item) => item.status === 'pass')).toHaveLength(27)
    expect(Object.values(current).filter((item) => item.status === 'below_target')).toHaveLength(14)
    expect(Object.values(current).filter((item) => item.status === 'unverified')).toHaveLength(3)
    expect(percent(current['graph.numeric'])).toBe('86.29%')
    expect(current['graph.numeric'].target).toBe(97)
    expect(current['agent.top5'].gap).toBe(1)
    expect(percent(current['backend.slice.Approval'])).toBe('0.00%')
    expect(delta(current['graph.joint'], baseline['graph.joint'])).toBeCloseTo(8.125)
    expect(delta(current['agent.correct_block'], baseline['agent.correct_block'])).toBeNull()
  })
  it.each([
    { target: 90 },
    { gap: 0 },
    { total: 0 },
    { status: 'pass' },
    { count: 59 },
    { count: 55.5 },
    { needed: 55 },
  ])('rejects inconsistent imports %o', (patch) => {
    const metrics = structuredClone(data.r12)
    Object.assign(metrics['agent.top5'], patch)
    expect(() => readReport({ passed: false, metrics }, data.r12)).toThrow()
  })
  it('rejects incomplete and contradictory reports', () => {
    expect(() => readReport({ passed: true, metrics: data.r12 }, data.r12)).toThrow()
    expect(() => readReport({ passed: false, metrics: {} }, data.r12)).toThrow()
  })
  it('accepts only valid RiskData summary counts', () => {
    const summary = {
      snapshot_id: 'b'.repeat(64),
      agentic: 3,
      graph: 4,
      distinct_content: 6,
      same_bytes_both: 1,
      path_conflicts: ['a.md'],
    }
    expect(catalogSummary(summary)).toEqual(summary)
    expect(() => catalogSummary({ ...summary, same_bytes_both: 5 })).toThrow()
    expect(() => catalogSummary({ ...summary, snapshot_id: 'unknown' })).toThrow()
  })
  it('keeps Wiki page references distinct from the editorial notes', () => {
    const links = data.pages.flatMap((p) => p.chunks.map((c) => c.id))
    expect(links).toHaveLength(515)
    expect(data.notes.some((note) => links.includes(note.chunk_id))).toBe(false)
    expect(data.outcomes.retained + data.outcomes.restored).toBe(data.edges)
  })
})

describe('RAG interface boundaries', () => {
  const signal = new AbortController().signal
  afterEach(() => vi.unstubAllGlobals())
  it('aligns citations by ID rather than array position', async () => {
    const mock = vi.fn().mockResolvedValue(
      Response.json({
        answer: 'example',
        status: 'ok',
        citations: [{ chunk_id: 'b' }],
        evidence_set: [
          { chunk_id: 'a', text: 'unrelated' },
          { chunk_id: 'b', snippet: 'expected' },
        ],
      }),
    )
    vi.stubGlobal('fetch', mock)
    const [answer] = await queryService('question', 'ask', 3, '', signal)
    expect(answer.citations[0].excerpt).toBe('expected')
    expect(mock).toHaveBeenCalledWith(
      '/rag/v1/ask',
      expect.objectContaining({ body: JSON.stringify({ question: 'question', max_rounds: 3 }) }),
    )
  })
  it('does not convert a refusal into an eligible answer', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          Response.json({ answer: '', status: 'failed', failure_reason: { message: 'missing' } }),
        ),
    )
    const [answer] = await queryService('q', 'ask', 2, '', signal)
    expect(answer.blocked).toBe(true)
    expect(answer.reason).toBe('missing')
  })
  it('rejects proxy HTML masquerading as a successful response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<html/>')))
    await expect(queryService('q', 'graph', 2, '', signal)).rejects.toThrow(/JSON/)
  })
})
