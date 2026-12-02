import type { ProcessRunResult, SessionMessage } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'
import { newLinks, normalize } from '../hooks/brief'

const PR = 'https://github.com/acme/app/pull/42'

const MESSAGES: SessionMessage[] = [
  { role: 'user', text: 'Ship it. Ticket is APP-123.', toolUses: [], uuid: 'u1' },
  {
    role: 'assistant',
    text: 'Opened the PR.',
    toolUses: [{ tool_use_id: 't1', tool: 'Bash', input: { command: 'gh pr create --fill' }, text: PR }],
    uuid: 'a1',
  },
]

const LINKED = 'https://github.com/acme/app/pull/43'

const GREP = `{"type":"pr-link","sessionId":"s1","prNumber":43,"prUrl":"${LINKED}"}\n`

const OPS = { ops: [{ op: 'add', id: '', kind: 'decision', text: 'Ship v0.1.0 without a README.', reason: '' }] }

const candidates = (prompt: string) => [...(prompt.split('Candidates (keep or drop each):\n')[1] ?? '').matchAll(/^(\w+) \[(?:pr|ticket)\]/gm)].map(m => m[1] ?? '')

const verdict = (op: 'keep' | 'drop', reason = '') => (prompt: string) =>
  JSON.stringify({ ops: [...OPS.ops, ...candidates(prompt).map(id => ({ op, id, kind: '', text: '', reason }))] })

const run = (stdout = ''): ProcessRunResult => ({
  exitCode: 0,
  stdout,
  stderr: '',
  isStdoutTruncated: false,
  isStderrTruncated: false,
})

const usage = { input_tokens: 900, output_tokens: 40, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 }

const BAND = {
  plugin: 'scribe',
  component: 'AbovePrompt',
  surface: 'terminal',
  props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 20, bodyColumns: 80, scroll: { offset: 0, bodyRows: 20 }, view: {} },
} as const

test('a turn that opens PRs and makes a decision shows them above the prompt', async ($, on) => {
  mock.store(on)
  const clock = mock.clock(on)
  mock.env(on, { HOME: '/home/me' })
  on('session.id', () => ({ value: 's1' }))
  on('session.root', () => ({ value: '/repo' }))
  on('fs.exists', () => ({ value: true }))
  on('turn.complete', () => ({ text: '' }))
  on('session.messages', () => ({ value: MESSAGES }))
  on('process.run', (_, e) => ({ value: run(e.argv[0] === 'grep' ? GREP : '') }))
  on('model.complete', (_, e) => ({ value: { isAnswered: true, text: verdict('keep')(e.prompt), usage } }))

  await $.turn.complete({ answer: 'done', durationMs: 10, isAborted: false, turnId: 't', reason: 'answer' })
  await clock.advance(1)

  const ui = await $.ui.mount(BAND)
  expect((await ui.find({ type: 'Link', text: /#42/ }))?.props.href).toBe(PR)
  expect((await ui.find({ type: 'Link', text: /#43/ }))?.props.href).toBe(LINKED)
  expect((await ui.find({ type: 'Text', text: /Ship v0.1.0/ }))?.text).toBe('Ship v0.1.0 without a README.')
  expect((await ui.find({ type: 'Text', text: /APP-123/ }))?.text).toBe('APP-123')
  await ui.unmount()
})

test('Haiku takes a PR off the panel once the conversation says it merged', async ($, on) => {
  mock.store(on)
  const clock = mock.clock(on)
  let msgs = MESSAGES
  on('turn.complete', () => ({ text: '' }))
  on('session.messages', () => ({ value: msgs }))
  on('process.run', () => ({ value: run() }))
  on('model.complete', (_, e) => {
    const onPanel = [...(e.prompt.split('Pull requests and tickets on the panel:\n')[1] ?? '').matchAll(/^(pr\d+) \[pr\]/gm)].map(m => m[1] ?? '')
    const ops = e.prompt.includes('is merged') ? onPanel.map(id => ({ op: 'remove', id, kind: '', text: '', reason: 'merged' })) : []
    return { value: { isAnswered: true, text: JSON.stringify({ ops }), usage } }
  })

  await $.turn.complete({ answer: 'done', durationMs: 10, isAborted: false, turnId: 't', reason: 'answer' })
  await clock.advance(1)
  const before = await $.ui.mount(BAND)
  expect((await before.find({ type: 'Link', text: /#42/ }))?.props.href).toBe(PR)
  await before.unmount()

  msgs = [{ role: 'user', text: 'PR 42 is merged.', toolUses: [], uuid: 'u2' }]
  await $.turn.complete({ answer: 'done', durationMs: 10, isAborted: false, turnId: 't', reason: 'answer' })
  await clock.advance(1)
  const after = await $.ui.mount(BAND)
  expect(await after.find({ type: 'Link' })).toBe(undefined)
  await after.unmount()
})

test('an empty brief leaves the band to the engine', async ($, on) => {
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })
  const ui = await $.ui.mount(BAND)
  expect((await ui.find({ type: 'Text' }))?.text).toBe('engine')
  await ui.unmount()
})

test('four PRs fold to three, and the band opens and folds back', async ($, on) => {
  mock.store(on)
  const clock = mock.clock(on)
  const urls = [1, 2, 3, 4].map(n => `https://github.com/acme/app/pull/${n}`)
  on('turn.complete', () => ({ text: '' }))
  on('session.messages', () => ({ value: [{ role: 'user', text: urls.join(' '), toolUses: [], uuid: 'u1' }] }))
  on('process.run', () => ({ value: run() }))
  on('model.complete', (_, e) => ({ value: { isAnswered: true, text: verdict('keep')(e.prompt), usage } }))

  await $.turn.complete({ answer: 'done', durationMs: 10, isAborted: false, turnId: 't', reason: 'answer' })
  await clock.advance(1)

  const ui = await $.ui.mount(BAND)
  expect((await ui.find({ type: 'Button', key: 'more' }))?.props.label).toBe('+1 more')
  await ui.press({ key: 'more' })
  expect(await ui.find({ type: 'Button', key: 'more' })).toBe(undefined)
  await ui.press({ key: 'less' })
  expect((await ui.find({ type: 'Button', key: 'more' }))?.props.label).toBe('+1 more')
  await ui.unmount()
})

const RUN = { origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 80 } } as const

const TURN = { answer: 'done', durationMs: 10, isAborted: false, turnId: 't', reason: 'answer' } as const

function stubTurn(on: Parameters<typeof mock.store>[0]): { calls: number } {
  const seen = { calls: 0 }
  on('turn.complete', () => ({ text: '' }))
  on('session.messages', () => ({ value: MESSAGES }))
  on('process.run', () => ({ value: run() }))
  on('model.complete', (_, e) => {
    seen.calls++
    return { value: { isAnswered: true, text: verdict('keep')(e.prompt), usage } }
  })
  return seen
}

test('minimise folds the panel to its title and a count, and open brings the rows back', async ($, on) => {
  const clock = mock.clock(on)
  mock.store(on)
  stubTurn(on)
  await $.turn.complete(TURN)
  await clock.advance(1)

  const ui = await $.ui.mount(BAND)
  expect((await ui.find({ type: 'Button', key: 'size' }))?.props.label).toBe('minimise')
  await ui.press({ key: 'size' })
  expect(await ui.find({ type: 'Link' })).toBe(undefined)
  expect((await ui.find({ type: 'Text', text: /ticket/ }))?.text).toBe('  1 PR, 1 ticket, 1 note')
  expect((await ui.find({ type: 'Button', key: 'size' }))?.props.label).toBe('open')
  await ui.press({ key: 'size' })
  expect((await ui.find({ type: 'Link', text: /#42/ }))?.props.href).toBe(PR)
  await ui.unmount()
})

test('off in the shared store stops the model calls and hides the panel until /scribe on', async ($, on) => {
  const clock = mock.clock(on)
  mock.store(on, { off: true })
  const seen = stubTurn(on)
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })

  await $.turn.complete(TURN)
  await clock.advance(1)
  expect(seen.calls).toBe(0)
  const before = await $.ui.mount(BAND)
  expect((await before.find({ type: 'Text' }))?.text).toBe('engine')
  await before.unmount()

  expect((await $.command.run({ ...RUN, command: 'scribe', args: 'on' })).text).toContain('on in every session')
  await $.turn.complete(TURN)
  await clock.advance(1)
  expect(seen.calls).toBe(1)
  const after = await $.ui.mount(BAND)
  expect((await after.find({ type: 'Link', text: /#42/ }))?.props.href).toBe(PR)
  await after.unmount()

  expect((await $.command.run({ ...RUN, command: 'scribe', args: 'off' })).text).toContain('off in every session')
  const gone = await $.ui.mount(BAND)
  expect((await gone.find({ type: 'Text' }))?.text).toBe('engine')
  await gone.unmount()
})

test('session start registers /scribe', async ($, on) => {
  const names: string[] = []
  mock.store(on, { off: true })
  on('session.start', () => ({ cwd: '/repo' }))
  on('command.register', (_, e) => {
    names.push(e.name)
    return { value: { command: e.name } }
  })
  await $.session.start({ cwd: '/repo', surface: 'terminal', isInteractive: true })
  expect(names).toEqual(['scribe'])
})

test('a candidate stays off the panel until Haiku keeps it, and a verdict on an unknown id changes nothing', async ($, on) => {
  const clock = mock.clock(on)
  mock.store(on)
  let answer = (_: string) => JSON.stringify({ ops: [{ op: 'keep', id: 'ticket99', kind: '', text: '', reason: '' }] })
  on('turn.complete', () => ({ text: '' }))
  on('session.messages', () => ({ value: [{ role: 'user', text: 'Pick up APP-123 next.', toolUses: [], uuid: 'u1' }] }))
  on('process.run', () => ({ value: run() }))
  on('model.complete', (_, e) => ({ value: { isAnswered: true, text: answer(e.prompt), usage } }))

  await $.turn.complete(TURN)
  await clock.advance(1)
  const before = await $.ui.mount(BAND)
  expect(await before.find({ type: 'Text', text: /APP-123/ })).toBe(undefined)
  await before.unmount()

  answer = verdict('keep')
  await $.turn.complete(TURN)
  await clock.advance(1)
  const after = await $.ui.mount(BAND)
  expect((await after.find({ type: 'Text', text: /APP-123/ }))?.text).toBe('APP-123')
  await after.unmount()
})

test('a dropped candidate stays off, and a later mention shows Haiku the earlier reason', async ($, on) => {
  const clock = mock.clock(on)
  mock.store(on)
  const prompts: string[] = []
  on('turn.complete', () => ({ text: '' }))
  on('session.messages', () => ({ value: [{ role: 'assistant', text: 'I renamed the fixture to APP-123.', toolUses: [], uuid: 'a1' }] }))
  on('process.run', () => ({ value: run() }))
  on('model.complete', (_, e) => {
    prompts.push(e.prompt)
    return { value: { isAnswered: true, text: verdict('drop', 'a test value')(e.prompt), usage } }
  })

  await $.turn.complete(TURN)
  await clock.advance(1)
  await $.turn.complete(TURN)
  await clock.advance(1)

  const ui = await $.ui.mount(BAND)
  expect(await ui.find({ type: 'Text', text: /APP-123/ })).toBe(undefined)
  await ui.unmount()
  expect(prompts[0]).toContain('Claude wrote: "I renamed the fixture to APP-123."')
  expect(prompts[1]).toContain('Earlier dropped: a test value')
})

test('a failed notes call reads the same messages again at the next update', async ($, on) => {
  const clock = mock.clock(on)
  mock.store(on)
  const asked: string[] = []
  const logs: string[] = []
  let isUp = false
  on('turn.complete', () => ({ text: '' }))
  on('ui.log', (_, e) => {
    logs.push(e.text)
    return { value: undefined }
  })
  on('session.messages', (_, e) => {
    asked.push('after' in e && e.after !== undefined ? e.after : 'last')
    return { value: [{ role: 'user', text: 'We will ship on Friday.', toolUses: [], uuid: 'u1' }] }
  })
  on('process.run', () => ({ value: run() }))
  on('model.complete', () => ({
    value: isUp ? { isAnswered: true, text: '{"ops":[]}', usage } : { isAnswered: false, reason: 'aborted', usage },
  }))

  await $.turn.complete(TURN)
  await clock.advance(1)
  isUp = true
  await $.turn.complete(TURN)
  await clock.advance(1)
  await $.turn.complete(TURN)
  await clock.advance(1)

  expect(asked).toEqual(['last', 'last', 'u1'])
  expect(logs[0]).toContain('reads these messages again')
})

test('a PR that Haiku took off stays off when a later gh pr create output names it again', async ($, on) => {
  mock.store(on)
  const clock = mock.clock(on)
  let msgs = MESSAGES
  on('turn.complete', () => ({ text: '' }))
  on('session.messages', () => ({ value: msgs }))
  on('process.run', () => ({ value: run() }))
  on('model.complete', (_, e) => {
    const onPanel = [...(e.prompt.split('Pull requests and tickets on the panel:\n')[1] ?? '').matchAll(/^(pr\d+) \[pr\]/gm)].map(m => m[1] ?? '')
    const ops = e.prompt.includes('is merged') ? onPanel.map(id => ({ op: 'remove', id, kind: '', text: '', reason: 'merged' })) : []
    return { value: { isAnswered: true, text: JSON.stringify({ ops }), usage } }
  })

  await $.turn.complete(TURN)
  await clock.advance(1)
  msgs = [{ role: 'user', text: 'PR 42 is merged.', toolUses: [], uuid: 'u2' }]
  await $.turn.complete(TURN)
  await clock.advance(1)
  msgs = [{ role: 'assistant', text: 'Listed the PRs.', toolUses: [{ tool_use_id: 't2', tool: 'Bash', input: { command: 'gh pr create --fill' }, text: PR }], uuid: 'a2' }]
  await $.turn.complete(TURN)
  await clock.advance(1)

  const ui = await $.ui.mount(BAND)
  expect(await ui.find({ type: 'Link' })).toBe(undefined)
  await ui.unmount()
})

test('Haiku removing a candidate drops it, so a merged PR that was only linked never shows', async ($, on) => {
  const clock = mock.clock(on)
  mock.store(on)
  on('turn.complete', () => ({ text: '' }))
  on('session.messages', () => ({ value: [{ role: 'assistant', text: 'PR https://github.com/acme/app/pull/9 is merged.', toolUses: [], uuid: 'a1' }] }))
  on('process.run', () => ({ value: run() }))
  const prompts: string[] = []
  on('model.complete', (_, e) => {
    prompts.push(e.prompt)
    return { value: { isAnswered: true, text: JSON.stringify({ ops: candidates(e.prompt).map(id => ({ op: 'remove', id, kind: '', text: '', reason: 'merged' })) }), usage } }
  })

  await $.turn.complete(TURN)
  await clock.advance(1)
  await $.turn.complete(TURN)
  await clock.advance(1)

  const ui = await $.ui.mount(BAND)
  expect(await ui.find({ type: 'Link' })).toBe(undefined)
  await ui.unmount()
  expect(prompts[1]).toContain('Earlier dropped: merged')
})

test('a PR that Scribe 0.1.0 saw merged stays off after the upgrade', () => {
  const old = normalize({ items: [], closed: [PR], turn: 3, nextId: 4, spent: { calls: 0, input: 0, output: 0 } })
  expect(old.dropped?.map(d => d.key)).toEqual([PR])
  expect(newLinks(old, [PR])).toEqual([])
})

test('a broken answer that still contains "ops":[] reads the same messages again', async ($, on) => {
  const clock = mock.clock(on)
  mock.store(on)
  const asked: string[] = []
  let answer = '{"ops":[],"extra":}'
  on('turn.complete', () => ({ text: '' }))
  on('session.messages', (_, e) => {
    asked.push('after' in e && e.after !== undefined ? e.after : 'last')
    return { value: [{ role: 'user', text: 'We will ship on Friday.', toolUses: [], uuid: 'u1' }] }
  })
  on('process.run', () => ({ value: run() }))
  on('model.complete', () => ({ value: { isAnswered: true, text: answer, usage } }))

  await $.turn.complete(TURN)
  await clock.advance(1)
  answer = '{"ops":[]}'
  await $.turn.complete(TURN)
  await clock.advance(1)
  await $.turn.complete(TURN)
  await clock.advance(1)

  expect(asked).toEqual(['last', 'last', 'u1'])
})

test('gh pr create --help does not put the PR links it prints on the panel without Haiku', async ($, on) => {
  const clock = mock.clock(on)
  mock.store(on)
  on('turn.complete', () => ({ text: '' }))
  on('session.messages', () => ({
    value: [{ role: 'assistant', text: 'Checked.', toolUses: [{ tool_use_id: 't9', tool: 'Bash', input: { command: 'gh pr create --help; gh pr list' }, text: PR }], uuid: 'a9' }],
  }))
  on('process.run', () => ({ value: run() }))
  on('model.complete', () => ({ value: { isAnswered: true, text: '{"ops":[]}', usage } }))

  await $.turn.complete(TURN)
  await clock.advance(1)

  const ui = await $.ui.mount(BAND)
  expect(await ui.find({ type: 'Link' })).toBe(undefined)
  await ui.unmount()
})

test('/scribe off in another session stops an update that already began, before it calls Haiku', async ($, on) => {
  const clock = mock.clock(on)
  let isOff = false
  let calls = 0
  on('store.get', (_, e) => ({ value: e.key === 'off' ? isOff : undefined }))
  on('store.set', () => ({ value: undefined }))
  on('turn.complete', () => ({ text: '' }))
  on('session.messages', () => {
    isOff = true
    return { value: MESSAGES }
  })
  on('process.run', () => ({ value: run() }))
  on('model.complete', () => {
    calls++
    return { value: { isAnswered: true, text: '{"ops":[]}', usage } }
  })

  await $.turn.complete(TURN)
  await clock.advance(1)

  expect(calls).toBe(0)
})
