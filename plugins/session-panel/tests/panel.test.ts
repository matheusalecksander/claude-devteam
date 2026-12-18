import { expect, test } from 'claude-code/testing'

import { bar, formatDuration, formatTokens, shortModel, shortType } from '../hooks/register'

test('formata modelos, tipos, barras e números', () => {
  expect(shortModel('claude-haiku-4-5-20251001')).toBe('haiku-4-5')
  expect(shortModel('claude-opus-5-5[1m]')).toBe('opus-5-5')
  expect(shortType('devteam:oracle')).toBe('oracle')
  expect(bar(50, 10)).toBe('█████░░░░░')
  expect(formatTokens(62_400)).toBe('62k')
  expect(formatDuration(75_000)).toBe('1m15s')
})

test('registra o subagent iniciado com seu modelo', async ($, on) => {
  on('agent.spawn', () => ({ model: 'claude-haiku-4-5-20251001', agentId: 'a1' }))

  await $.agent.spawn({ prompt: 'buscar docs', description: 'docs do Laravel', subagentType: 'devteam:librarian' })

  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({
      plugin: 'session-panel',
      surface,
      component: 'Pane',
      requestId: 'session-panel',
      props: { title: 'Sessão', isFocused: false, bodyColumns: 44, placement: 'dock' },
    })
    const drawn = JSON.stringify(await ui.drawn())
    expect(drawn).toContain('librarian')
    expect(drawn).toContain('haiku-4-5')
    expect(drawn).toContain('docs do Laravel')
  }
})
