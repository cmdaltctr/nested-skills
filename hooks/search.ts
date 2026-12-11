// Pure helpers for the load tool: no `$`, so the tests can call them directly.

import type { Skill } from './frontmatter.ts'

// Every word of the query must appear in a skill's name or description. A word
// found in the name ranks above one found only in the description.
export function searchSkills(skills: Iterable<Skill>, query: string, limit = 10): Skill[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (words.length === 0) return []

  const hits: { skill: Skill; inName: number }[] = []
  for (const skill of skills) {
    const name = skill.name.toLowerCase()
    const text = `${name} ${skill.description.toLowerCase()}`
    if (!words.every(w => text.includes(w))) continue
    hits.push({ skill, inName: words.filter(w => name.includes(w)).length })
  }
  hits.sort((a, b) => b.inName - a.inName || a.skill.name.localeCompare(b.skill.name))
  return hits.slice(0, limit).map(h => h.skill)
}

export function formatMatches(skills: readonly Skill[]): string {
  return skills.map(s => `${s.name}: ${s.description}`).join('\n')
}
