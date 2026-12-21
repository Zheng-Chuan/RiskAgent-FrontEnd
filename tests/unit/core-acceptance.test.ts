import snapshot from '@/assets/acceptance.json'

describe('published RiskEval snapshot', () => {
  for (const round of ['r16', 'r17'] as const) {
    it(`preserves all five rows per project and every target in ${round}`, () => {
      const decision = snapshot.acceptance[round]
      expect(decision.tracked).toBe('MultiAgent.single_turn')
      const blockers: string[] = []
      let floor = 0
      for (const project of ['MultiAgent', 'AgenticRAG', 'MixedRAG'] as const) {
        const rows = snapshot.profile[round][project]
        expect(new Set(rows.map((r) => r.id)).size).toBe(5)
        let met = 0
        for (const row of rows) {
          const name = project + '.' + row.id
          const rate = 'value' in row ? row.value! : row.count! / row.total!
          expect(row.target).toBeGreaterThanOrEqual(90)
          expect(row.status).toBe(rate >= row.target / 100 ? 'pass' : 'below_target')
          if (name === decision.tracked) {
            expect(row).toMatchObject({ total: 45, target: 90 })
            continue
          }
          if (rate >= 0.9) floor++
          if (row.status === 'pass') met++
          else blockers.push(name)
        }
        expect(decision.projects[project]).toEqual({ met, required: project === 'MultiAgent' ? 4 : 5 })
      }
      expect(decision.required).toBe(14)
      expect(decision.at_least_90).toBe(floor)
      expect(decision.met).toBe(14 - blockers.length)
      expect(decision.blockers).toEqual(blockers)
      expect(decision.passed).toBe(blockers.length === 0)
    })
  }
})
