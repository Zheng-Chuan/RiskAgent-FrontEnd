import core from '@/assets/core-v3.json'
import { comparisons, projects } from '@/utils/core-profile'

describe('core report rendering', () => {
  for (const project of projects) {
    it('keeps all original values and unrounded decisions for ' + project, () => {
      const profile = structuredClone(core.profile)
      const rows = comparisons(profile, project)
      profile.previous[project].reverse()
      expect(comparisons(profile, project)).toEqual(rows)
      for (const [index, item] of rows.entries()) {
        const row = core.profile.current[project][index]
        const rate = 'value' in row ? row.value! * 100 : (100 * row.count!) / row.total!
        expect(item.after.percent).toBe(rate.toFixed(2) + '%')
        expect(item.passed).toBe(row.status === 'pass')
        expect(item.target).toBe(row.target)
      }
    })
  }

  it('does not compare a missing or duplicate metric to a neighbour', () => {
    const profile = structuredClone(core.profile)
    profile.previous.MultiAgent[1].id = profile.previous.MultiAgent[0].id
    expect(() => comparisons(profile, 'MultiAgent')).toThrow()
  })
})
