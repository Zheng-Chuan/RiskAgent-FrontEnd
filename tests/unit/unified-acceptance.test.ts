import snapshot from '@/assets/core-v3.json'

describe('uniform acceptance of the fifteen business metrics', () => {
  for (const version of ['previous', 'current'] as const) {
    it(`checks all original counts and unrounded rates for ${version}`, () => {
      expect(snapshot.policy).toBe('core-v3')
      expect(snapshot.target).toBe(90)
      const decision = snapshot.acceptance[version]
      const blockers: string[] = []
      for (const project of ['MultiAgent', 'AgenticRAG', 'MixedRAG'] as const) {
        const rows = snapshot.profile[version][project]
        expect(rows).toHaveLength(5)
        expect(new Set(rows.map((r) => r.id)).size).toBe(5)
        let met = 0
        for (const row of rows) {
          const passed = 'value' in row ? row.value! >= 0.9 : row.count! * 10 >= row.total! * 9
          expect(row.target).toBe(90)
          expect(row.status).toBe(passed ? 'pass' : 'below_target')
          if (passed) met++
          else blockers.push(project + '.' + row.id)
        }
        expect(decision.projects[project]).toEqual({ met, required: 5 })
      }
      expect(decision.required).toBe(15)
      expect(decision.met).toBe(15 - blockers.length)
      expect(decision.blockers).toEqual(blockers)
      expect(decision.passed).toBe(blockers.length === 0)
    })
  }
  it('counts original task completion and preserves the exact intent failure', () => {
    expect(snapshot.acceptance.previous.blockers).toEqual(['MultiAgent.single_turn'])
    expect(snapshot.acceptance.current.blockers).toEqual(['MultiAgent.intent'])
    expect(snapshot.profile.current.MultiAgent[0]).toMatchObject({ count: 39, total: 45, gap: 2 })
  })
})
