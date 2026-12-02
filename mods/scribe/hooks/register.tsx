import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Brief, Item } from '../types'
import { EMPTY, SCHEMA, SYSTEM, applyOps, found, lastWords, merge, newLinks, normalize, openPrs, parseOps, prompt, setPrStates, summary, visible } from './brief'
import type { Msg, PrState } from './brief'

const brief = atom({ plugin: 'scribe', key: 'brief' } as const, EMPTY, { shape: 'brief-2' })
const expanded = atom({ plugin: 'scribe', key: 'expanded' } as const, false)
const minimised = atom({ plugin: 'scribe', key: 'minimised' } as const, false)
const off = atom({ plugin: 'scribe', key: 'off' } as const, false)

const COLOR = 'suggestion'

const LABEL: Record<Item['kind'], string> = { pr: 'PR', ticket: 'ticket', decision: 'decided', fact: 'fact' }

async function prState($: EngineInterface, url: string): Promise<PrState | undefined> {
  const r = await $.process.run(['gh', 'pr', 'view', url, '--json', 'state,title'], { timeoutMs: 15000 }).catch(() => undefined)
  if (r === undefined || r.exitCode !== 0) return undefined
  try {
    const { state, title } = JSON.parse(r.stdout) as { state: string; title: string }
    return { url, state, title }
  } catch {
    return undefined
  }
}

const transcripts = new Map<string, string>()

async function transcript($: EngineInterface): Promise<string> {
  const session = await $.session.id()
  const known = transcripts.get(session)
  if (known !== undefined) return known
  const projects = `${(await $.env.get('CLAUDE_CONFIG_DIR')) ?? `${await $.env.get('HOME')}/.claude`}/projects`
  const exists = (path: string) => $.fs.exists(path).catch(() => false)
  const root = await $.session.root().catch(() => '')
  const named = `${projects}/${root.replace(/[^a-zA-Z0-9]/g, '-')}/${session}.jsonl`
  let path = root !== '' && (await exists(named)) ? named : ''
  for (const dir of path === '' ? await $.fs.list(projects).catch(() => []) : []) {
    if (dir.kind === 'dir' && (await exists(`${projects}/${dir.name}/${session}.jsonl`))) {
      path = `${projects}/${dir.name}/${session}.jsonl`
      break
    }
  }
  if (path !== '') transcripts.set(session, path)
  return path
}

// Claude Code writes a pr-link record for each PR it sees the session open, however the command ran.
async function prLinks($: EngineInterface): Promise<string[]> {
  const path = await transcript($)
  if (path === '') return []
  const r = await $.process.run(['grep', '-F', '"type":"pr-link"', path]).catch(() => undefined)
  if (r === undefined || r.exitCode > 1) return []
  return r.stdout.split('\n').flatMap(line => {
    try {
      const url = (JSON.parse(line) as { prUrl?: unknown }).prUrl
      return typeof url === 'string' ? [url] : []
    } catch {
      return []
    }
  })
}

async function newMessages($: EngineInterface, seen: string | undefined): Promise<readonly Msg[]> {
  const after = seen === undefined ? undefined : await $.session.messages({ after: seen })
  const msgs = after === undefined || 'deny' in after ? await $.session.messages({ last: 60 }) : after
  return 'deny' in msgs ? [] : msgs
}

async function step($: EngineInterface): Promise<void> {
  const held = normalize(await read($, brief))
  const msgs = await newMessages($, held.seen)
  if (msgs.length === 0) return
  const turn = held.turn + 1
  const links = await prLinks($).catch(() => [])
  const merged = merge(held, [...newLinks(held, links), ...found(msgs)], turn)
  const states = await Promise.all(openPrs(merged).map(url => prState($, url)))
  let next: Brief = setPrStates(merged, states.filter((s): s is PrState => s !== undefined))
  const r = await $.model.complete({
    model: 'haiku',
    system: SYSTEM,
    prompt: prompt(next, msgs),
    schema: SCHEMA,
    maxTokens: 4096,
    effort: 'low',
    timeoutMs: 30000,
  })
  let isRead = false
  if (!r.isAnswered) $.ui.log(`scribe: the notes model gave no answer (${r.reason}), so Scribe reads these messages again next time`)
  if (r.isAnswered) {
    const u = r.usage
    const input = u.input_tokens + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0)
    const ops = parseOps(r.text)
    isRead = ops.length > 0 || /"ops"\s*:\s*\[\s*\]/.test(r.text)
    if (!isRead) $.ui.log('scribe: the notes model answer could not be read, so Scribe reads these messages again next time')
    next = applyOps(next, ops, turn)
    next = { ...next, spent: { calls: next.spent.calls + 1, input: next.spent.input + input, output: next.spent.output + u.output_tokens } }
  }
  const last = isRead ? (msgs.at(-1)?.uuid ?? held.seen) : held.seen
  const context = isRead ? (lastWords(msgs) ?? held.context) : held.context
  await update($, brief, () => ({ ...next, turn, ...(last === undefined ? {} : { seen: last }), ...(context === undefined ? {} : { context }) }), { lasts: 'transcript' })
}

// $.store is one file every session shares, so "off" and "minimised" hold in all of them.
async function sync($: EngineInterface): Promise<void> {
  const isOff = (await $.store.get('off')) === true
  const isMin = (await $.store.get('minimised')) === true
  if ((await read($, off)) !== isOff) await update($, off, () => isOff)
  if ((await read($, minimised)) !== isMin) await update($, minimised, () => isMin)
}

async function setOff($: EngineInterface, value: boolean): Promise<void> {
  await $.store.set('off', value)
  await update($, off, () => value)
}

async function toggleMinimised($: EngineInterface): Promise<void> {
  const value = await update($, minimised, v => !v)
  await $.store.set('minimised', value).catch(err => $.ui.log(`scribe: minimise holds in this session only, the shared store refused it: ${String(err)}`))
}

let busy = false
let again = false

async function refresh($: EngineInterface): Promise<void> {
  await sync($)
  if (await read($, off)) return
  if (busy) {
    again = true
    return
  }
  busy = true
  try {
    do {
      again = false
      await step($)
    } while (again)
  } finally {
    busy = false
  }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'scribe', description: 'Turn the Scribe panel on or off in every session', argumentHint: 'on | off' })
    await sync($)
    return next(e)
  })

  on('command.run', { command: 'scribe' }, async ($, e) => {
    const arg = e.args.trim().toLowerCase()
    if (arg === 'off') {
      await setOff($, true)
      return { text: 'Scribe is off in every session, and it no longer calls the model. Other open sessions hide it after their next turn. Run /scribe on to turn it back on.' }
    }
    if (arg === 'on') {
      await setOff($, false)
      return { text: 'Scribe is on in every session. It fills in when the next turn ends.' }
    }
    const isOff = (await $.store.get('off')) === true
    return { text: `Scribe is ${isOff ? 'off' : 'on'}. Run /scribe on or /scribe off.` }
  })

  on('turn.complete', ($, e, next) => {
    if (e.agentId === undefined) $.clock.after(0, () => void refresh($).catch(err => $.ui.log(`scribe: update failed: ${String(err)}`)))
    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey || (await read($, off))) return next(e)
    const b = normalize(await read($, brief))
    if (b.items.length === 0) return next(e)
    const isMin = await read($, minimised)
    const isOpen = await read($, expanded)
    const { rows, hidden } = visible(b, isOpen)
    const canFold = isOpen && visible(b, false).hidden > 0
    const width = Math.max(20, e.props.bodyColumns - 12)
    const { Box, Button, Link, Text } = $.ui.resolve(e)
    return (
      <Box flexDirection="column" borderStyle="round" borderColor={COLOR} paddingX={1}>
        <Box flexDirection="row" justifyContent="space-between">
          <Box flexDirection="row">
            <Text weight="bold" color={COLOR}>
              Scribe
            </Text>
            {isMin ? <Text dimColor>{`  ${summary(b)}`}</Text> : null}
          </Box>
          <Button key="size" label={isMin ? 'open' : 'minimise'} onPress={() => toggleMinimised($)} />
        </Box>
        {isMin
          ? null
          : rows.map(x => (
              <Box key={x.id} flexDirection="row">
                <Box flexShrink={0}>
                  <Text dimColor>{LABEL[x.kind].padEnd(8)}</Text>
                </Box>
                <Box flexShrink={1}>
                  {x.url === undefined ? (
                    <Text wrap="wrap" maxLines={3}>
                      {x.text}
                    </Text>
                  ) : (
                    <Link href={x.url} label={x.text.slice(0, width)} />
                  )}
                </Box>
              </Box>
            ))}
        {!isMin && hidden > 0 ? <Button key="more" label={`+${hidden} more`} onPress={() => update($, expanded, () => true)} /> : null}
        {!isMin && canFold ? <Button key="less" label="less" onPress={() => update($, expanded, () => false)} /> : null}
      </Box>
    )
  })
}
