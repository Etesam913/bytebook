# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

The codebase uses jj instead of git. Do not use useCallback or useMemo when writing react.js code as react-compiler is being used.

Keep code comments short: one or two lines explaining the non-obvious *why*. Do not write paragraph-length comments or restate what the code does.

Make sure to run `bun check` (or `bun check:fix`) after any major changes. This runs all frontend and backend linters, type checkers, dead code analysis (Knip + Go deadcode), and unit tests concurrently in parallel.

When making changes do not prioritize backwards compatibility. This is not a released product.

## What is Bytebook

Bytebook is a desktop note-taking app for developers built with [Wails v3](https://github.com/wailsapp/wails) (Go backend + React frontend). Notes are stored as Markdown files on disk. The app supports syntax-highlighted code blocks, full-text search via Bleve, and a rich editor built on Lexical.

**Note:** The project uses a local fork of Wails v3. `go.mod` has a `replace` directive pointing to `../wails/v3` — the sibling `wails/` directory must exist for Go builds to work.

- Use object parameters when there are 3 or more parameters in a typescript function.

For example,

```ts
function abc({ a, b, c }: { a: string; b: number; c: boolean });
```

## Architecture

### Two-process model

The app is a Wails v3 desktop app. The Go process runs the backend; the frontend is a React SPA served from the embedded `frontend/dist` asset bundle (in dev mode Vite serves it at port 5173). Communication happens through:

- **Wails service bindings** — Go structs with exported methods are registered as `application.Service` instances in `main.go`. Wails auto-generates TypeScript bindings into `frontend/bindings/`. The frontend imports and calls these directly (e.g., `SetNoteMarkdown(...)` from `@bindings/services/noteservice`).
- **Wails events** — bidirectional event bus. All event name strings are centrally defined in `internal/util/events.go`. The backend emits events (e.g., file watcher changes) and the frontend listens with `useWailsEvent()` (`frontend/src/hooks/events.tsx`).

### Go backend (`internal/`)

| Package      | Responsibility                                                                                                                                                  |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `config/`    | Project path resolution, settings JSON R/W, backend response types                                                                                              |
| `notes/`     | Markdown R/W, file tree queries, file watcher, attachment tags, trash                                                                                           |
| `search/`    | Bleve full-text index: creation, indexing all files, query construction, sorting, saved searches                                                                |
| `events/`    | Listens to Wails app events and updates the search index / triggers UI refreshes                                                                                |
| `ingest/`    | Background bulk import of large folder trees: indexes files and adds watches progressively                                                                      |
| `cloudsync/` | Optional Firestore sync while signed in: reconcile on start, push local changes, pull remote ones                                                               |
| `services/`  | Wails service structs (`NoteService`, `FolderService`, `FileTreeService`, `SearchService`, `SettingsService`, `TagsService`, `NodeService`, `SyncService`) — the RPC surface exposed to the frontend |
| `ui/`        | Window creation and native menus                                                                                                                                |
| `fonts/`     | Lists installed font families for the settings dialog                                                                                                           |
| `apperr/`    | Errors whose messages are safe to show users                                                                                                                    |
| `util/`      | Shared helpers: event name constants, file I/O, formatting, concurrency, SPA middleware                                                                         |
| `testutil/`  | Filesystem fixtures shared by backend tests                                                                                                                     |

The data directory is `~/Library/Application Support/Bytebook/` (macOS only currently). Notes live in a `notes/` subdirectory, structured as `notes/<folder>/<note>.md`.

### React frontend (`frontend/src/`)

**Routing:** `wouter` handles client-side routing. Routes are defined in `utils/routes.ts` (`ROUTE_PATTERNS`). The only content route is `/notes/*` (note or folder view, dispatched by `EditorWrapper`); the catch-all renders `NotFound` for `/404` and other unknown paths. Full-text search runs in the command palette, and saved searches and tags filter the file tree, so neither has its own route.

**State management:**

- **Jotai atoms** (`atoms.ts`) — UI state: sidebar selections and open panels, tree filter, dialog/context-menu state.
- **TanStack Query** — server state (notes content, folder listings, search results). Query keys follow `['resource-name', ...identifiers]` conventions.

**Editor:** Built on Lexical (`@lexical/react`). Key pieces:

- `components/editor/index.tsx` (`NotesEditor`) — the editor shell
- `components/editor/plugins/save.tsx` — dispatches `SAVE_MARKDOWN_CONTENT` Lexical command which converts to Markdown and calls `SetNoteMarkdown` backend binding
- `components/editor/nodes/` — custom Lexical nodes (code blocks, files/attachments, inline equations, links)
- `components/editor/plugins/` — custom plugins (code blocks, file picker, draggable blocks, table of contents, etc.)
- `components/editor/transformers/` — custom Markdown ↔ Lexical transformers

**File tree:** `components/file-tree/` is built on `@pierre/trees`. Updates flow through the tree model (`model.add/remove/move`) driven by Wails file watcher events.

**FilePath / FolderPath:** `utils/path.ts` exports `createFilePath()` and `createFolderPath()` factory functions that return typed path objects (`FilePath` / `FolderPath`). These are used throughout instead of raw strings.

**Backend response pattern:** All backend calls return `BackendResponseWithData<T>` or `BackendResponseWithoutData` (defined in `internal/config/project.go`):

```go
type BackendResponseWithData[T any] struct {
    Success bool   `json:"success"`
    Message string `json:"message"`
    Data    T      `json:"data"`
}
```

### Key libraries

| Layer                   | Library                                | Purpose                         |
| ----------------------- | -------------------------------------- | ------------------------------- |
| Frontend editor         | `lexical` / `@lexical/react`           | Rich text editor framework      |
| Frontend code blocks    | `@uiw/react-codemirror` + CodeMirror 6 | Syntax-highlighted code editing |
| Frontend state          | `jotai`                                | Atom-based UI state             |
| Frontend server state   | `@tanstack/react-query`                | Async data fetching/caching     |
| Frontend routing        | `wouter`                               | Lightweight client-side routing |
| Frontend animation      | `motion` (Motion One)                  | Animations                      |
| Frontend virtualization | `react-virtuoso`                       | Virtualized lists               |
| Frontend styling        | Tailwind CSS v4                        | Utility-first CSS               |
| Backend search          | `github.com/blevesearch/bleve/v2`      | Full-text search index          |
| Backend file events     | `github.com/fsnotify/fsnotify`         | File system watcher             |
