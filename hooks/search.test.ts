import { describe, expect, test } from 'claude-code/testing'

import { formatMatches, searchSkills } from './search.ts'
import type { Skill } from './frontmatter.ts'

const SKILLS: Skill[] = [
  { name: 's-adr', description: 'Document architectural decisions in docs/adr', dir: '/x/writing/s-adr' },
  { name: 's-tdr', description: 'Record technical findings and workarounds', dir: '/x/writing/s-tdr' },
  { name: 'adr-lint', description: 'Check a decision record layout', dir: '/x/tooling/adr-lint' },
  { name: 's-decisions', description: 'Keep an adr index current', dir: '/x/writing/s-decisions' },
  { name: 's-niftypm', description: 'Sync tasks with the NiftyPM project', dir: '/x/integrations/s-niftypm' },
]

describe('searchSkills', () => {
  test('matches words in name or description', async () => {
    expect(searchSkills(SKILLS, 'workarounds').map(s => s.name)).toEqual(['s-tdr'])
  })

  test('needs every word to match', async () => {
    expect(searchSkills(SKILLS, 'adr workarounds')).toEqual([])
  })

  test('ranks name hits before description hits', async () => {
    // s-decisions holds "adr" in its description only; it sorts after the name hits.
    expect(searchSkills(SKILLS, 'adr').map(s => s.name)).toEqual(['adr-lint', 's-adr', 's-decisions'])
  })

  test('ignores case', async () => {
    expect(searchSkills(SKILLS, 'NIFTYPM').map(s => s.name)).toEqual(['s-niftypm'])
  })

  test('returns nothing for an empty query', async () => {
    expect(searchSkills(SKILLS, '   ')).toEqual([])
  })

  test('cuts the list at the limit', async () => {
    expect(searchSkills(SKILLS, 's', 2)).toHaveLength(2)
  })
})

describe('formatMatches', () => {
  test('writes one line per skill with name and description', async () => {
    expect(formatMatches([SKILLS[0]!])).toBe('s-adr: Document architectural decisions in docs/adr')
  })
})
