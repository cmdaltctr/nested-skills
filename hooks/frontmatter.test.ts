import { describe, expect, test } from 'claude-code/testing'

import { menuLine, parseFrontmatter, skillContext, skillName, stripFrontmatter } from './frontmatter.ts'

const PLAIN = `---
name: s-dev-search
description: "Look up developer docs"
---

# Dev search
Body text.
`

const FOLDED = `---
name: s-web-search
description: >
  Search the web
  and scrape pages.
metadata:
  type: tool
---
Body.
`

describe('parseFrontmatter', () => {
  test('reads a plain header and drops quotes', async () => {
    expect(parseFrontmatter(PLAIN)).toEqual({ name: 's-dev-search', description: 'Look up developer docs' })
  })

  test('joins a folded description into one line', async () => {
    expect(parseFrontmatter(FOLDED).description).toBe('Search the web and scrape pages.')
  })

  test('returns nothing when the file has no header', async () => {
    expect(parseFrontmatter('# Just a heading')).toEqual({})
  })
})

describe('skillName', () => {
  test('prefers the header name', async () => {
    expect(skillName({ name: 's-dev-search' }, '/x/web/search/other')).toBe('s-dev-search')
  })

  test('falls back to the folder when the header name is not a valid command', async () => {
    expect(skillName({ name: 'has spaces' }, '/x/web/search/s-web-search')).toBe('s-web-search')
  })
})

test('stripFrontmatter keeps only the body', async () => {
  expect(stripFrontmatter(PLAIN)).toBe('# Dev search\nBody text.\n')
})

test('menuLine cuts long descriptions to 200 characters', async () => {
  expect(menuLine('a'.repeat(300)).length).toBe(200)
})

test('skillContext names the base directory first', async () => {
  const skill = { name: 's', description: '', dir: '/x/s' }
  expect(skillContext(skill, 'Body.\n')).toBe('Base directory for this skill: /x/s\n\nBody.')
})
