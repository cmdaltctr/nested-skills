import type { EngineInterface, Register } from 'claude-code'

import { menuLine, parseFrontmatter, skillContext, skillName, stripFrontmatter } from './frontmatter.ts'
import type { Skill } from './frontmatter.ts'
import { formatMatches, searchSkills } from './search.ts'

const PLUGIN = 'nested-skills'
const MAX_DEPTH = 6
const TOOL = 'load'
const TOOL_DESCRIPTION =
  'Load a skill kept in a subfolder of ~/.agents/skills (for example writing/s-adr). ' +
  'The Skill tool cannot see these. Pass `name` for an exact skill: the reply is its full ' +
  'SKILL.md, ready to follow. Pass `query` to search names and descriptions when the name is unknown.'
// Folders inside a skill that hold its own files, never another skill.
const SKIP = new Set(['evals', 'node_modules', 'scripts', 'references', 'assets', 'templates'])

// Rebuilt by every scan; a reload runs session.start again, which rescans.
let skills = new Map<string, Skill>()

async function findSkillDirs($: EngineInterface, dir: string, depth: number, found: string[]) {
  if (depth > MAX_DEPTH) return
  const entries = await $.fs.list(dir).catch(() => [])
  if (entries.some(e => e.name === 'SKILL.md' && (e.kind === 'file' || e.isLink))) {
    found.push(dir)
    return
  }
  const children = entries.filter(
    e => (e.kind === 'dir' || e.isLink) && !e.name.startsWith('.') && !SKIP.has(e.name),
  )
  await Promise.all(children.map(e => findSkillDirs($, `${dir}/${e.name}`, depth + 1, found)))
}

async function scan($: EngineInterface): Promise<{ root: string; skipped: string[] }> {
  const home = (await $.env.get('HOME')) ?? ''
  const root = `${home}/.agents/skills`
  const dirs: string[] = []
  await findSkillDirs($, root, 0, dirs)

  // A name another source already serves (a built-in, a top-level skill)
  // keeps its owner; this mod only fills the gaps.
  const taken = new Set(
    (await $.command.list()).filter(c => c.plugin !== PLUGIN).map(c => c.name),
  )
  const next = new Map<string, Skill>()
  const skipped: string[] = []
  for (const dir of dirs.sort()) {
    const text = await $.fs.read(`${dir}/SKILL.md`).catch(() => undefined)
    if (text === undefined) continue
    const fields = parseFrontmatter(text)
    const name = skillName(fields, dir)
    if (!name || taken.has(name) || next.has(name)) {
      skipped.push(dir.slice(root.length + 1))
      continue
    }
    next.set(name, { name, description: menuLine(fields.description ?? ''), dir })
  }
  // The engine also refuses a name a plugin serves as `/<plugin>:<name>`,
  // which the list above does not show bare; skip it and keep going.
  for (const skill of next.values()) {
    try {
      await $.command.register({
        name: skill.name,
        description: `${skill.description} (nested skill)`,
        argumentHint: '[request]',
      })
    } catch {
      next.delete(skill.name)
      skipped.push(skill.dir.slice(root.length + 1))
    }
  }
  skills = next
  return { root, skipped }
}

// A string result is what the model reads; an error goes out as a deny.
const ok = (result: string) => ({ result })
const fail = (deny: string) => ({ deny })

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'nested-skills',
      description: 'Rescan ~/.agents/skills and list the nested skills served as slash commands',
    })
    await scan($)
    await $.tool.register({
      name: TOOL,
      description: TOOL_DESCRIPTION,
      inputSchema: {
        type: 'object',
        properties: {
          name: { type: 'string', description: 'Exact skill name, for example s-adr.' },
          query: { type: 'string', description: 'Words to search for in skill names and descriptions.' },
        },
      },
    })
    return next(e)
  })

  // Serves the tool above. A name loads the skill as the slash command does;
  // a query, or a name that matches nothing, lists the closest skills instead.
  on('tool.call', { tool: 'mcp__nested-skills__load' }, async ($, e) => {
    const input = e as unknown as { name?: unknown; query?: unknown }
    const name = typeof input.name === 'string' ? input.name.trim() : ''
    const query = typeof input.query === 'string' ? input.query.trim() : ''

    let skill = skills.get(name)
    // A skill folder may have appeared after startup: rescan before any
    // search or name miss, so new skills are always found.
    if (!skill) {
      await scan($)
      skill = skills.get(name)
    }

    if (skill) {
      const body = await $.fs.read(`${skill.dir}/SKILL.md`).catch(() => undefined)
      if (body === undefined) return fail(`Could not read ${skill.dir}/SKILL.md`)
      return ok(skillContext(skill, stripFrontmatter(body)))
    }

    const matches = searchSkills(skills.values(), query || name)
    if (matches.length === 0) return fail(`No nested skill matches "${query || name}". Pass a different name or query.`)
    const list = `Closest matches:\n${formatMatches(matches)}`
    return name ? fail(`No skill named "${name}". ${list}`) : ok(list)
  }).catch(() => fail('nested-skills: the load tool failed. Read the SKILL.md under ~/.agents/skills directly.'))

  on('command.run', { command: 'nested-skills' }, async $ => {
    const { root, skipped } = await scan($)
    const names = [...skills.keys()].sort()
    const lines = [`${names.length} nested skills from ${root}:`, names.map(n => `/${n}`).join('  ')]
    if (skipped.length > 0) {
      lines.push('', `Skipped (name taken or invalid): ${skipped.join(', ')}`)
    }
    return { text: lines.join('\n') }
  })

  on('command.run', async ($, e, next) => {
    const skill = skills.get(e.command)
    if (!skill) return next(e)
    const text = await $.fs.read(`${skill.dir}/SKILL.md`).catch(() => undefined)
    if (text === undefined) return { text: `Could not read ${skill.dir}/SKILL.md` }

    // The skill goes in as hidden context; the request (or a nudge when there
    // is none) starts the turn that acts on it. The engine refuses a submit
    // from a command.run hook unless `consent` marks it as the person's own
    // typed command. If it is refused anyway, keep the skill loaded and say
    // so, rather than failing the whole command.
    const args = e.args.trim()
    const started = await $.prompt
      .submit({
        text: args || `Use the ${skill.name} skill loaded above.`,
        asUser: true,
        consent: `Typed /${skill.name}`,
      })
      .then(() => true, () => false)
    const loaded = `Loaded skill ${skill.name} from ${skill.dir}`
    return {
      text: started ? loaded : `${loaded}. Send your request as a message to start.`,
      context: [skillContext(skill, stripFrontmatter(text))],
    }
  })
}
