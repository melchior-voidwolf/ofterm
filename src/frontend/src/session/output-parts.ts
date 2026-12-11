const ESC = 0x1b
const ST = 0x5c
const BEL = 0x07

const encoder = new TextEncoder()
const decoder = new TextDecoder()

// ESC ] 1337; — the only sequence that needs to be isolated from the output
// stream: @xterm/addon-image decodes it asynchronously, so everything after it
// has to wait. Other ESC/CSI sequences (cursor moves, erase-line, zsh completion
// repaints) must stay in one write, otherwise xterm parses and renders them a
// fragment at a time and the screen visibly jumps.
const OSC_1337 = encoder.encode('\x1b]1337;')

export interface OutputPart {
  data: Uint8Array
  image: boolean
}

export interface OutputParserState {
  pending: Uint8Array
  multipart: { params: string; data: string } | null
}

const EMPTY = new Uint8Array(0)

// splitOutput reassembles iTerm2 MultipartFile streams into a single legacy
// File= OSC before the bytes reach xterm. Doing this in-stream (rather than
// re-writing after FileEnd) preserves the cursor position relative to the
// shell prompt that follows the image.
export function splitOutput(chunk: Uint8Array, state: OutputParserState): OutputPart[] {
  if (state.pending.length) {
    const merged = new Uint8Array(state.pending.length + chunk.length)
    merged.set(state.pending)
    merged.set(chunk, state.pending.length)
    chunk = merged
  }
  state.pending = EMPTY

  const parts: OutputPart[] = []
  const text = (data: Uint8Array) => {
    if (data.length) parts.push({ data, image: false })
  }
  let start = 0
  let i = 0
  let pendingFrom = -1

  while (i < chunk.length) {
    if (chunk[i] !== ESC) {
      i++
      continue
    }
    const available = chunk.length - i - 1
    const prefixBytes = Math.min(available, OSC_1337.length - 1)
    let matches = true
    for (let j = 1; j <= prefixBytes; j++) {
      if (chunk[i + j] !== OSC_1337[j]) {
        matches = false
        break
      }
    }
    if (!matches) {
      // Leave ordinary escapes in the current text run. imgls writes DECSC
      // immediately before each thumbnail, and dropping that byte would make
      // the following DECRC restore a stale cursor and stack all grid rows.
      // xterm parses a CSI split across writes, so a trailing ESC[ is safe to
      // emit here instead of holding it forever.
      i++
      continue
    }
    if (available < OSC_1337.length - 1) {
      // Only a potential OSC 1337 prefix straddles the frame boundary. Hold it
      // so a partial image sequence is never emitted twice.
      text(chunk.subarray(start, i))
      pendingFrom = i
      break
    }

    let end = -1
    let termLen = 1
    for (let j = i + OSC_1337.length; j < chunk.length; j++) {
      if (chunk[j] === BEL) {
        end = j
        termLen = 1
        break
      }
      if (chunk[j] === ESC && chunk[j + 1] === ST) {
        end = j
        termLen = 2
        break
      }
    }
    if (end < 0) {
      text(chunk.subarray(start, i))
      pendingFrom = i
      break
    }

    text(chunk.subarray(start, i))
    const payload = decoder.decode(chunk.subarray(i + OSC_1337.length, end))
    const nextStart = end + termLen
    if (payload.startsWith('MultipartFile=')) {
      state.multipart = { params: payload.slice('MultipartFile='.length), data: '' }
    } else if (state.multipart && payload.startsWith('FilePart=')) {
      state.multipart.data += payload.slice('FilePart='.length)
    } else if (state.multipart && payload === 'FileEnd') {
      parts.push({
        data: encoder.encode(`\x1b]1337;File=${state.multipart.params}:${state.multipart.data}\x07`),
        image: true,
      })
      state.multipart = null
    } else {
      parts.push({
        data: chunk.subarray(i, nextStart),
        image: payload.startsWith('File=') && !/(^|;)inline=0(;|$)/.test(payload),
      })
    }
    i = nextStart
    start = nextStart
  }

  if (pendingFrom >= 0) {
    state.pending = chunk.slice(pendingFrom)
  } else if (start < chunk.length) {
    text(chunk.subarray(start))
  }
  return parts
}

// Adjacent text runs become one xterm write. This also coalesces frames that
// queued up while an inline image was decoding. Never merge across an image:
// the barrier has to keep subsequent text behind the decode.
export function pushOutputParts(queue: OutputPart[], parts: OutputPart[]) {
  for (const part of parts) {
    const last = queue[queue.length - 1]
    if (last && !last.image && !part.image) {
      const merged = new Uint8Array(last.data.length + part.data.length)
      merged.set(last.data)
      merged.set(part.data, last.data.length)
      last.data = merged
    } else {
      queue.push({ ...part })
    }
  }
}
