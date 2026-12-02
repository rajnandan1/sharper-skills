import type { Brief, Item, Kind } from '../types'

export type ToolUse = { tool: string; input: Record<string, unknown>; text?: string }

export type Msg = { role: 'user' | 'assistant'; text: string; toolUses: readonly ToolUse[]; uuid?: string }

export type Found = { kind: 'pr' | 'ticket'; key: string; url?: string }

export type Op = { op: 'add' | 'update' | 'remove'; id: string; kind: string; text: string; reason: string }

export type PrState = { url: string; state: string; title: string }

export const MAX_LINES = 8
export const MAX_NOTES = 5

export const EMPTY: Brief = { items: [], closed: [], turn: 0, nextId: 1, spent: { calls: 0, input: 0, output: 0 } }

const PR_URL = /https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/pull\/\d+/g
const LINEAR_URL = /https:\/\/linear\.app\/[\w-]+\/issue\/([A-Z][A-Z0-9]*-\d+)/g
const TICKET_ID = /\b[A-Z][A-Z0-9]{1,9}-\d{1,6}\b/g
// ken: denylist of ID look-alikes; switch to the workspace's team keys if the replay shows noise
const NOT_TICKET = /^(UTF|ISO|SHA|RFC|HTTP|HTTPS|TLS|SSL|AES|RSA|GPT|UTC|GMT|ES|MD|MCP|API|CVE|CWE|ADR|IPV|PR|COVID)-/
// Code Mode wraps every Poll result in a nonce preamble and event tags that carry no content.
const NOISE = /<system-reminder>[\s\S]*?<\/system-reminder>|<system>[\s\S]*?<\/system>|<\/?event\b[^>]*>/g
// Claude Code hands plugins the compaction summary as a user message, and it repeats IDs the person never typed.
const SUMMARY = /^This session is being continued from a previous conversation/

const RANK: Record<Kind, number> = { pr: 0, ticket: 1, decision: 2, fact: 3 }
const QUOTA: Record<Kind, number> = { pr: 3, ticket: 2, decision: MAX_NOTES, fact: MAX_NOTES }

export const isNote = (x: Item) => x.kind === 'decision' || x.kind === 'fact'

const prsIn = (s: string): Found[] => (s.match(PR_URL) ?? []).map(url => ({ kind: 'pr', key: url, url }))

const linearIn = (s: string): Found[] => [...s.matchAll(LINEAR_URL)].map(m => ({ kind: 'ticket', key: m[1] ?? m[0], url: m[0] }))

const idsIn = (s: string): Found[] => (s.match(TICKET_ID) ?? []).filter(id => !NOT_TICKET.test(id)).map(id => ({ kind: 'ticket', key: id }))

export function found(msgs: readonly Msg[]): Found[] {
  const out: Found[] = []
  for (const m of msgs) {
    const text = m.text.replace(NOISE, '')
    const isTyped = m.role === 'user' && !SUMMARY.test(text.trimStart())
    out.push(...prsIn(text), ...linearIn(text), ...(isTyped ? idsIn(text) : []))
    for (const t of m.toolUses) {
      const input = JSON.stringify(t.input)
      if (input.includes('gh pr create')) out.push(...prsIn(t.text ?? ''))
      if (/linear/i.test(t.tool)) out.push(...linearIn(input), ...idsIn(input))
    }
  }
  return out
}

const prLabel = (url: string) => url.replace(/^https:\/\/github\.com\/[\w.-]+\//, '').replace('/pull/', '#')

export function merge(b: Brief, finds: readonly Found[], turn: number): Brief {
  const items = [...b.items]
  let nextId = b.nextId
  for (const f of finds) {
    if (f.url !== undefined && b.closed.includes(f.url)) continue
    const i = items.findIndex(x => x.kind === f.kind && x.key === f.key)
    const cur = items[i]
    if (cur !== undefined) {
      const url = cur.url ?? f.url
      items[i] = { ...cur, seen: turn, ...(url === undefined ? {} : { url }) }
      continue
    }
    const text = f.kind === 'pr' ? prLabel(f.key) : f.key
    items.push({ id: `${f.kind}${nextId++}`, kind: f.kind, text, key: f.key, seen: turn, ...(f.url === undefined ? {} : { url: f.url }) })
  }
  return { ...b, items, nextId }
}

export const newLinks = (b: Brief, urls: readonly string[]): Found[] =>
  urls.filter(url => !b.closed.includes(url) && !b.items.some(x => x.url === url)).map(url => ({ kind: 'pr', key: url, url }))

export const openPrs = (b: Brief) => b.items.filter(x => x.kind === 'pr' && x.url !== undefined).map(x => x.url as string)

export function setPrStates(b: Brief, states: readonly PrState[]): Brief {
  const gone = new Set(states.filter(s => s.state === 'MERGED' || s.state === 'CLOSED').map(s => s.url))
  const titles = new Map(states.map(s => [s.url, s.title]))
  const items = b.items
    .filter(x => !(x.url !== undefined && gone.has(x.url)))
    .map(x => {
      const title = x.kind === 'pr' && x.url !== undefined ? titles.get(x.url) : undefined
      return title ? { ...x, text: `${prLabel(x.url as string)} ${title}` } : x
    })
  return { ...b, items, closed: [...b.closed, ...gone] }
}

const newestFirst = (items: readonly Item[]) =>
  items.map((x, i) => ({ x, i })).sort((a, c) => c.x.seen - a.x.seen || c.i - a.i).map(({ x }) => x)

export function applyOps(b: Brief, ops: readonly Op[], turn: number): Brief {
  let items = [...b.items]
  let nextId = b.nextId
  for (const o of ops) {
    const text = o.text.trim().slice(0, 140)
    if (o.op === 'add' && (o.kind === 'decision' || o.kind === 'fact') && text !== '' && !items.some(x => x.text === text)) {
      items.push({ id: `n${nextId++}`, kind: o.kind, text, seen: turn })
    }
    if (o.op === 'update' && text !== '') items = items.map(x => (x.id === o.id && isNote(x) ? { ...x, text, seen: turn } : x))
    if (o.op === 'remove') items = items.filter(x => !(x.id === o.id && isNote(x)))
  }
  const drop = new Set(newestFirst(items.filter(isNote)).slice(MAX_NOTES).map(x => x.id))
  return { ...b, items: items.filter(x => !drop.has(x.id)), nextId }
}

export function visible(b: Brief, expanded: boolean): { rows: Item[]; hidden: number } {
  const all = newestFirst(b.items).sort((a, c) => RANK[a.kind] - RANK[c.kind])
  if (expanded) return { rows: all, hidden: 0 }
  const count: Record<Kind, number> = { pr: 0, ticket: 0, decision: 0, fact: 0 }
  let rows = all.filter(x => count[x.kind]++ < QUOTA[x.kind])
  if (rows.length < all.length || rows.length > MAX_LINES) rows = rows.slice(0, MAX_LINES - 1)
  return { rows, hidden: all.length - rows.length }
}

export function summary(b: Brief): string {
  const n = (kind: Kind) => b.items.filter(x => x.kind === kind).length
  const part = (count: number, one: string, many: string) => (count === 0 ? [] : [`${count} ${count === 1 ? one : many}`])
  const notes = n('decision') + n('fact')
  return [...part(n('pr'), 'PR', 'PRs'), ...part(n('ticket'), 'ticket', 'tickets'), ...part(notes, 'note', 'notes')].join(', ')
}

const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n)}…` : s)

export const SYSTEM = `You keep the brief for one Claude Code session: the few decisions and key facts the person would need if they came back after a break. Pull requests and ticket IDs are tracked elsewhere: never add them as notes.

Answer with JSON only: {"ops": [...]}, each op {"op", "id", "kind", "text", "reason"}:
- add: a new note, id "". kind "decision" for a choice the person made or approved, or a direction the work committed to. kind "fact" for a finding, number, cause, constraint or status the person needs later.
- update: a note whose value or status changed. id is the note's id, kind "".
- remove: a note that a later decision replaced, that is finished and no longer matters, or that turned out wrong. id is the note's id, text "", reason says why.

Rules:
- Text is one plain sentence of at most 100 characters that makes sense alone, with the exact names, numbers and paths.
- Never note what the assistant is doing or about to do, or anything the person would not need later.
- Most turns change nothing: answer {"ops": []}.
- Keep at most ${MAX_NOTES} notes after your ops. When full, remove the least important note before you add one.
- Never add a note that repeats an existing one: update it instead.`

export const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['ops'],
  properties: {
    ops: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['op', 'id', 'kind', 'text', 'reason'],
        properties: {
          op: { type: 'string', enum: ['add', 'update', 'remove'] },
          id: { type: 'string' },
          kind: { type: 'string', enum: ['decision', 'fact', ''] },
          text: { type: 'string' },
          reason: { type: 'string' },
        },
      },
    },
  },
}

export function lastWords(msgs: readonly Msg[], maxChars = 1500): string | undefined {
  const text = msgs.filter(m => m.role === 'assistant' && m.text.trim() !== '').at(-1)?.text.trim()
  return text === undefined ? undefined : text.slice(-maxChars)
}

export function prompt(b: Brief, msgs: readonly Msg[], maxChars = 12000): string {
  const notes = b.items.filter(isNote)
  const listed = notes.map(x => `${x.id} [${x.kind}] ${x.text}`).join('\n') || '(none)'
  const lines = msgs.flatMap(m => {
    const text = m.text.replace(NOISE, '').trim()
    const tools = m.toolUses.map(t => `  TOOL ${t.tool} ${cut(JSON.stringify(t.input), 200)} => ${cut((t.text ?? '').replace(NOISE, '').trim(), 300)}`)
    return [...(text === '' ? [] : [`${m.role.toUpperCase()}: ${cut(text, 2000)}`]), ...tools]
  })
  const convo = lines.join('\n')
  const tail = convo.length > maxChars ? `…${convo.slice(-maxChars)}` : convo
  const before = b.context === undefined ? '' : `The end of the assistant's previous message, already handled; short replies below may answer its questions:\n${b.context}\n\n`
  return `Current notes (${notes.length} of ${MAX_NOTES}):\n${listed}\n\n${before}The conversation since the last update:\n${tail}\n\nAnswer with the JSON operations.`
}

export function parseOps(text: string): Op[] {
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start < 0 || end < start) return []
  try {
    const ops = (JSON.parse(text.slice(start, end + 1)) as { ops?: unknown }).ops
    if (!Array.isArray(ops)) return []
    return ops.filter(
      (o): o is Op =>
        typeof o === 'object' && o !== null && ['add', 'update', 'remove'].includes(o.op) &&
        typeof o.id === 'string' && typeof o.text === 'string' && typeof o.kind === 'string',
    )
  } catch {
    return []
  }
}

export function normalize(v: unknown): Brief {
  const b = v as Partial<Brief> | null | undefined
  if (b === null || b === undefined || !Array.isArray(b.items)) return EMPTY
  return { ...EMPTY, ...b } as Brief
}
