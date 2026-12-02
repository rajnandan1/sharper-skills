import type { ProcessRunResult, SessionMessage } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'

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

const gh = (state: string): ProcessRunResult => ({
  exitCode: 0,
  stdout: JSON.stringify({ state, title: 'Add the brief' }),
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
  on('process.run', (_, e) => ({ value: e.argv[0] === 'grep' ? { ...gh('OPEN'), stdout: GREP } : gh('OPEN') }))
  on('model.complete', () => ({
    value: { isAnswered: true, text: JSON.stringify(OPS), usage },
  }))

  await $.turn.complete({ answer: 'done', durationMs: 10, isAborted: false, turnId: 't', reason: 'answer' })
  await clock.advance(1)

  const ui = await $.ui.mount(BAND)
  expect((await ui.find({ type: 'Link', text: /#42/ }))?.props.href).toBe(PR)
  expect((await ui.find({ type: 'Link', text: /#43/ }))?.props.href).toBe(LINKED)
  expect((await ui.find({ type: 'Text', text: /Ship v0.1.0/ }))?.text).toBe('Ship v0.1.0 without a README.')
  expect((await ui.find({ type: 'Text', text: /APP-123/ }))?.text).toBe('APP-123')
  await ui.unmount()
})

test('a merged PR leaves the band', async ($, on) => {
  mock.store(on)
  const clock = mock.clock(on)
  on('turn.complete', () => ({ text: '' }))
  on('session.messages', () => ({ value: MESSAGES }))
  on('process.run', () => ({ value: gh('MERGED') }))
  on('model.complete', () => ({ value: { isAnswered: true, text: '{"ops":[]}', usage } }))

  await $.turn.complete({ answer: 'done', durationMs: 10, isAborted: false, turnId: 't', reason: 'answer' })
  await clock.advance(1)

  const ui = await $.ui.mount(BAND)
  expect(await ui.find({ type: 'Link' })).toBe(undefined)
  expect((await ui.find({ type: 'Text', text: /APP-123/ }))?.text).toBe('APP-123')
  await ui.unmount()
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
  on('process.run', () => ({ value: gh('OPEN') }))
  on('model.complete', () => ({ value: { isAnswered: true, text: '{"ops":[]}', usage } }))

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
  on('process.run', () => ({ value: gh('OPEN') }))
  on('model.complete', () => {
    seen.calls++
    return { value: { isAnswered: true, text: JSON.stringify(OPS), usage } }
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

test('a ticket ID that only Claude or the compaction summary mentions stays off the panel', async ($, on) => {
  const clock = mock.clock(on)
  mock.store(on)
  on('turn.complete', () => ({ text: '' }))
  on('session.messages', () => ({
    value: [
      { role: 'user', text: 'This session is being continued from a previous conversation. Earlier work: OLD-7.', toolUses: [], uuid: 'u0' },
      { role: 'user', text: 'Rename the mod.', toolUses: [], uuid: 'u1' },
      { role: 'assistant', text: 'Done. I replaced the real ID with APP-123 in the tests.', toolUses: [], uuid: 'a1' },
    ],
  }))
  on('process.run', () => ({ value: gh('OPEN') }))
  on('model.complete', () => ({ value: { isAnswered: true, text: JSON.stringify(OPS), usage } }))
  await $.turn.complete(TURN)
  await clock.advance(1)

  const ui = await $.ui.mount(BAND)
  expect(await ui.find({ type: 'Text', text: /APP-123|OLD-7/ })).toBe(undefined)
  expect((await ui.find({ type: 'Text', text: /Ship v0.1.0/ }))?.text).toBe('Ship v0.1.0 without a README.')
  await ui.unmount()
})
