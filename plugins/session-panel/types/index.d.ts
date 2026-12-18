export type RateWindow = { kind: string; percentUsed: number; resetsAt?: string }

export type Usage = {
  contextTokens?: number
  contextWindow: number
  contextPercent?: number
  rateLimits: RateWindow[]
  costUsd?: number
  mainModel?: string
}

export type AgentRow = {
  id: string
  type: string
  description: string
  model: string
  status: 'running' | 'done' | 'failed'
  startedAt: number
  endedAt?: number
  tokens?: number
}

declare module 'claude-code' {
  interface PluginState {
    'session-panel': { usage: Usage | null; agents: AgentRow[]; now: number }
  }
}
