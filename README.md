## 🟩 Bytebook

- A beautiful fast note-taking app for developers

## 🏗️ Architecture

Bytebook is a local-first desktop app built with **Wails v3** (Go backend + React/TypeScript frontend):

- **Local-first notes:** Notes live on disk as plain Markdown files alongside attachments and hidden tag sidecars. The filesystem is the source of truth—an `fsnotify` file watcher keeps the search index, cloud sync, and UI in sync with any disk change.
- **Backend & UI bridge:** Go services expose typed RPC bindings to the frontend, while backend updates (file changes, search updates, sync status) are pushed to React over Wails events.
- **Full-text search:** Bleve indexes notes and tags in the background on startup and folder imports.
- **Frontend:** Built with React, `wouter` routing, **Lexical** for Markdown and code-block editing, **Pierre** (`@pierre/trees`) for the file tree, TanStack Query for backend state, and Jotai for UI state.
- **Optional cloud sync:** Works 100% offline when signed out. Signing in uses Firebase Auth on the frontend solely to manage the user's ID token; the Go sync engine handles all Firestore reads/writes using revision numbers and a local `bbolt` cache, writing remote updates to disk so the file watcher refreshes the UI automatically.

## 📦 Installation

### Clone the repo

```
git clone https://github.com/etesam913/bytebook.git
```

### Install dependencies

Use Go 1.26 or newer and Bun 1.4.4. The Go module replaces Wails with
`../wails/v3`; check out Wails v3.1.0 there and build the `wails3` CLI from
that checkout so it matches the frontend runtime.

#### Install golang dependencies

```
go mod tidy
```

```
go install gotest.tools/gotestsum@latest
```

#### Installing react dependencies

```
cd frontend && bun install
```

## 🏃‍➡️ Run (in root bytebook/ directory)

```
task dev
```

Or from the frontend directory:

```bash
cd frontend
bun dev
```

On macOS, development launches `bin/Bytebook.dev.app` with its own Bytebook Dev
identity instead of a bare executable associated with the terminal. Wails still
captures logs and restarts the app after Go changes. Development builds enable
the local Wails fork's Web Inspector bridge; use **View → Open Developer Tools**
or **⌥⌘I**. After changing the development build or launch tasks, stop and restart
`bun dev` to apply them.

## 🧪 Tests

Run frontend and backend checks and tests from the repository root:

```bash
bun check
```

Use `bun check:fe` or `bun check:be` to check one layer.
