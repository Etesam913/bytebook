# AGENTS.md

Guidance for coding agents working in this repository (Codex, Claude Code, etc.).

## Project summary

Bytebook is a desktop note-taking app for developers built with **Wails v3**:

- **Go backend** under `internal/`
- **React + TypeScript frontend** under `frontend/`
- Notes are stored as **Markdown files on disk**
- Full-text search uses **Bleve**
- Code blocks provide syntax-highlighted editing.
- The app is **local-first**. Signing in (GCP Identity Platform, via the Firebase JS SDK) is optional and enables note sync with **Firestore**.

Important: the repo uses a **local fork of Wails v3**. `go.mod` includes a `replace` pointing to `../wails/v3`, so the sibling `wails/` directory must exist for Go builds to work.

## Quick commands

### All checks in parallel (recommended)

```bash
bun check       # Run all frontend & backend checks + tests concurrently
bun check:fix   # Auto-fix formatting & lint issues then run checks
bun check:fe    # Frontend checks (Prettier, ESLint, TSGO, Knip, Bun test, Playwright E2E)
bun check:be    # Backend checks only (Go deadcode, Go vet, Go tests)
```

### Go backend

```bash
go mod tidy

# All tests (cached)
gotestsum --format=pkgname --format-icons=hivis ./internal/...

# All tests (no cache)
gotestsum --format=pkgname --format-icons=hivis -- -count=1 ./internal/...

# Single package
go test ./internal/search/...
```

### Frontend

```bash
cd frontend
bun install

# Type-check (tsgo)
bun run tsgo

# Lint / format check
bun run lint:check
bun run format:check

# Unit tests
bun run test:unit
```

## Architecture

### Backend startup and package ownership

`internal/main.go` is the desktop entry point. At startup it:

1. Creates and loads the Bytebook project directory.
2. Opens the Bleve index behind `search.IndexHolder`.
3. Creates the `fsnotify` watcher, directory-watch registry, and bulk-import coordinator.
4. Creates the cloud sync engine (idle until a user signs in) and registers the Wails services from `internal/services/`.
5. Serves the embedded `frontend/dist` application, adding SPA fallback and project-local file middleware.
6. Starts file watching and the initial notes-tree indexing pass once the Wails runtime is ready.

Backend responsibilities are split as follows:

- `internal/services/` — the Wails RPC boundary. Services validate project-relative inputs and orchestrate the domain packages.
- `internal/notes/` — Markdown/file operations, the complete path listing, local media serving, `fsnotify` processing, and hidden metadata sidecars.
- `internal/search/` — Bleve mappings, queries, indexing, sorting, and saved searches. `IndexHolder` coordinates searches with index replacement.
- `internal/ingest/` — bounded background discovery, indexing, and watch registration for startup and newly imported folder trees.
- `internal/events/` — backend reactions to Wails events, including keeping the search index synchronized with file changes.
- `internal/config/` — project paths, persisted settings, and shared backend response types.
- `internal/cloudsync/` — syncs Markdown notes with Firestore while a user is signed in. See "Cloud sync" below.
- `internal/ui/` — native windows and application menus.

### Persistence and synchronization

The project data directory is currently macOS-specific: `~/Library/Application Support/Bytebook/`. Important subdirectories are:

- `notes/` — Markdown notes and arbitrary attachments. A file such as `foo.md` or `photo.png` may have a hidden `.<filename>.json` sidecar for tags.
- `settings/` — application settings.
- `search/` — the Bleve index and saved searches.
- `sync/` — cloud sync bookkeeping: one `<uid>.db` (bbolt) per signed-in account plus this install's `device-id`. Safe to delete; the next sync rebuilds it.

The filesystem is the source of truth for the notes tree. Service mutations write to disk; the watcher batches file/folder events; backend event handlers update Bleve; frontend event hooks invalidate or reconcile TanStack Query data and in-memory UI models. Large startup or folder-import scans go through `BulkImportCoordinator` rather than fanning out watcher work.

### Cloud sync

Sync is optional and only runs while a user is signed in; signed out, `internal/cloudsync` ignores every event and the app is purely local.

- **Session.** The frontend owns sign-in (`frontend/src/utils/firebase-auth.ts`, loaded lazily through `loadFirebaseAuth()` to stay out of the startup bundle). `useSyncSession` (`frontend/src/hooks/sync.tsx`, mounted in `App.tsx`) calls `SyncService.SetAuthSession` with the user's uid and Firebase ID token on sign-in and on every token refresh, and `ClearAuthSession` on sign-out. It refreshes the token shortly before it expires, and again whenever the backend emits `sync:auth-required`. Sync status reaches the UI through the `sync:status` event, mirrored into the `syncStatus` query. The backend connects to Firestore with that token, so the database's security rules apply.
- **Remote layout.** One document per note at `users/<uid>/files/<id>` in database `bytebook`, where `<id>` is the SHA-256 of the notes-relative path. Each document carries the Markdown `content`, a `contentHash`, a `rev` counter that increases by one on every write, a `deleted` flag, and a server `updatedAt`. Deleted notes stay forever as tombstones (content removed); sync never removes a document.
- **Local state.** `sync/<uid>.db` records, per note path, the hash and `rev` at the last sync plus the file's size and modified time, and a cursor (the newest `updatedAt` already pulled).
- **One decision rule.** Every change goes through `Decide` in `decide.go`: the local file changed if its hash differs from the synced hash, and the remote changed if its `rev` differs from the synced `rev`. Clocks are never compared. Differing edits keep both versions (a dated conflict copy), an edit beats a delete, and remote deletes move the local note to the system trash.
- **Flow.** On sign-in the engine runs one reconcile (paged pull of documents since the cursor, then a parallel pass over every local and tracked note), then starts a live listener. While running, file watcher events drive uploads: edits are debounced, creates/deletes/renames go out immediately. A rename is a create at the new path plus a tombstone at the old one.
- **Concurrency.** All sync work runs as tasks on one worker goroutine per session, so local events and remote changes never interleave. The only parallelism is inside a reconcile, where each note path goes to exactly one worker. Preserve this when adding behavior: queue a task with `session.enqueue` rather than touching sync state from another goroutine.
- **Scope.** Only visible `.md` notes sync. Attachments, tag sidecars, and empty folders do not; notes above `MAX_CONTENT_BYTES` are skipped and reported in the status.
- **Testing.** `engine_test.go` runs two engines against an in-memory `RemoteStore`. `remote_smoke_test.go` is the only test that talks to real Firestore and skips unless `BYTEBOOK_SYNC_UID` and `BYTEBOOK_SYNC_ID_TOKEN` are set.

### Frontend data flow

- `frontend/src/main.tsx` creates the global TanStack Query client. Query and mutation failures represented by `QueryError` are surfaced as toasts.
- `frontend/src/App.tsx` owns application-wide event synchronization, routing, the resizable/reorderable sidebar, and global dialog/context-menu/loading overlays.
- `frontend/src/hooks/` is the frontend data layer: hooks call generated Wails bindings, own query/mutation behavior, and subscribe to Wails events.
- `frontend/src/utils/query-keys.ts` is the source of truth for TanStack Query keys. TanStack Query owns backend/server state; Jotai atoms own local and cross-component UI state.
- Exported Go service methods generate TypeScript RPC bindings in `frontend/bindings/`. Regenerate them after changing a service signature or a bound model.
- Custom event names originate in `internal/util/events.go` and are generated into `frontend/bindings/github.com/etesam913/bytebook/internal/util/event-names.ts`; import them from `@bindings/util/event-names`. Payload registration is split across the Go package that owns each payload type so Wails can generate typed event bindings.

### Path conventions

- Routes, persisted settings, watcher payloads, and ordinary service arguments use slashless paths relative to `notes/`.
- The Pierre tree represents folders with a trailing slash. `FileTreeService.GetAllPaths` and frontend path adapters are the explicit tree boundary; normalize with the helpers in `frontend/src/utils/path.ts` instead of ad hoc string handling.
- Use the typed `FilePath` and `FolderPath` objects for frontend navigation and service-facing path work.

## Pages / routes (frontend)

Routes are wired in `frontend/src/App.tsx` using `wouter` + `routeUrls.patterns` (from `frontend/src/utils/routes.ts`). Key pages:

- `/notes/*` → `EditorWrapper`, which selects `NoteRenderer` for files and `FolderRenderer` for folders
- `/404` and `*` → `NotFound`
- `/` (`ROOT`) intentionally renders no main-page component. The initial window opens at `/?restore`, and `useRestoreLastVisitedOnLaunch` replaces it with the latest note/folder when available; manually opened windows remain at the root with the sidebar visible.

Layout note: `FileSidebar` visibility is toggled in `frontend/src/App.tsx` when a note is maximized. Full-text filtering is integrated into the file tree rather than a separate route.

## Key components (frontend)

- `frontend/src/components/editor-wrapper.tsx` (`EditorWrapper`): interprets the wildcard notes route and dispatches to the note editor, folder grid, loading state, or not-found page.
- `frontend/src/components/editor/index.tsx` (`NotesEditor`): composes the Lexical editor, toolbar, title, tags, linked mentions, and plugins for Markdown shortcuts, files, code blocks, links, tables, drag/drop, and persistence. `OnChangePlugin` debounces the `SAVE_MARKDOWN_CONTENT` command; `SavePlugin` serializes Markdown/frontmatter through `NoteService`.
- `frontend/src/components/file-tree/index.tsx` (`FileTree`): the sidebar tree is built with `@pierre/trees`. `useAllPaths()` supplies the canonical filesystem snapshot, while a long-lived Pierre model owns expansion, selection, rename, create, and drag/drop interaction state. Watcher events and completed path refetches reconcile that model.
- `frontend/src/components/file-tree/components/filtered-file-tree.tsx` (`FilteredFileTree`): creates a separate ephemeral, navigation-only Pierre model for advanced/Bleve filter results. The canonical tree stays mounted and hidden so its state and synchronization remain active.
- `frontend/src/components/folder-renderer/` and `frontend/src/components/file-sidebar/sidebar-list/`: folder contents and reusable sidebar lists still use `react-virtuoso`; do not infer that implementation for the Pierre file tree.

## Mermaid diagram (high level)

```mermaid
flowchart LR
  UI["React UI<br/>Wouter + Lexical + Pierre"]
  DATA["Frontend data layer<br/>TanStack Query hooks + Jotai UI state"]
  RPC["Generated Wails bindings"]
  SVC["Go services"]
  DOM["Domain packages<br/>notes / search / ingest"]
  FS["Project files<br/>Markdown + attachments + sidecars"]
  WATCH["fsnotify watcher + Wails events"]
  IDX["Bleve index"]
  SYNC["Cloud sync engine<br/>signed-in only"]
  CLOUD["Firestore<br/>users/uid/files"]

  UI <--> DATA
  DATA <--> RPC
  RPC <--> SVC
  SVC --> DOM
  DOM <--> FS
  DOM <--> IDX
  FS --> WATCH
  WATCH --> DOM
  WATCH --> DATA
  WATCH --> SYNC
  SVC --> SYNC
  SYNC <--> FS
  SYNC <--> CLOUD
```

## Working conventions

- Prefer **small, surgical diffs**; avoid drive-by refactors.
- Use plain `//` or `/* */` comments. Do not use JSDoc tags in comments; TypeScript owns type information.
- The repo uses **jj (Jujutsu)** for version control, not raw git commands.
- Do not prioritize backwards compatibility — this is not a released product.
- Keep event names in `internal/util/events.go` as the source of truth.
- If you change backend services, ensure generated bindings stay in sync (Wails binding generation).

## E2E test scope

- Reserve Playwright E2E tests for **major user workflows**: author and reopen a note, search and open a result, organize files and folders, tag notes, import and open attachments, restore settings, or work across windows.
- A test should complete a meaningful task and verify its result across the relevant UI/data boundaries. Opening a menu, checking a control, or asserting one RPC call is not a complete workflow.
- Before adding an E2E test, find the existing workflow that owns the behavior. Extend it only when the assertion is part of that task; otherwise use a focused unit test when useful, or manual verification for a small visual change.
- **Do not add dedicated E2E specs for small features or individual bug fixes.** Examples: tooltips, drag-preview styling, exact spacing or geometry, focus-only behavior, individual settings fields, menu availability, formatting variants, and niche watcher/event regressions.
- Keep one representative success path per workflow and add recovery coverage only for a consequential failure. Do not multiply browser tests across themes, file types, entry points, syntax variants, or equivalent controls without a distinct workflow-level reason.
- Keep workflows cohesive. Do not concatenate unrelated checks into a long test just to reduce the test count, or move every removed E2E assertion into another test layer automatically.
- The browser harness mocks Wails. Verify submitted save payloads and feed those payloads back through mocked reads when testing reopening; do not claim this proves Go/disk persistence or native-window creation.
- These scope rules take precedence over a generic recommendation to add a regression E2E for every UI bug. Detailed conventions are in `.agents/rules/frontend-testing.md`.

## Rules (`.agents/rules/`)

Detailed, path-scoped coding conventions live in `.agents/rules/` and load automatically when working on matching files (`.claude/rules` is a symlink to it for Claude Code, same as `.claude/skills`):

- `frontend-react.md` — React/TypeScript style: component & prop conventions, no `useCallback`/`useMemo`, Jotai atom placement, Tailwind/`cn()`, path utilities
- `frontend-data-layer.md` — bindings via query hooks, `queryKeys` factory, `QueryError` handling, Wails event constants
- `frontend-testing.md` — `bun:test` unit tests, Playwright e2e, binding regeneration for the mock harness
- `go-backend.md` — `BackendResponse` shape, error wrapping, logging, event emission, test style
