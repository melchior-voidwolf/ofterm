// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SessionClient } from './SessionClient'
import { defaultSettings } from '../settings/types'

const clients: SessionClient[] = []

afterEach(() => {
  clients.pop()?.dispose()
  vi.restoreAllMocks()
})

function client() {
  const instance = new SessionClient(defaultSettings, 'dark')
  clients.push(instance)
  return instance
}

// Regression for issue #3: a completion repaint is one logical write. If
// writeOutput splits on every ESC byte, xterm replays the repaint over dozens
// of event-loop turns and the completion menu visibly jumps.
describe('SessionClient output playback', () => {
  it('writes a zsh-style completion repaint in a single xterm write', async () => {
    const instance = client()
    const write = vi.spyOn(instance.terminal, 'write')
    const repaint = '\x1b[?25lcd foo\x1b[2K\x1b[1Gbar\x1b[31mred\x1b[0m\x1b[?25h> '

    ;(instance as unknown as { writeOutput(data: Uint8Array): void }).writeOutput(new TextEncoder().encode(repaint))
    await vi.waitFor(() => expect(write).toHaveBeenCalledTimes(1))

    expect(new TextDecoder().decode(write.mock.calls[0][0] as Uint8Array)).toBe(repaint)
  })

  it('keeps an inline image isolated from the text after it', async () => {
    const instance = client()
    const write = vi.spyOn(instance.terminal, 'write')
    const stream = 'before\x1b]1337;File=name=Zm9v:AA==\x07after'

    ;(instance as unknown as { writeOutput(data: Uint8Array): void }).writeOutput(new TextEncoder().encode(stream))
    await vi.waitFor(() => expect(write).toHaveBeenCalledTimes(2))

    expect(new TextDecoder().decode(write.mock.calls[0][0] as Uint8Array)).toBe('before')
    expect(new TextDecoder().decode(write.mock.calls[1][0] as Uint8Array)).toContain('\x1b]1337;File=')
  })
})
