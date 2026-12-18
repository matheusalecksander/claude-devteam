import { atom, read, update } from 'claude-code'
import type { Register, SessionContextUsage, SessionRateLimit } from 'claude-code'

import type { AgentRow, Usage } from '../types'

const PANE = 'session-panel'
const COLUMNS = 44

const usage = atom({ plugin: 'session-panel', key: 'usage' } as const, null)
const agents = atom({ plugin: 'session-panel', key: 'agents' } as const, [])
const now = atom({ plugin: 'session-panel', key: 'now' } as const, 0)

const WINDOW_LABELS: Record<string, string> = {
  five_hour: 'Sessão (5h)',
  seven_day: 'Semana (7d)',
  spend_limit: 'Gasto',
}

// "claude-haiku-4-5-20251001" -> "haiku-4-5"; "devteam:oracle" -> "oracle"
export const shortModel = (model?: string) =>
  (model ?? '?').replace(/^claude-/, '').replace(/-\d{8}$/, '').replace(/\[.*\]$/, '')
export const shortType = (type: string) => type.split(':').pop() ?? type

export const bar = (percent: number, width: number) => {
  const filled = Math.round((Math.min(100, Math.max(0, percent)) / 100) * width)
  return '█'.repeat(filled) + '░'.repeat(width - filled)
}

const levelColor = (percent: number) => (percent >= 90 ? 'error' : percent >= 70 ? 'warning' : 'success')

const pad2 = (n: number) => String(n).padStart(2, '0')
const WEEKDAYS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']

export const formatReset = (iso: string | undefined, nowMs: number) => {
  if (!iso) return ''
  const at = new Date(iso)
  if (Number.isNaN(at.getTime())) return ''
  const time = `${pad2(at.getHours())}:${pad2(at.getMinutes())}`
  const sameDay = new Date(nowMs).toDateString() === at.toDateString()
  return sameDay ? `reseta ${time}` : `reseta ${WEEKDAYS[at.getDay()]} ${time}`
}

export const formatTokens = (n?: number) =>
  n === undefined ? '?' : n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}M` : n >= 1000 ? `${Math.round(n / 1000)}k` : String(n)

export const formatDuration = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000))
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m${pad2(s % 60)}s`
}

const toUsage = (
  context: SessionContextUsage,
  rateLimits: SessionRateLimit[],
  costUsd: number | undefined,
  previous: Usage | null,
): Usage => ({
  contextTokens: context.tokens,
  contextWindow: context.window,
  contextPercent: context.percent,
  rateLimits: rateLimits.map(({ kind, percentUsed, resetsAt }) => ({ kind, percentUsed, resetsAt })),
  costUsd,
  mainModel: previous?.mainModel,
})

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'painel',
      description: 'Abre o painel de sessão (limites, contexto e subagents)',
    })

    const first = await $.session.usage()
    await update($, usage, prev => toUsage(first.context, first.rateLimits, first.cost?.usd, prev))
    await update($, now, () => Date.now())

    // Keeps the running agents' elapsed time fresh, only while one runs.
    $.clock.every(2000, () => {
      void (async () => {
        const list = await read($, agents)
        if (list.some(agent => agent.status === 'running')) await update($, now, () => Date.now())
      })()
    })

    return next(e)
  })

  // Opens the pane unasked only where it docks as a sidebar (fullscreen layout);
  // on the classic layout it would sit inline above the prompt, so /painel opens it there.
  let autoOpened = false
  on('ui.render', { component: 'AbovePrompt' }, ($, e, next) => {
    if (!autoOpened && e.viewport?.isFullscreen === true) {
      autoOpened = true
      void $.ui.open({ id: PANE, title: 'Sessão', columns: COLUMNS })
    }
    return next(e)
  })

  on('command.run', { command: 'painel' }, async $ => {
    await $.ui.open({ id: PANE, title: 'Sessão', columns: COLUMNS })
    return { text: 'Painel de sessão aberto.' }
  })

  on('session.measure', async ($, e, next) => {
    await update($, usage, prev => toUsage(e.context, e.rateLimits, e.cost?.usd, prev))
    return next(e)
  })

  on('agent.spawn', async ($, e, next) => {
    const result = await next(e)
    if (result.agentId) {
      const row: AgentRow = {
        id: result.agentId,
        type: shortType(e.subagentType),
        description: e.description,
        model: shortModel(result.model),
        status: 'running',
        startedAt: Date.now(),
      }
      await update($, agents, list => [...list.filter(a => a.id !== row.id), row].slice(-30))
      await update($, now, () => Date.now())
    }
    return result
  }).catch(($, e, next) => next(e))

  on('turn.complete', async ($, e, next) => {
    const id = e.agentId
    const tokens = e.usage
      ? e.usage.input_tokens + e.usage.output_tokens + e.usage.cache_read_input_tokens + (e.usage.cache_creation_input_tokens ?? 0)
      : undefined

    if (id) {
      await update($, agents, list =>
        list.map(agent =>
          agent.id === id
            ? {
                ...agent,
                status: e.isAborted ? 'failed' : 'done',
                endedAt: Date.now(),
                tokens: (agent.tokens ?? 0) + (tokens ?? 0),
              }
            : agent,
        ),
      )
    } else if (e.usage?.model) {
      const model = shortModel(e.usage.model)
      await update($, usage, prev => (prev ? { ...prev, mainModel: model } : prev))
    }
    return next(e)
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text } = $.ui.resolve(e)
    const data = await read($, usage)
    const list = await read($, agents)
    const nowMs = (await read($, now)) || Date.now()
    const width = Math.max(20, (e.props.bodyColumns ?? COLUMNS) - 3)
    const barWidth = Math.max(8, width - 18)

    const running = list.filter(agent => agent.status === 'running')
    const finished = list.filter(agent => agent.status !== 'running').slice(-8).reverse()

    return (
      <Box flexDirection="column" paddingLeft={2} paddingRight={1}>
        <Text bold>Limites</Text>
        {(!data || data.rateLimits.length === 0) && <Text dimColor>Sem leitura ainda.</Text>}
        {data?.rateLimits.map(limit => (
          <Box flexDirection="column">
            <Text>
              {(WINDOW_LABELS[limit.kind] ?? limit.kind).padEnd(12)}
              <Text color={levelColor(limit.percentUsed)}>{bar(limit.percentUsed, barWidth - 4)}</Text>
              {` ${Math.round(limit.percentUsed)}%`}
            </Text>
            <Text dimColor>{'            '}{formatReset(limit.resetsAt, nowMs)}</Text>
          </Box>
        ))}

        <Text> </Text>
        <Text bold>Contexto</Text>
        {data ? (
          <Box flexDirection="column">
            <Text>
              <Text color={levelColor(data.contextPercent ?? 0)}>{bar(data.contextPercent ?? 0, barWidth + 8)}</Text>
              {` ${data.contextPercent ?? 0}%`}
            </Text>
            <Text dimColor>
              {formatTokens(data.contextTokens)} / {formatTokens(data.contextWindow)} tokens
              {data.costUsd !== undefined ? ` · US$ ${data.costUsd.toFixed(2)}` : ''}
            </Text>
            {data.mainModel && <Text dimColor>principal: {data.mainModel}</Text>}
          </Box>
        ) : (
          <Text dimColor>Sem leitura ainda.</Text>
        )}

        <Text> </Text>
        <Text bold>Subagents {running.length > 0 ? `(${running.length} rodando)` : ''}</Text>
        {list.length === 0 && <Text dimColor>Nenhum nesta sessão.</Text>}
        {running.map(agent => (
          <Box flexDirection="column">
            <Text>
              <Text color="warning">● </Text>
              <Text bold>{agent.type}</Text>
              <Text color="suggestion"> {agent.model}</Text>
              <Text dimColor> {formatDuration(nowMs - agent.startedAt)}</Text>
            </Text>
            <Text dimColor wrap="truncate-end">
              {'  '}
              {agent.description}
            </Text>
          </Box>
        ))}
        {finished.map(agent => (
          <Text dimColor wrap="truncate-end">
            <Text color={agent.status === 'done' ? 'success' : 'error'}>{agent.status === 'done' ? '✓ ' : '✗ '}</Text>
            {agent.type} {agent.model} {formatDuration((agent.endedAt ?? nowMs) - agent.startedAt)} {formatTokens(agent.tokens)}
          </Text>
        ))}
      </Box>
    )
  })
}
