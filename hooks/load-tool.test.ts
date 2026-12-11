import { describe, expect, mock, test } from 'claude-code/testing'

const TOOL = 'mcp__nested-skills__load'

// What the model reads: a string result, or the reason of a deny.
const textOf = (out: any): string => out.result ?? out.deny

// A skills folder as the mod sees it: two categories, one skill in each.
const FILES: Record<string, string> = {
  '/h/.agents/skills/writing/s-adr/SKILL.md': '---\nname: s-adr\ndescription: Record architecture decisions\n---\n# ADR body\n',
  '/h/.agents/skills/research/s-papers/SKILL.md': '---\nname: s-papers\ndescription: Search academic papers\n---\n# Papers body\n',
}

function list(path: string) {
  const prefix = `${path}/`
  const names = new Set<string>()
  for (const file of Object.keys(FILES)) {
    if (file.startsWith(prefix)) names.add(file.slice(prefix.length).split('/')[0]!)
  }
  return [...names].map(name => ({
    name,
    kind: FILES[`${prefix}${name}`] !== undefined ? ('file' as const) : ('dir' as const),
    size: 0,
    mtimeMs: 0,
  }))
}

describe('load tool', () => {
  const start = async ($: any, on: any) => {
    mock.env(on, { HOME: '/h' })
    on('session.start', (_$: any, e: any) => ({ cwd: e.cwd }))
    on('command.list', () => ({ value: [] }))
    on('command.register', (_$: any, e: any) => ({ value: { command: e.name } }))
    on('tool.register', (_$: any, e: any) => ({ value: { tool: `mcp__nested-skills__${e.name}` } }))
    on('fs.list', (_$: any, e: any) => ({ value: list(e.path) }))
    on('fs.read', (_$: any, e: any) => {
      const text = FILES[e.path]
      if (text === undefined) throw new Error(`no file ${e.path}`)
      return { value: text }
    })
    await $.session.start({ cwd: '/h', surface: null, isInteractive: false })
  }

  test('loads a skill by exact name, base directory first', async ($, on) => {
    await start($, on)
    const out = await $.tool.call({ tool: TOOL, name: 's-adr' })
    expect(textOf(out)).toContain('Base directory for this skill: /h/.agents/skills/writing/s-adr')
    expect(textOf(out)).toContain('# ADR body')
    expect(textOf(out)).not.toContain('description: Record architecture decisions')
  })

  test('lists matches for a query', async ($, on) => {
    await start($, on)
    const out = await $.tool.call({ tool: TOOL, query: 'academic' })
    expect(textOf(out)).toContain('s-papers: Search academic papers')
    expect(textOf(out)).not.toContain('s-adr')
  })

  test('answers an unknown name with the closest matches as an error', async ($, on) => {
    await start($, on)
    const out = await $.tool.call({ tool: TOOL, name: 'adr' })
    expect(out.deny).toBeDefined()
    expect(textOf(out)).toContain('No skill named "adr"')
    expect(textOf(out)).toContain('s-adr: Record architecture decisions')
  })

  // A skill folder added after startup: a miss rescans once, then serves it.
  test('rescans on a miss and loads a skill added after startup', async ($, on) => {
    await start($, on)
    const path = '/h/.agents/skills/web/s-late/SKILL.md'
    FILES[path] = '---\nname: s-late\ndescription: Added mid-session\n---\n# Late body\n'
    try {
      const byName = await $.tool.call({ tool: TOOL, name: 's-late' })
      expect(textOf(byName)).toContain('# Late body')
      const byQuery = await $.tool.call({ tool: TOOL, query: 'mid-session' })
      expect(textOf(byQuery)).toContain('s-late: Added mid-session')
    } finally {
      delete FILES[path]
    }
  })

  // A query that already matches an old skill must still list a new one.
  test('rescans on every query so a new skill sharing a word is listed', async ($, on) => {
    await start($, on)
    const path = '/h/.agents/skills/writing/s-adr-notes/SKILL.md'
    FILES[path] = '---\nname: s-adr-notes\ndescription: Draft architecture notes\n---\n# Notes body\n'
    try {
      const out = await $.tool.call({ tool: TOOL, query: 'architecture' })
      expect(textOf(out)).toContain('s-adr: Record architecture decisions')
      expect(textOf(out)).toContain('s-adr-notes: Draft architecture notes')
    } finally {
      delete FILES[path]
    }
  })
})

// The slash command loads the skill, then submits the request as the person's
// own turn (with `consent`). The test harness runs the command as a plugin, not
// a person, so the engine refuses that submit here: the command must still
// answer, keep the skill as context and tell the person to send a message.
describe('slash command', () => {
  const start = async ($: any, on: any) => {
    mock.env(on, { HOME: '/h' })
    on('session.start', (_$: any, e: any) => ({ cwd: e.cwd }))
    on('command.list', () => ({ value: [] }))
    on('command.register', (_$: any, e: any) => ({ value: { command: e.name } }))
    on('tool.register', (_$: any, e: any) => ({ value: { tool: `mcp__nested-skills__${e.name}` } }))
    on('fs.list', (_$: any, e: any) => ({ value: list(e.path) }))
    on('fs.read', (_$: any, e: any) => {
      const text = FILES[e.path]
      if (text === undefined) throw new Error(`no file ${e.path}`)
      return { value: text }
    })
    await $.session.start({ cwd: '/h', surface: null, isInteractive: false })
  }

  test('keeps the skill loaded when the follow-up prompt is refused', async ($, on) => {
    await start($, on)
    const out = await $.command.run({ command: 's-adr', args: 'write up the database choice' })
    expect(out.text).toContain('Loaded skill s-adr')
    expect(out.text).toContain('Send your request as a message to start.')
    expect(out.context?.[0]).toContain('# ADR body')
  })
})
