# OFTerm

**Open Fn Terminal — a clean-room, GPL-2.0 terminal for fnOS.**

OFTerm is an independent terminal workspace for [fnOS](https://www.fnnas.com/). It provides an iTerm2-style tab and split-pane interface inside the fnOS desktop window, with a restrained visual system aligned to fnOS and a Go backend that ships as a single static binary.

[中文说明](README-cn.md)

[Homepage](https://melchior-voidwolf.github.io/ofterm/) · [GitHub](https://github.com/melchior-voidwolf/ofterm) · [Releases](https://github.com/melchior-voidwolf/ofterm/releases) · [Issues](https://github.com/melchior-voidwolf/ofterm/issues)

[![Website](https://img.shields.io/badge/website-melchior--voidwolf.github.io%2Fofterm-blue)](https://melchior-voidwolf.github.io/ofterm/)
[![CI](https://github.com/melchior-voidwolf/ofterm/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/melchior-voidwolf/ofterm/actions/workflows/ci.yml)
[![Release](https://github.com/melchior-voidwolf/ofterm/actions/workflows/release.yml/badge.svg)](https://github.com/melchior-voidwolf/ofterm/actions/workflows/release.yml)
[![Latest release](https://img.shields.io/github/v/release/melchior-voidwolf/ofterm?sort=semver&label=release)](https://github.com/melchior-voidwolf/ofterm/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/melchior-voidwolf/ofterm/total?label=downloads)](https://github.com/melchior-voidwolf/ofterm/releases)
[![Stars](https://img.shields.io/github/stars/melchior-voidwolf/ofterm?label=stars)](https://github.com/melchior-voidwolf/ofterm/stargazers)
![License](https://img.shields.io/badge/license-GPL--2.0-blue)
![Platform](https://img.shields.io/badge/platform-x86__64%20%7C%20arm64-lightgrey)

<table>
  <tr>
    <td width="50%" align="center"><img src="ofterm/Preview/1.png" alt="OFTerm split workspace"><br><sub>Split workspace</sub></td>
    <td width="50%" align="center"><img src="ofterm/Preview/2.png" alt="OFTerm color presets"><br><sub>Color presets</sub></td>
  </tr>
  <tr>
    <td width="50%" align="center"><img src="ofterm/Preview/3.png" alt="OFTerm built-in help"><br><sub>Built-in help</sub></td>
    <td width="50%" align="center"><img src="ofterm/Preview/4.png" alt="OFTerm light theme"><br><sub>Light theme</sub></td>
  </tr>
</table>

> **Status:** 1.1.5. The package builds for x86_64 and arm64. Submission to the fnOS app store is in progress; until it is approved, install the `.fpk` from GitHub Releases.

## Design

OFTerm is built around three constraints:

1. **One terminal workspace.** Opening the app enters the terminal directly. There is no local/remote landing page and no application password. Access control belongs to fnOS.
2. **iTerm2-compatible behavior.** Tabs, split panes, draggable dividers, inactive-pane dimming, Monaco 12 defaults, and iTerm2 color presets are part of the product.
3. **Low operational cost.** A single Go binary, no runtime interpreter, no bundled session daemon, no external CDN, and no telemetry.

## Features

### Terminal workspace

- iTerm2-style tabs with close, reorder, and overflow behavior.
- Horizontal and vertical split panes, each with its own PTY session.
- Per-pane floating controls for split and close; draggable dividers.
- Inactive panes are dimmed; the focused pane stays at full contrast.
- No persistent sessions by design. A dropped WebSocket keeps a short grace window for reconnection, then terminates the PTY. Users who need persistence can run `tmux` or `screen` inside the shell.

### Typography and color

- Default terminal font: **Monaco 12**, weight 400, line spacing 1.0, ligatures disabled — matching the iTerm2 default profile.
- Cross-platform fallback: Menlo → SF Mono → DejaVu Sans Mono → JetBrains Mono (bundled, OFL, Latin subset).
- Built-in iTerm2 presets: High Contrast, Regular, Solarized, Dark/Light Background, Pastel, Smooooooh, Solarized Dark/Light, Tango Dark/Light.
- Default theme: **Material Design Colors**.
- Import and export `.itermcolors` files. Imported palettes are stored with the application settings and appear alongside built-in presets.
- Theme-aware chrome: terminal background, divider color, and inactive-pane dimming follow the active palette.

### Terminal capabilities

- xterm.js 6 with WebGL rendering and DOM fallback.
- iTerm2 inline images (OSC 1337, including MultipartFile reassembly) and Sixel.
- OSC 52 clipboard, OSC 9 notifications, file download, and window title.
- Search with iTerm2-style yellow highlights.
- Full-screen applications, mouse reporting, bracketed paste, and Unicode 11 width handling.

### Utilities

`contrib/` contains an iTerm2-compatible utility set. `imgcat`/`imgls` ship as a self-developed Rust binary (`utilities/`): no ImageMagick or sips needed, EXIF orientation handled, animated images preserved, and downscaling happens before transfer. Prebuilt binaries cover five platforms — Linux x86_64/aarch64/armv7 and macOS x86_64/arm64 — and the installer downloads the matching one from GitHub Releases, so it picks the right architecture even inside an SSH session to another machine; if the download fails or nothing matches, it falls back to the shell scripts.

| Command | Purpose |
|---|---|
| `imgcat` | Native (Rust) or shell; downscales before transfer |
| `imgls` | Native (Rust) or shell; adaptive thumbnail grid with filenames under each image |
| `ofn-copy` | OSC 52 clipboard |
| `ofn-notify` | OSC 9 notification |
| `ofn-dl` | Download a file from the shell to the browser |
| `ofn-title` | Set the tab title |
| `ofn-check` | Capability probe |

#### Native Rust image utilities

`imgcat` and `imgls` are a self-developed Rust binary (`utilities/`, GPL-2.0) rather than scripts wrapping an external tool. It ships with the app and needs nothing installed on the target machine.

- **Zero dependencies** — PNG, JPEG, GIF, WebP, AVIF (x86_64/aarch64), BMP, TIFF, ICO, PNM, TGA, DDS, HDR, QOI and EXR decoded in-process.
- **Thumbnails before transfer** — images are downscaled to the terminal's pixel size, so a 12 MB photo costs tens of KB on the wire instead of megabytes.
- **Correct details** — EXIF orientation applied (phone photos are not sideways); animated GIF/WebP passed through untouched; the downscaled copy is only used when it is actually smaller.
- **No silent failures** — output approaches the terminal's 10M-character OSC limit only after progressive shrinking, and an oversized image produces a clear error instead of vanishing.
- **Fast and frugal** — one process for a whole directory, constant-memory base64 streaming.
- **Installs anywhere** — prebuilt binaries cover five platforms (Linux x86_64/aarch64/armv7, macOS x86_64/arm64). The installer picks one with `uname`, downloads it from GitHub Releases, verifies it with `--selftest`, and falls back to the shell scripts if it cannot run.

Measured on a 180-file / 195 MB manga directory:

| Platform | Native | Shell fallback |
|---|---|---|
| Linux x86_64 | 12.1 s, 29 MB peak RSS | 27.9 s, 157 MB |
| macOS arm64 | 5.4 s, 53 MB peak RSS | 23.6 s, 93 MB |

Install from GitHub:

```bash
curl -fsSL https://raw.githubusercontent.com/melchior-voidwolf/ofterm/main/contrib/install-utils.sh | bash
```

## Keyboard shortcuts

Browser-reserved combinations (`Cmd/Ctrl+D`, `Cmd/Ctrl+W`, `Cmd/Ctrl+T`, `Cmd/Ctrl+F`) are intentionally not bound.

| Action | macOS | Windows / Linux |
|---|---|---|
| New tab | `Cmd+Shift+Enter` | `Ctrl+Shift+Enter` |
| Split right | `Cmd+\` | `Ctrl+\` |
| Split down | `Cmd+Option+\` | `Ctrl+Alt+\` |
| Close pane | `Cmd+Shift+X` | `Ctrl+Shift+X` |
| Search | `Cmd+Shift+F` | `Ctrl+Shift+F` |
| Clear screen | `Cmd+Shift+K` | `Ctrl+Shift+K` |

Each pane also exposes split and close controls in its upper-right corner.

## Architecture

```text
cmd/ofterm                 process entry, signals, version
internal/app               wiring and lifecycle
internal/gateway           Unix/TCP listeners, gateway prefix
internal/auth              one-time WebSocket tickets
internal/httpapi           REST API and terminal WebSocket
internal/term              session interface and limits
internal/term/local        PTY, process containment
internal/store             bbolt persistence
internal/web               embedded React build
```

- **Backend:** Go, `CGO_ENABLED=0`, statically linked.
- **Frontend:** React 19 + TypeScript + Vite + xterm.js.
- **Transport:** binary WebSocket frames with sequence numbers, resize, exit, and error control messages.
- **Session model:** one WebSocket maps to one PTY. Disconnect starts a configurable grace timer; reconnect resumes from the last sequence number; expiry terminates the process group.
- **Data:** bbolt under `${TRIM_PKGVAR}`. Settings, snippets, and imported palettes only. No SSH hosts or credentials are stored.
- **Access control:** delegated to fnOS. Gateway mode reads `X-Trim-*` only from the Unix listener; direct mode binds `127.0.0.1` by default and uses the process user. There is no application password.

## Repository layout

```text
fnpack.json                  FnDepot index
ofterm/                      FnDepot app directory (icons, previews, README)
packaging/ofterm/            official fnpack project template
src/backend/                 Go backend
src/frontend/                React frontend
build/architectures.json     architecture matrix (single source of truth)
scripts/build-fpk.mjs        cross-compile + fnpack packaging
themes/                      color data and provenance
contrib/                     iTerm2-compatible utilities
docs/                        architecture, security, privacy, compatibility
```

## Download

- **Stable release (x86_64):** https://github.com/melchior-voidwolf/ofterm/releases/latest/download/ofterm_1.1.5_x86.fpk
- **Stable release (arm64):** https://github.com/melchior-voidwolf/ofterm/releases/latest/download/ofterm_1.1.5_arm.fpk
- **Rolling/prerelease build:** trigger the Release workflow manually in Actions. It publishes to the `release` tag as `0.0.0-dev.<run-number>` (for example `ofterm_0.0.0-dev.123_x86.fpk`).

`fnpack.json` points at the stable release; prerelease builds use the `release` tag explicitly.

### Add OFTerm as a custom app source

This repository is itself a FnDepot-compatible source. In FnDepot, New Store, or Moo, open source management and add either:

- Repository root: `https://github.com/melchior-voidwolf/ofterm`
- Index URL (more stable): `https://raw.githubusercontent.com/melchior-voidwolf/ofterm/main/fnpack.json`

Sync the source, then search for **OFTerm**.

## Build

Requirements: Go 1.27+, Node.js 22+, and the official `fnpack` CLI.

```bash
# 1. Frontend
cd src/frontend
npm ci
npm run build

# 2. Backend (development binary)
cd ../backend
go build -o /tmp/ofterm ./cmd/ofterm

# 3. Packages (x86_64 + arm64)
cd ../..
curl -fsSL -o /tmp/fnpack https://static2.fnnas.com/fnpack/fnpack-1.2.3-darwin-arm64
chmod +x /tmp/fnpack
FNPACK=/tmp/fnpack VERSION=0.1.0 node scripts/build-fpk.mjs --all
```

Artifacts are written to `build/out/ofterm_1.1.5_x86.fpk` and `build/out/ofterm_1.1.5_arm.fpk`.

Local development:

```bash
cd src/backend
go build -o /tmp/ofterm ./cmd/ofterm
OFTERM_MODE=direct OFTERM_LISTEN=127.0.0.1:5122 OFTERM_DATA_DIR=/tmp/ofterm-data /tmp/ofterm serve
```

With the server running, `cd src/frontend && npm run test:completion` checks that a shell completion repaint reaches xterm as one write (see issue #3).

## CI and releases

- `.github/workflows/ci.yml` runs on `main`/`master`/PRs: frontend tests/build, backend vet/tests, a browser completion-rendering regression, and linux cross-compilation. It does not publish packages.
- `.github/workflows/release.yml` runs on `v*` tags and manual dispatch. Tags publish a stable release; manual runs publish a rolling prerelease to the `release` tag as `0.0.0-dev.<run-number>`. Every release runs the same tests as CI before publishing.
- `.github/workflows/pages.yml` publishes `site/` to GitHub Pages whenever the site changes on `main`. The Pages source must be set to **GitHub Actions** once (Settings → Pages).
- Tag builds attach `ofterm_<version>_x86.fpk`, `ofterm_<version>_arm.fpk`, and `SHA256SUMS`; rolling builds use the `0.0.0-dev.<run-number>` version.
- `build/architectures.json` is the only architecture source. Adding a Go-supported target does not require backend changes.

## Security and privacy

- No telemetry, no external analytics, no CDN dependencies.
- No application password. fnOS owns access control; direct mode is loopback-only unless explicitly reconfigured.
- WebSocket authorization uses one-time, short-lived tickets carried in a subprotocol rather than long-lived URL credentials.
- No SSH host or credential storage. Use the system `ssh` client inside the shell.
- Settings and imported themes remain on the NAS.
- See [docs/SECURITY.md](docs/SECURITY.md), [docs/PRIVACY.md](docs/PRIVACY.md), and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Compatibility

- fnOS latest unified-gateway release. `os_min_version` is set only after device validation.
- Browser targets: Safari 15+/iOS 15+, Chrome/Edge 100+, Firefox 100+.
- Architectures: x86_64 and arm64; the build matrix is ready for `linux/loong64` once fnOS exposes the platform value.

## Links

- **Homepage (GitHub Pages):** https://melchior-voidwolf.github.io/ofterm/
- **Source code:** https://github.com/melchior-voidwolf/ofterm
- **Releases:** https://github.com/melchior-voidwolf/ofterm/releases
- **Issue tracker:** https://github.com/melchior-voidwolf/ofterm/issues
- **Utilities documentation:** [docs/UTILITIES.md](docs/UTILITIES.md)
- **Privacy and security:** [docs/PRIVACY.md](docs/PRIVACY.md), [docs/SECURITY.md](docs/SECURITY.md)

## FAQ

**Is OFTerm free?** Yes. OFTerm is open source under GPL-2.0; the source is hosted on GitHub.

**Which systems and architectures are supported?** fnOS with x86_64 and arm64 packages. The browser UI supports Safari 15+, Chrome/Edge 100+, and Firefox 100+.

**Does OFTerm collect telemetry?** No. There is no telemetry, third-party analytics, or CDN dependency. fnOS owns access control, and SSH credentials are never stored by the app.

**How do I install it?** Add the custom app source (`fnpack.json`) in the fnOS App Center, or download the `.fpk` from GitHub Releases.

## License

OFTerm is licensed under the **GNU General Public License v2.0**. See [LICENSE](LICENSE).

Third-party attributions are in [NOTICE](NOTICE) and [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md). iTerm2 is a trademark of George Nachman; OFTerm is not affiliated with or endorsed by iTerm2 or fnOS.

OFTerm is a clean-room implementation. FntermX is not open source; no FntermX code, binary, icon, or other asset is reused. See [docs/CLEANROOM.md](docs/CLEANROOM.md).
