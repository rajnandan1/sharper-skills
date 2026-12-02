export type Kind = 'pr' | 'ticket' | 'decision' | 'fact'

export type Item = {
  id: string
  kind: Kind
  text: string
  key?: string
  url?: string
  seen: number
}

export type Spent = { calls: number; input: number; output: number }

export type Brief = {
  items: Item[]
  closed: string[]
  turn: number
  nextId: number
  seen?: string
  context?: string
  spent: Spent
}

declare module 'claude-code' {
  interface PluginState {
    scribe: { brief: Shaped<Brief>; expanded: boolean; minimised: boolean; off: boolean }
  }
}
