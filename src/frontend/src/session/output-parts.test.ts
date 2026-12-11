import { describe, expect, it } from 'vitest'
import { pushOutputParts, splitOutput, type OutputParserState, type OutputPart } from './output-parts'

const encode = (s: string) => new TextEncoder().encode(s)
const decode = (data: Uint8Array) => new TextDecoder().decode(data)

function freshState(): OutputParserState {
  return { pending: new Uint8Array(0), multipart: null }
}

function bytes(parts: OutputPart[]): Uint8Array {
  const merged = new Uint8Array(parts.reduce((n, part) => n + part.data.length, 0))
  let offset = 0
  for (const part of parts) {
    merged.set(part.data, offset)
    offset += part.data.length
  }
  return merged
}

describe('splitOutput', () => {
  it('keeps a zsh completion repaint in one write', () => {
    const repaint = '\x1b[?25lcd foo\x1b[2K\x1b[1Gbar\x1b[31mred\x1b[0m\x1b[?25h> '
    const parts = splitOutput(encode(repaint), freshState())

    expect(parts).toHaveLength(1)
    expect(parts[0].image).toBe(false)
    expect(decode(bytes(parts))).toBe(repaint)
  })

  it('isolates an inline image without losing the surrounding cursor saves', () => {
    const stream = '\x1b7\x1b]1337;File=name=Zm9v:AA==\x07\x1b8done\n'
    const parts = splitOutput(encode(stream), freshState())

    expect(parts.map((part) => part.image)).toEqual([false, true, false])
    expect(decode(parts[0].data)).toBe('\x1b7')
    expect(decode(parts[2].data)).toBe('\x1b8done\n')
    expect(decode(bytes(parts))).toBe(stream)
  })

  it('reassembles MultipartFile streams split across frames', () => {
    const state = freshState()
    const first = splitOutput(encode('\x1b]1337;MultipartFile=name=Zm9v;inline=1\x1b\\'), state)
    expect(first).toHaveLength(0)

    const second = splitOutput(encode('\x1b]1337;FilePart=AA==\x1b\\\x1b]1337;FileEnd\x1b\\tail'), state)
    expect(second.map((part) => part.image)).toEqual([true, false])
    expect(decode(second[0].data)).toBe('\x1b]1337;File=name=Zm9v;inline=1:AA==\x07')
    expect(decode(second[1].data)).toBe('tail')
  })

  it('holds an incomplete OSC prefix until the next frame', () => {
    const state = freshState()
    const first = splitOutput(encode('abc\x1b]133'), state)
    expect(decode(bytes(first))).toBe('abc')

    const stream = '7;File=foo:AA==\x07done'
    const second = splitOutput(encode(stream), state)
    expect(second.map((part) => part.image)).toEqual([true, false])
    expect(decode(bytes(first.concat(second)))).toBe('abc\x1b]133' + stream)
  })

  it('emits a trailing CSI immediately instead of holding it forever', () => {
    const state = freshState()
    const first = splitOutput(encode('abc\x1b['), state)
    expect(state.pending.length).toBe(0)
    expect(decode(bytes(first))).toBe('abc\x1b[')

    const second = splitOutput(encode('2Kdone'), state)
    expect(second).toHaveLength(1)
    expect(decode(bytes(first.concat(second)))).toBe('abc\x1b[2Kdone')
  })

  it('keeps a trailing cursor-show sequence at the end of a frame', () => {
    const repaint = 'item\x1b[?25h'
    const parts = splitOutput(encode(repaint), freshState())
    expect(decode(bytes(parts))).toBe(repaint)
  })
})

describe('pushOutputParts', () => {
  it('merges adjacent text runs but never across an image', () => {
    const queue: OutputPart[] = [{ data: encode('first'), image: false }]
    pushOutputParts(queue, [
      { data: encode('\x1b[2K'), image: false },
      { data: encode('IMAGE'), image: true },
      { data: encode('last'), image: false },
    ])

    expect(queue).toHaveLength(3)
    expect(decode(bytes(queue))).toBe('first\x1b[2KIMAGE' + 'last')
    expect(queue.map((part) => part.image)).toEqual([false, true, false])
  })
})
