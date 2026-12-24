// engine.go runs sync while a user is signed in: one reconcile on start, then
// local file events pushed up and remote changes pulled down.
//
// Everything that reads or writes the sync state runs on one worker goroutine
// fed by a task queue, so local events and remote changes never interleave.
// The per-note logic those tasks run lives in reconcile.go.

package cloudsync

import (
	"context"
	"errors"
	"fmt"
	"log"
	"path/filepath"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"github.com/etesam913/bytebook/internal/util"
	"github.com/wailsapp/wails/v3/pkg/application"
	"golang.org/x/oauth2"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"
)

var (
	// Edits are uploaded this long after the last write to a note.
	WRITE_DEBOUNCE = 3 * time.Second
	// Failed uploads and a dropped listener are retried after this long.
	RETRY_DELAY = 30 * time.Second
	// Pulls reach back this far before the cursor, since server timestamps
	// can commit slightly out of order.
	CURSOR_OVERLAP = time.Minute
	// On sign-out or quit, pending uploads get this long to finish.
	STOP_TIMEOUT = 5 * time.Second
	// A token this close to expiring is treated as already expired.
	TOKEN_MARGIN = 30 * time.Second
)

const (
	StateOff          = "off"
	StateSyncing      = "syncing"
	StateSynced       = "synced"
	StateError        = "error"
	StateAuthRequired = "auth-required"
)

// ErrAuthRequired means the ID token expired and the frontend must supply a new one.
var ErrAuthRequired = errors.New("sign-in token expired")

// Status is what the frontend shows about sync. Done and Total describe the
// reconcile in progress; TooLarge counts notes skipped for exceeding the size cap.
type Status struct {
	State    string `json:"state"`
	Done     int    `json:"done"`
	Total    int    `json:"total"`
	TooLarge int    `json:"tooLarge"`
	Message  string `json:"message"`
}

func init() {
	application.RegisterEvent[Status](util.EventSyncStatus)
	application.RegisterEvent[application.Void](util.EventSyncAuthRequired)
}

// Engine owns the sync session for whichever user is signed in. With nobody
// signed in it holds no session and every local event is ignored.
type Engine struct {
	projectPath string
	// Opens the remote store; tests replace it with an in-memory one.
	connect func(ctx context.Context, uid string, tokens oauth2.TokenSource) (RemoteStore, error)
	// Notify the frontend; no-ops until ListenToEvents wires them to the app.
	onStatus       func(Status)
	onAuthRequired func()

	// Serialises starting and stopping a session.
	lifecycle sync.Mutex
	// Guards session and status.
	mu      sync.Mutex
	session *session
	status  Status
}

// NewEngine creates an idle engine for the notes under projectPath.
// Returns the engine, which does nothing until SetSession is called.
func NewEngine(projectPath string) *Engine {
	return &Engine{
		projectPath:    projectPath,
		connect:        NewFirestoreStore,
		onStatus:       func(Status) {},
		onAuthRequired: func() {},
		status:         Status{State: StateOff},
	}
}

// ListenToEvents feeds the file watcher's events into the engine and sends the
// engine's status to the frontend.
func (e *Engine) ListenToEvents(app *application.App) {
	e.onStatus = func(status Status) {
		app.Event.EmitEvent(&application.CustomEvent{Name: util.EventSyncStatus, Data: status})
	}
	e.onAuthRequired = func() {
		app.Event.EmitEvent(&application.CustomEvent{Name: util.EventSyncAuthRequired})
	}
	listen(app, util.EventFileCreate, func(items []util.FileCreateEventData) {
		for _, item := range items {
			e.NoteChanged(item.FilePath)
		}
	})

	listen(app, util.EventFileDelete, func(items []util.FileDeleteEventData) {
		for _, item := range items {
			e.NoteChanged(item.FilePath)
		}
	})

	listen(app, util.EventFileWrite, func(items []util.FileWriteEventData) {
		for _, item := range items {
			e.NoteWritten(item.FilePath)
		}
	})

	listen(app, util.EventFileRename, func(items []util.FileRenameEventData) {
		for _, item := range items {
			e.NoteRenamed(item.OldFilePath, item.NewFilePath)
		}
	})

	listen(app, util.EventFolderCreate, func(items []util.FolderCreateEventData) {
		for _, item := range items {
			e.FolderChanged(item.FolderPath)
		}
	})

	listen(app, util.EventFolderDelete, func(items []util.FolderDeleteEventData) {
		for _, item := range items {
			e.FolderChanged(item.FolderPath)
		}
	})

	listen(app, util.EventFolderRename, func(items []util.FolderRenameEventData) {
		for _, item := range items {
			e.FolderRenamed(item.OldFolderPath, item.NewFolderPath)
		}
	})
}

// listen subscribes handle to an app event, ignoring payloads of another type.
func listen[T any](app *application.App, name string, handle func(T)) {
	app.Event.On(name, func(event *application.CustomEvent) {
		if data, ok := event.Data.(T); ok {
			handle(data)
		}
	})
}

type SessionCredentials struct {
	UID     string
	IDToken string
	Expiry  time.Time
}

// SetSession starts syncing for uid, or just replaces the token when uid is
// already syncing. Returns an error when the session could not be started.
func (e *Engine) SetSession(credentials SessionCredentials) error {
	e.lifecycle.Lock()
	defer e.lifecycle.Unlock()

	if current := e.currentSession(); current != nil && current.uid == credentials.UID {
		current.tokens.set(credentials.IDToken, credentials.Expiry)
		log.Printf("[sync] sign-in token refreshed, valid until %s", credentials.Expiry.Local().Format(time.TimeOnly))

		if current.refused.Swap(false) {
			// Access may have been granted since; a full pass finds out.
			current.enqueue(current.reconcile)
			return nil
		}

		// Anything that failed while the token was expired can go through now.
		current.enqueue(current.retryFailed)
		return nil
	}

	e.stop()
	started, err := e.startSession(credentials)
	if err != nil {
		e.setStatus(Status{State: StateError, Message: "Could not start sync"})
		return err
	}

	e.mu.Lock()
	e.session = started
	e.mu.Unlock()
	started.enqueue(started.reconcile)
	started.enqueue(started.startListening)
	return nil
}

// Stop ends the current session after giving pending uploads a moment to
// finish. Local notes are left untouched.
func (e *Engine) Stop() {
	e.lifecycle.Lock()
	defer e.lifecycle.Unlock()
	e.stop()
}

func (e *Engine) stop() {
	e.mu.Lock()
	stopping := e.session
	e.session = nil
	e.mu.Unlock()
	if stopping == nil {
		return
	}
	stopping.shutDown()
	e.setStatus(Status{State: StateOff})
}

// Status reports the latest sync status. Returns StateOff when signed out.
func (e *Engine) Status() Status {
	e.mu.Lock()
	defer e.mu.Unlock()
	return e.status
}

// NoteChanged syncs a note that was just created or deleted on disk.
func (e *Engine) NoteChanged(path string) {
	e.withSession(func(s *session) { enqueueBatched(s, s.syncPaths, normalizePath(path)) })
}

// NoteWritten syncs an edited note once it has been quiet for WRITE_DEBOUNCE.
func (e *Engine) NoteWritten(path string) {
	e.withSession(func(s *session) { s.schedule(normalizePath(path), WRITE_DEBOUNCE) })
}

// NoteRenamed syncs both ends of a rename. Documents are keyed by path, so a
// rename is a new note at the new path and a delete at the old one.
func (e *Engine) NoteRenamed(oldPath, newPath string) {
	e.withSession(func(s *session) {
		enqueueBatched(s, s.syncPaths, normalizePath(newPath), normalizePath(oldPath))
	})
}

// FolderChanged syncs every note under a folder that was created or deleted.
func (e *Engine) FolderChanged(folder string) {
	e.withSession(func(s *session) {
		folder = normalizePath(folder)
		s.enqueue(func() { s.syncFolder(folder) })
	})
}

// FolderRenamed syncs every note under both the new and the old folder path.
func (e *Engine) FolderRenamed(oldFolder, newFolder string) {
	e.withSession(func(s *session) {
		oldFolder, newFolder = normalizePath(oldFolder), normalizePath(newFolder)
		s.enqueue(func() {
			s.syncFolder(newFolder)
			s.syncFolder(oldFolder)
		})
	})
}

func (e *Engine) currentSession() *session {
	e.mu.Lock()
	defer e.mu.Unlock()
	return e.session
}

func (e *Engine) withSession(fn func(*session)) {
	if current := e.currentSession(); current != nil {
		fn(current)
	}
}

func (e *Engine) setStatus(status Status) {
	e.mu.Lock()
	changed := e.status != status
	e.status = status
	e.mu.Unlock()

	if changed {
		e.onStatus(status)
	}
}

// Watcher events use OS separators and a trailing slash on folders; the sync
// state and remote documents use slash-separated paths without one.
func normalizePath(path string) string {
	return strings.TrimSuffix(filepath.ToSlash(path), "/")
}

// session is one signed-in user's sync run, from SetSession until Stop.
type session struct {
	engine *Engine
	uid    string
	state  *State
	remote RemoteStore
	tokens *tokenHolder
	ctx    context.Context
	cancel context.CancelFunc
	queue  *taskQueue
	// The *batch at the back of the queue that can still grow, else nil.
	// Guarded by batchMu, held while queueing so the back cannot change.
	batchMu   sync.Mutex
	openBatch any
	// Closed once the worker has drained the queue and exited.
	workerDone chan struct{}
	// Tracks the listener goroutine.
	listener sync.WaitGroup

	// Pending debounced syncs, keyed by note path.
	timersMu sync.Mutex
	timers   map[string]*time.Timer

	// Worker-only state below: touched solely from queued tasks.
	// Remembers a failed pull until the next successful reconcile.
	reconcileNeedsRetry bool

	// Notes that could not be synced, and notes skipped for being too large.
	// Guarded by outcomesMu because a bulk sync handles several notes at once.
	outcomesMu sync.Mutex
	failed     util.Set[string]
	tooLarge   util.Set[string]
	// Set when the server refuses this user access. Retrying note by note
	// cannot help, so sync pauses until a new token or sign-in arrives.
	refused atomic.Bool
	// Serialises moves to the trash, which pick a free name there before moving.
	trashMu sync.Mutex

	// Keeps per-note activity from replacing the overall reconcile progress.
	reconciling atomic.Bool
	// Counts successful actions since the last log summary.
	actionCounts [ActionConflictCopy + 1]atomic.Int64
}

func (e *Engine) startSession(credentials SessionCredentials) (*session, error) {
	state, err := OpenState(e.projectPath, credentials.UID)
	if err != nil {
		return nil, err
	}

	ctx, cancel := context.WithCancel(context.Background())
	s := &session{
		engine:     e,
		uid:        credentials.UID,
		state:      state,
		ctx:        ctx,
		cancel:     cancel,
		queue:      newTaskQueue(),
		workerDone: make(chan struct{}),
		timers:     map[string]*time.Timer{},
		failed:     util.Set[string]{},
		tooLarge:   util.Set[string]{},
	}

	s.tokens = &tokenHolder{onExpired: s.tokenExpired}
	s.tokens.set(credentials.IDToken, credentials.Expiry)

	s.remote, err = e.connect(ctx, credentials.UID, s.tokens)
	if err != nil {
		cancel()
		if s.remote != nil {
			s.remote.Close()
		}
		state.Close()
		return nil, err
	}

	go func() {
		defer close(s.workerDone)
		s.queue.run()
	}()

	log.Printf("[sync] session started for user %s", credentials.UID)
	return s, nil
}

// enqueue runs task on the worker, then refreshes the status the frontend sees.
// Tasks queued before a stop still run so pending uploads are not lost, but
// become no-ops once the session is cancelled.
func (s *session) enqueue(task func()) {
	s.batchMu.Lock()
	defer s.batchMu.Unlock()
	s.openBatch = nil
	s.pushTask(task)
}

// batch is a queued task that takes more items until it starts or another task
// is queued behind it, so a burst is handled together without jumping the queue.
type batch[T any] struct {
	items []T
}

// enqueueBatched adds items to the batch at the back of the queue, or queues a
// new one that calls run. Each item type must always be given the same run.
func enqueueBatched[T any](s *session, run func([]T), items ...T) {
	s.batchMu.Lock()
	defer s.batchMu.Unlock()
	if open, ok := s.openBatch.(*batch[T]); ok {
		open.items = append(open.items, items...)
		return
	}

	added := &batch[T]{items: items}
	s.openBatch = added
	s.pushTask(func() {
		s.batchMu.Lock()
		if s.openBatch == added {
			s.openBatch = nil
		}
		s.batchMu.Unlock()
		run(added.items)
	})
}

// pushTask is the shared half of enqueue and enqueueBatched. Callers hold batchMu.
func (s *session) pushTask(task func()) {
	s.queue.push(func() {
		if s.ctx.Err() != nil {
			return
		}
		task()
		s.reportStatus()
	})
}

// schedule syncs path after delay, replacing any sync already pending for it.
func (s *session) schedule(path string, delay time.Duration) {
	s.timersMu.Lock()
	defer s.timersMu.Unlock()
	if pending, ok := s.timers[path]; ok {
		pending.Stop()
	}

	var timer *time.Timer
	timer = time.AfterFunc(delay, func() {
		s.timersMu.Lock()
		// A newer schedule for this path may have replaced this timer.
		if s.timers[path] == timer {
			delete(s.timers, path)
		}
		s.timersMu.Unlock()
		enqueueBatched(s, s.syncPaths, path)
	})

	s.timers[path] = timer
}

// flushTimers queues every pending debounced sync right away.
func (s *session) flushTimers() {
	s.timersMu.Lock()
	defer s.timersMu.Unlock()
	for path, timer := range s.timers {
		if timer.Stop() {
			enqueueBatched(s, s.syncPaths, path)
		}
	}
	s.timers = map[string]*time.Timer{}
}

func (s *session) shutDown() {
	s.flushTimers()
	s.queue.close()

	select {
	case <-s.workerDone:
	case <-time.After(STOP_TIMEOUT):
	}

	// Cancelling aborts in-flight requests, turns queued tasks into no-ops and ends the listener.
	s.cancel()
	<-s.workerDone
	s.listener.Wait()

	if err := s.remote.Close(); err != nil {
		log.Printf("Error closing sync connection: %v", err)
	}

	if err := s.state.Close(); err != nil {
		log.Printf("Error closing sync state: %v", err)
	}

	log.Printf("[sync] session stopped for user %s", s.uid)
}

// startListening is what makes another device's changes appear while the app
// is open: it streams documents written after the cursor until the session
// ends, reconnecting after RETRY_DELAY when the stream drops. It is queued
// behind the reconcile so the cursor is current and the backlog was already
// pulled in pages; a listener's first delivery is not paged.
func (s *session) startListening() {
	s.listener.Add(1)
	go func() {
		defer s.listener.Done()
		for {
			if s.refused.Load() {
				// Nothing to listen for until access is restored.
				select {
				case <-s.ctx.Done():
					return
				case <-time.After(RETRY_DELAY):
				}
				continue
			}

			cursor, err := s.state.Cursor()
			if err == nil {
				log.Printf("[sync] listening for changes from other devices")
				err = s.remote.Listen(s.ctx, overlapBefore(cursor), func(doc Doc) {
					enqueueBatched(s, s.applyRemoteDocs, doc)
				})
			}

			if s.ctx.Err() != nil {
				return
			}
			if s.refuse(err) {
				continue
			}

			log.Printf("Sync listener stopped, retrying: %v", err)
			select {
			case <-s.ctx.Done():
				return
			case <-time.After(RETRY_DELAY):
			}

			// Changes may have been missed while disconnected.
			s.enqueue(s.reconcile)
		}
	}()
}

func overlapBefore(cursor time.Time) time.Time {
	if cursor.IsZero() {
		return cursor
	}
	return cursor.Add(-CURSOR_OVERLAP)
}

// refuse pauses sync when err is the server denying this user access, which
// is a problem with the account or the database's security rules rather than
// with any one note. Returns whether err was such a refusal.
func (s *session) refuse(err error) bool {
	if status.Code(err) != codes.PermissionDenied {
		return false
	}

	if !s.refused.Swap(true) {
		log.Printf("Sync paused, the server refused access: %v", err)
	}
	return true
}

func (s *session) tokenExpired() {
	s.engine.setStatus(Status{State: StateAuthRequired, Message: "Sign-in expired"})
	s.engine.onAuthRequired()
}

// reportStatus publishes the outcome of the task that just ran.
func (s *session) reportStatus() {
	s.outcomesMu.Lock()
	failed, tooLarge := len(s.failed), len(s.tooLarge)
	s.outcomesMu.Unlock()

	status := Status{State: StateSynced, TooLarge: tooLarge}
	if failed > 0 {
		status.State = StateError
		status.Message = fmt.Sprintf("%d notes could not be synced; retrying", failed)
	}

	if s.reconcileNeedsRetry {
		status.State = StateError
		status.Message = "Could not reach the sync server; retrying"
	}

	if s.refused.Load() {
		status.State = StateError
		status.Message = "The sync server refused access to your notes"
	}

	if s.tokens.expired() {
		status.State = StateAuthRequired
		status.Message = "Sign-in expired"
	}

	s.engine.setStatus(status)
}

// tokenHolder hands the Firestore client the newest ID token the frontend supplied.
type tokenHolder struct {
	mu     sync.Mutex
	token  string
	expiry time.Time
	// Called once per expired token, so the frontend is asked for a new one only once.
	onExpired func()
	asked     bool
}

func (h *tokenHolder) set(token string, expiry time.Time) {
	h.mu.Lock()
	defer h.mu.Unlock()
	h.token, h.expiry, h.asked = token, expiry, false
}

func (h *tokenHolder) expired() bool {
	h.mu.Lock()
	defer h.mu.Unlock()
	return h.expiredLocked()
}

// expiredLocked treats a token within TOKEN_MARGIN of its expiry as expired. Callers hold mu.
func (h *tokenHolder) expiredLocked() bool {
	return time.Until(h.expiry) < TOKEN_MARGIN
}

// Token implements oauth2.TokenSource. Returns ErrAuthRequired once the token
// has expired, after asking the frontend for a fresh one.
func (h *tokenHolder) Token() (*oauth2.Token, error) {
	h.mu.Lock()
	defer h.mu.Unlock()
	if h.expiredLocked() {
		if !h.asked {
			h.asked = true
			go h.onExpired()
		}
		return nil, ErrAuthRequired
	}

	return &oauth2.Token{AccessToken: h.token, Expiry: h.expiry}, nil
}

// taskQueue runs tasks one at a time, in order, on a single goroutine. It is
// unbounded so a burst of file events never blocks the watcher.
type taskQueue struct {
	mu     sync.Mutex
	wake   *sync.Cond
	tasks  []func()
	busy   bool
	closed bool
}

func newTaskQueue() *taskQueue {
	queue := &taskQueue{}
	queue.wake = sync.NewCond(&queue.mu)
	return queue
}

func (q *taskQueue) push(task func()) {
	q.mu.Lock()
	defer q.mu.Unlock()
	if q.closed {
		return
	}
	q.tasks = append(q.tasks, task)
	q.wake.Broadcast()
}

// run executes tasks until the queue is closed and drained.
func (q *taskQueue) run() {
	for {
		q.mu.Lock()
		for len(q.tasks) == 0 && !q.closed {
			q.wake.Wait()
		}
		if len(q.tasks) == 0 {
			q.mu.Unlock()
			return
		}
		task := q.tasks[0]
		q.tasks = q.tasks[1:]
		q.busy = true
		q.mu.Unlock()

		task()

		q.mu.Lock()
		q.busy = false
		q.wake.Broadcast()
		q.mu.Unlock()
	}
}

// close stops accepting tasks; the ones already queued still run.
func (q *taskQueue) close() {
	q.mu.Lock()
	defer q.mu.Unlock()
	q.closed = true
	q.wake.Broadcast()
}
