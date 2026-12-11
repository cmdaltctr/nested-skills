// Pure helpers: no `$`, so the tests can call them directly.

export type Skill = {
  name: string
  description: string
  dir: string
}

const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/
const COMMAND_NAME = /^[A-Za-z0-9_-]{1,64}$/

// Reads the flat `key: value` lines of a SKILL.md header. Folded (`>`) and
// literal (`|`) values are joined into one line, which is all a menu needs.
export function parseFrontmatter(text: string): Record<string, string> {
  const match = FRONTMATTER.exec(text)
  if (!match) return {}
  const lines = (match[1] ?? '').split(/\r?\n/)
  const fields: Record<string, string> = {}
  for (let i = 0; i < lines.length; i++) {
    const pair = /^([A-Za-z_-]+):\s*(.*)$/.exec(lines[i] ?? '')
    if (!pair) continue
    const [, key = '', raw = ''] = pair
    let value = raw.trim()
    if (/^[>|][-+]?$/.test(value)) {
      const parts: string[] = []
      for (let next = lines[i + 1]; next !== undefined && /^(\s+\S|\s*$)/.test(next); next = lines[i + 1]) {
        parts.push(next.trim())
        i++
      }
      value = parts.join(' ').trim()
    }
    fields[key] = value.replace(/^(['"])(.*)\1$/, '$2')
  }
  return fields
}

export function stripFrontmatter(text: string): string {
  return text.replace(FRONTMATTER, '').trimStart()
}

// The command name: the header's `name`, else the folder's. Undefined when
// neither is a name the command menu accepts.
export function skillName(fields: Record<string, string>, dir: string): string | undefined {
  const folder = dir.split('/').pop() ?? ''
  return [fields.name, folder].find(n => n !== undefined && COMMAND_NAME.test(n))
}

export function menuLine(description: string): string {
  const line = description.replace(/\s+/g, ' ').trim() || '(no description)'
  return line.length > 200 ? `${line.slice(0, 197)}...` : line
}

// What the model reads when the person runs the command, laid out like a
// built-in skill load so relative paths in the skill resolve.
export function skillContext(skill: Skill, body: string): string {
  return `Base directory for this skill: ${skill.dir}\n\n${body.trimEnd()}`
}
