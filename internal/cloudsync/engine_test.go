package cloudsync

import (
	"context"
	"fmt"
	"os"
	"path/filepath"
	"slices"
	"sort"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"golang.org/x/oauth2"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"
)

// fakeServer is an in-memory stand-in for Firestore shared by every device in a test.
type fakeServer struct {
	mu sync.Mutex
	// docs is keyed by note path, standing in for the path-derived document id.
	docs      map[string]Doc
	clock     time.Time
	listeners map[int]func(Doc)
	nextKey   int
	writes    int
	// written lists every stored document in order.
	written []Doc
	// While holding, writes succeed but listeners are not told until release.
	holding bool
	held    []func()
	// While failing, every write is refused as if the network were down.
	failing bool
	// While refusing, every write is denied as by the security rules.
	refusing bool
	attempts int
}

func newFakeServer() *fakeServer {
	return &fakeServer{
		docs:      map[string]Doc{},
		clock:     time.Date(2026, 11, 22, 0, 0, 0, 0, time.UTC),
		listeners: map[int]func(Doc){},
	}
}

func (f *fakeServer) Write(_ context.Context, doc Doc) error {
	if len(doc.Content) > MAX_CONTENT_BYTES {
		return ErrTooLarge
	}

	f.mu.Lock()
	f.attempts++
	if f.refusing {
		f.mu.Unlock()
		return status.Error(codes.PermissionDenied, "Missing or insufficient permissions.")
	}
	if f.failing {
		f.mu.Unlock()
		return fmt.Errorf("network unreachable")
	}

	if f.docs[doc.Path].Rev != doc.Rev-1 {
		f.mu.Unlock()
		return ErrStale
	}

	f.clock = f.clock.Add(time.Second)
	doc.UpdatedAt = f.clock
	f.docs[doc.Path] = doc
	f.writes++
	f.written = append(f.written, doc)

	listeners := make([]func(Doc), 0, len(f.listeners))
	for _, listener := range f.listeners {
		listeners = append(listeners, listener)
	}

	notify := func() {
		for _, listener := range listeners {
			listener(doc)
		}
	}

	if f.holding {
		f.held = append(f.held, notify)
		f.mu.Unlock()
		return nil
	}

	f.mu.Unlock()
	notify()
	return nil
}

func (f *fakeServer) hold() {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.holding = true
}

func (f *fakeServer) release() {
	f.mu.Lock()
	held := f.held
	f.holding, f.held = false, nil
	f.mu.Unlock()

	for _, notify := range held {
		notify()
	}
}

func (f *fakeServer) setRefusing(refusing bool) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.refusing = refusing
}

func (f *fakeServer) writeAttempts() int {
	f.mu.Lock()
	defer f.mu.Unlock()
	return f.attempts
}

func (f *fakeServer) setFailing(failing bool) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.failing = failing
}

func (f *fakeServer) ChangedSince(_ context.Context, cursor time.Time, onDoc func(Doc)) error {
	f.mu.Lock()
	var docs []Doc
	for _, doc := range f.docs {
		if doc.UpdatedAt.After(cursor) {
			docs = append(docs, doc)
		}
	}

	f.mu.Unlock()

	sort.Slice(docs, func(i, j int) bool { return docs[i].UpdatedAt.Before(docs[j].UpdatedAt) })

	// Called without the lock held, since applying a document can write back.
	for _, doc := range docs {
		onDoc(doc)
	}

	return nil
}

func (f *fakeServer) Listen(ctx context.Context, cursor time.Time, onChange func(Doc)) error {
	f.mu.Lock()
	key := f.nextKey
	f.nextKey++
	f.listeners[key] = onChange
	f.mu.Unlock()

	// A real listener first delivers everything already past the cursor.
	_ = f.ChangedSince(ctx, cursor, onChange)
	<-ctx.Done()

	f.mu.Lock()
	delete(f.listeners, key)
	f.mu.Unlock()

	return nil
}

func (f *fakeServer) Get(_ context.Context, notePath string) (Doc, bool, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	doc, found := f.docs[notePath]
	return doc, found, nil
}

func (f *fakeServer) Close() error { return nil }

// liveDocs returns the content of every document that is not a tombstone, by path.
func (f *fakeServer) liveDocs() map[string]string {
	f.mu.Lock()
	defer f.mu.Unlock()
	live := map[string]string{}

	for _, doc := range f.docs {
		if !doc.Deleted {
			live[doc.Path] = doc.Content
		}
	}
	return live
}

func (f *fakeServer) counts() (listeners, writes int) {
	f.mu.Lock()
	defer f.mu.Unlock()
	return len(f.listeners), f.writes
}

func (f *fakeServer) log() []Doc {
	f.mu.Lock()
	defer f.mu.Unlock()
	return slices.Clone(f.written)
}

// device is one install of the app: its own notes folder and engine.
type device struct {
	t           *testing.T
	engine      *Engine
	projectPath string
}

func newDevice(t *testing.T, server *fakeServer) *device {
	t.Helper()
	projectPath := t.TempDir()
	require.NoError(t, os.MkdirAll(filepath.Join(projectPath, "notes"), 0o755))

	engine := NewEngine(projectPath)

	engine.connect = func(context.Context, string, oauth2.TokenSource) (RemoteStore, error) {
		return server, nil
	}

	t.Cleanup(engine.Stop)
	return &device{t: t, engine: engine, projectPath: projectPath}
}

func (d *device) signIn() {
	d.t.Helper()
	require.NoError(d.t, d.engine.SetSession(SessionCredentials{
		UID:     "user-1",
		IDToken: "token",
		Expiry:  time.Now().Add(time.Hour),
	}))
}

func (d *device) absolute(notePath string) string {
	return filepath.Join(d.projectPath, "notes", filepath.FromSlash(notePath))
}

func (d *device) write(notePath, content string) {
	d.t.Helper()
	require.NoError(d.t, os.MkdirAll(filepath.Dir(d.absolute(notePath)), 0o755))
	require.NoError(d.t, os.WriteFile(d.absolute(notePath), []byte(content), 0o644))
}

// statePath is the sync state file of the account signIn uses.
func (d *device) statePath() string {
	return filepath.Join(d.projectPath, "sync", "user-1.db")
}

// notes returns the content of every Markdown file on the device, by path.
func (d *device) notes() map[string]string {
	d.t.Helper()
	found := map[string]string{}
	root := filepath.Join(d.projectPath, "notes")

	require.NoError(d.t, filepath.WalkDir(root, func(absolute string, entry os.DirEntry, err error) error {
		if err != nil || entry.IsDir() || filepath.Ext(absolute) != ".md" {
			return err
		}
		content, err := os.ReadFile(absolute)
		relative, _ := filepath.Rel(root, absolute)
		found[filepath.ToSlash(relative)] = string(content)
		return err
	}))

	return found
}

func (d *device) idle() bool {
	session := d.engine.currentSession()
	if session == nil {
		return true
	}

	session.timersMu.Lock()
	pending := len(session.timers)
	session.timersMu.Unlock()
	session.queue.mu.Lock()
	defer session.queue.mu.Unlock()

	return pending == 0 && len(session.queue.tasks) == 0 && !session.queue.busy
}

// settle waits until every signed-in device is listening and has nothing left to do.
func settle(t *testing.T, server *fakeServer, devices ...*device) {
	t.Helper()
	signedIn := 0

	for _, d := range devices {
		if d.engine.currentSession() != nil {
			signedIn++
		}
	}

	quiet, lastWrites := 0, -1
	deadline := time.Now().Add(10 * time.Second)

	for time.Now().Before(deadline) {
		listeners, writes := server.counts()
		allIdle := listeners == signedIn && writes == lastWrites

		for _, d := range devices {
			allIdle = allIdle && d.idle()
		}

		lastWrites = writes
		if allIdle {
			quiet++
		} else {
			quiet = 0
		}

		// Several quiet checks in a row, so work handed between devices is not missed.
		if quiet >= 5 {
			return
		}

		time.Sleep(2 * time.Millisecond)
	}

	t.Fatal("devices never settled")
}

func setupEngineTest(t *testing.T) {
	t.Helper()
	trashRoot := t.TempDir()
	t.Setenv("BYTEBOOK_TRASH_DIR", filepath.Join(trashRoot, "trash"))
	t.Setenv("XDG_DATA_HOME", trashRoot)

	debounce, retry := WRITE_DEBOUNCE, RETRY_DELAY
	WRITE_DEBOUNCE, RETRY_DELAY = 5*time.Millisecond, 20*time.Millisecond
	t.Cleanup(func() { WRITE_DEBOUNCE, RETRY_DELAY = debounce, retry })
}

// syncedPair returns two signed-in devices that both already hold note.md.
func syncedPair(t *testing.T) (*fakeServer, *device, *device) {
	t.Helper()
	setupEngineTest(t)
	server := newFakeServer()
	first, second := newDevice(t, server), newDevice(t, server)

	first.write("folder/note.md", "original")
	first.write("other.md", "other")

	first.signIn()
	second.signIn()

	settle(t, server, first, second)
	require.Equal(t, first.notes(), second.notes())

	return server, first, second
}

func TestEngineFirstSync(t *testing.T) {
	t.Run("Uploads existing notes and downloads them on a second device", func(t *testing.T) {
		setupEngineTest(t)
		server := newFakeServer()
		first, second := newDevice(t, server), newDevice(t, server)
		first.write("folder/note.md", "# Hello")
		first.write("folder/image.png", "not a note")

		first.signIn()
		second.signIn()
		settle(t, server, first, second)

		assert.Equal(t, map[string]string{"folder/note.md": "# Hello"}, server.liveDocs())
		assert.Equal(t, map[string]string{"folder/note.md": "# Hello"}, second.notes())
		assert.Equal(t, StateSynced, second.engine.Status().State)
	})

	t.Run("Matches identical notes on both devices without duplicating them", func(t *testing.T) {
		setupEngineTest(t)
		server := newFakeServer()
		first, second := newDevice(t, server), newDevice(t, server)
		first.write("note.md", "same")
		second.write("note.md", "same")
		first.signIn()
		settle(t, server, first)

		second.signIn()
		settle(t, server, first, second)

		assert.Equal(t, map[string]string{"note.md": "same"}, server.liveDocs())
		assert.Equal(t, map[string]string{"note.md": "same"}, second.notes())
	})

	t.Run("Keeps both versions when devices start with different content at one path", func(t *testing.T) {
		setupEngineTest(t)
		server := newFakeServer()
		first, second := newDevice(t, server), newDevice(t, server)
		first.write("note.md", "from first")
		second.write("note.md", "from second")
		first.signIn()
		settle(t, server, first)

		second.signIn()
		settle(t, server, first, second)

		assert.Equal(t, first.notes(), second.notes())
		assert.Len(t, second.notes(), 2)
		assert.Equal(t, "from first", second.notes()["note.md"])
		assert.ElementsMatch(t, []string{"from first", "from second"}, values(second.notes()))
	})

	t.Run("Ignores file events while signed out", func(t *testing.T) {
		setupEngineTest(t)
		server := newFakeServer()
		signedOut := newDevice(t, server)
		signedOut.write("note.md", "local only")

		signedOut.engine.NoteChanged("note.md")
		settle(t, server, signedOut)

		assert.Empty(t, server.liveDocs())
		assert.Equal(t, StateOff, signedOut.engine.Status().State)
	})
}

func TestEngineBulkSync(t *testing.T) {
	// Small intervals so a modest number of notes crosses several flushes.
	smallBatches := func(t *testing.T) {
		flush := STATE_FLUSH_INTERVAL
		STATE_FLUSH_INTERVAL = 7
		t.Cleanup(func() { STATE_FLUSH_INTERVAL = flush })
	}
	manyNotes := func(d *device) map[string]string {
		expected := map[string]string{}
		for i := range 60 {
			notePath := fmt.Sprintf("folder-%d/note-%d.md", i%5, i)
			expected[notePath] = fmt.Sprintf("content %d", i)
			d.write(notePath, expected[notePath])
		}
		return expected
	}

	t.Run("Uploads many notes in parallel and downloads them all on another device", func(t *testing.T) {
		setupEngineTest(t)
		smallBatches(t)
		server := newFakeServer()
		first, second := newDevice(t, server), newDevice(t, server)
		expected := manyNotes(first)

		first.signIn()
		second.signIn()
		settle(t, server, first, second)

		assert.Equal(t, expected, server.liveDocs())
		assert.Equal(t, expected, second.notes())
	})

	t.Run("Counts a note once in the progress when it is on both the device and the server", func(t *testing.T) {
		setupEngineTest(t)
		interval := PROGRESS_INTERVAL
		PROGRESS_INTERVAL = 1
		t.Cleanup(func() { PROGRESS_INTERVAL = interval })
		server := newFakeServer()
		first, second := newDevice(t, server), newDevice(t, server)
		expected := manyNotes(first)
		manyNotes(second)
		first.signIn()
		settle(t, server, first)
		var mu sync.Mutex
		var totals []int
		second.engine.onStatus = func(status Status) {
			if status.State == StateSyncing {
				mu.Lock()
				totals = append(totals, status.Total)
				mu.Unlock()
			}
		}

		second.signIn()
		settle(t, server, first, second)

		mu.Lock()
		defer mu.Unlock()
		require.NotEmpty(t, totals)
		for _, total := range totals {
			assert.Equal(t, len(expected), total)
		}
	})

	t.Run("Remembers a bulk sync, so signing in again transfers nothing", func(t *testing.T) {
		setupEngineTest(t)
		smallBatches(t)
		server := newFakeServer()
		first, second := newDevice(t, server), newDevice(t, server)
		manyNotes(first)
		first.signIn()
		second.signIn()
		settle(t, server, first, second)
		first.engine.Stop()
		second.engine.Stop()
		_, writesBefore := server.counts()

		first.signIn()
		second.signIn()
		settle(t, server, first, second)

		_, writesAfter := server.counts()
		assert.Equal(t, writesBefore, writesAfter)
	})
}

func TestEngineLiveChanges(t *testing.T) {
	t.Run("Sends an edit to the other device after the debounce", func(t *testing.T) {
		setupEngineTest(t)
		server := newFakeServer()
		first, second := newDevice(t, server), newDevice(t, server)
		var liveSyncs atomic.Int32
		first.engine.onStatus = func(status Status) {
			if status.State == StateSyncing && status.Total == 0 {
				liveSyncs.Add(1)
			}
		}
		first.write("folder/note.md", "original")
		first.signIn()
		second.signIn()
		settle(t, server, first, second)
		require.Equal(t, "original", second.notes()["folder/note.md"])
		beforeEdit := liveSyncs.Load()
		first.write("folder/note.md", "edited")

		first.engine.NoteWritten("folder/note.md")
		settle(t, server, first, second)

		assert.Equal(t, "edited", second.notes()["folder/note.md"])
		assert.Equal(t, beforeEdit+1, liveSyncs.Load())
		assert.Equal(t, StateSynced, first.engine.Status().State)
	})

	t.Run("Does not upload a note again when the watcher reports its download", func(t *testing.T) {
		server, first, second := syncedPair(t)
		first.write("folder/note.md", "edited")
		first.engine.NoteWritten("folder/note.md")
		settle(t, server, first, second)
		_, writesBefore := server.counts()

		second.engine.NoteWritten("folder/note.md")
		settle(t, server, first, second)

		_, writesAfter := server.counts()
		assert.Equal(t, writesBefore, writesAfter)
	})

	t.Run("Creates a new note on the other device", func(t *testing.T) {
		server, first, second := syncedPair(t)
		first.write("new.md", "new")

		first.engine.NoteChanged("new.md")
		settle(t, server, first, second)

		assert.Equal(t, "new", second.notes()["new.md"])
	})

	t.Run("Moves a deleted note to the trash on the other device", func(t *testing.T) {
		server, first, second := syncedPair(t)
		require.NoError(t, os.Remove(first.absolute("folder/note.md")))

		first.engine.NoteChanged("folder/note.md")
		settle(t, server, first, second)

		assert.Equal(t, map[string]string{"other.md": "other"}, second.notes())
		assert.Equal(t, map[string]string{"other.md": "other"}, server.liveDocs())
	})

	t.Run("Renames the note on the other device and keeps a single document", func(t *testing.T) {
		server, first, second := syncedPair(t)
		require.NoError(t, os.Rename(first.absolute("folder/note.md"), first.absolute("folder/renamed.md")))

		first.engine.NoteRenamed("folder/note.md", "folder/renamed.md")
		settle(t, server, first, second)

		expected := map[string]string{"folder/renamed.md": "original", "other.md": "other"}
		assert.Equal(t, expected, second.notes())
		assert.Equal(t, expected, server.liveDocs())
	})

	t.Run("Renames every note in a renamed folder", func(t *testing.T) {
		server, first, second := syncedPair(t)
		require.NoError(t, os.Rename(first.absolute("folder"), first.absolute("moved")))

		first.engine.FolderRenamed("folder/", "moved/")
		settle(t, server, first, second)

		assert.Equal(t, map[string]string{"moved/note.md": "original", "other.md": "other"}, second.notes())
	})

	t.Run("Removes every note in a deleted folder", func(t *testing.T) {
		server, first, second := syncedPair(t)
		require.NoError(t, os.RemoveAll(first.absolute("folder")))

		first.engine.FolderChanged("folder/")
		settle(t, server, first, second)

		assert.Equal(t, map[string]string{"other.md": "other"}, second.notes())
	})

	t.Run("Skips a note too large for one document and reports it", func(t *testing.T) {
		server, first, second := syncedPair(t)
		first.write("huge.md", strings.Repeat("x", MAX_CONTENT_BYTES+1))

		first.engine.NoteChanged("huge.md")
		settle(t, server, first, second)

		assert.NotContains(t, second.notes(), "huge.md")
		assert.Equal(t, 1, first.engine.Status().TooLarge)
	})
}

func TestEngineBatches(t *testing.T) {
	const noteCount = 100
	renameEach := func(first *device) {
		for i := range noteCount {
			first.engine.NoteRenamed(fmt.Sprintf("old/note-%d.md", i), fmt.Sprintf("new/note-%d.md", i))
		}
	}
	renameFolder := func(first *device) { first.engine.FolderRenamed("old/", "new/") }

	// pairWithFolder returns two synced devices holding old/note-0.md onwards.
	pairWithFolder := func(t *testing.T) (*fakeServer, *device, *device) {
		setupEngineTest(t)
		server := newFakeServer()
		first, second := newDevice(t, server), newDevice(t, server)
		for i := range noteCount {
			first.write(fmt.Sprintf("old/note-%d.md", i), fmt.Sprintf("content %d", i))
		}
		first.signIn()
		second.signIn()
		settle(t, server, first, second)
		return server, first, second
	}

	for name, rename := range map[string]func(*device){"notes": renameEach, "a folder": renameFolder} {
		t.Run("Uploads the new path before deleting the old one when renaming "+name, func(t *testing.T) {
			server, first, second := pairWithFolder(t)
			before := len(server.log())
			require.NoError(t, os.Rename(first.absolute("old"), first.absolute("new")))

			rename(first)
			settle(t, server, first, second)

			uploaded := map[string]bool{}
			for _, doc := range server.log()[before:] {
				if doc.Deleted {
					assert.True(t, uploaded[strings.Replace(doc.Path, "old/", "new/", 1)], "%s was deleted first", doc.Path)
				} else {
					uploaded[doc.Path] = true
				}
			}
			assert.Len(t, uploaded, noteCount)
			assert.Len(t, second.notes(), noteCount)
			assert.Equal(t, first.notes(), second.notes())
			assert.Equal(t, first.notes(), server.liveDocs())
		})

		t.Run("Finishes after a crash that lost the unsaved sync state while renaming "+name, func(t *testing.T) {
			server, first, second := pairWithFolder(t)
			devices := []*device{first, second}
			saved := map[*device][]byte{}
			for _, d := range devices {
				raw, err := os.ReadFile(d.statePath())
				require.NoError(t, err)
				saved[d] = raw
			}
			before := len(server.log())
			require.NoError(t, os.Rename(first.absolute("old"), first.absolute("new")))
			rename(first)
			require.Eventually(t, func() bool { return len(server.log()) > before+noteCount/2 }, 5*time.Second, 50*time.Microsecond)
			for _, d := range devices {
				d.engine.currentSession().cancel()
				d.engine.Stop()
				require.NoError(t, os.WriteFile(d.statePath(), saved[d], 0o600))
			}

			first.signIn()
			second.signIn()
			settle(t, server, first, second)

			assert.Len(t, first.notes(), noteCount)
			assert.Equal(t, "content 7", first.notes()["new/note-7.md"])
			assert.Equal(t, first.notes(), second.notes())
			assert.Equal(t, first.notes(), server.liveDocs())
		})
	}

	t.Run("Applies a burst of remote changes in order and saves the sync state", func(t *testing.T) {
		server, first, second := pairWithFolder(t)
		server.hold()
		for revision := range 3 {
			for i := range noteCount {
				first.write(fmt.Sprintf("old/note-%d.md", i), fmt.Sprintf("edit %d of %d", revision, i))
				first.engine.NoteChanged(fmt.Sprintf("old/note-%d.md", i))
			}
			settle(t, server, first, second)
		}

		server.release()
		settle(t, server, first, second)

		assert.Equal(t, "edit 2 of 7", second.notes()["old/note-7.md"])
		assert.Equal(t, first.notes(), second.notes())
		state := second.engine.currentSession().state
		assert.Nil(t, state.buffer, "writes after the burst must be saved right away")
		cursor, err := state.Cursor()
		require.NoError(t, err)
		written := server.log()
		assert.True(t, cursor.Equal(written[len(written)-1].UpdatedAt))
	})

	t.Run("Pulls the rest of a burst that a refusal cut short", func(t *testing.T) {
		server, first, second := pairWithFolder(t)
		// The local edit wins over the remote delete, so applying it needs a write.
		server.hold()
		require.NoError(t, os.Remove(first.absolute("old/note-0.md")))
		first.engine.NoteChanged("old/note-0.md")
		settle(t, server, first, second)
		// Enough changes to span more server time than CURSOR_OVERLAP.
		for i := range noteCount {
			first.write(fmt.Sprintf("burst/note-%d.md", i), "new")
		}
		first.engine.FolderChanged("burst")
		settle(t, server, first, second)
		second.write("old/note-0.md", "still wanted")
		server.setRefusing(true)
		server.release()
		require.Eventually(t, func() bool { return strings.Contains(second.engine.Status().Message, "refused access") }, 5*time.Second, time.Millisecond)

		server.setRefusing(false)
		second.signIn()
		settle(t, server, first, second)

		assert.Equal(t, "still wanted", first.notes()["old/note-0.md"])
		assert.Len(t, second.notes(), 2*noteCount)
		assert.Equal(t, first.notes(), second.notes())
	})

	t.Run("Skips what is left of a burst once the session is cancelled", func(t *testing.T) {
		_, _, second := pairWithFolder(t)
		current := second.engine.currentSession()
		before, err := current.state.Cursor()
		require.NoError(t, err)
		current.cancel()

		current.applyRemoteDocs([]Doc{
			{Path: "a.md", Rev: 1, UpdatedAt: before.Add(time.Hour)},
			{Path: "b.md", Rev: 1, UpdatedAt: before.Add(2 * time.Hour)},
		})

		cursor, err := current.state.Cursor()
		require.NoError(t, err)
		assert.True(t, before.Equal(cursor))
		assert.NotContains(t, second.notes(), "b.md")
	})
}

func TestEnqueueBatched(t *testing.T) {
	t.Run("Groups a burst but never moves work ahead of a task queued before it", func(t *testing.T) {
		_, first, _ := syncedPair(t)
		current := first.engine.currentSession()
		var ran []string
		numbers := func(items []int) { ran = append(ran, fmt.Sprint(items)) }
		words := func(items []string) { ran = append(ran, fmt.Sprint(items)) }
		started, release := make(chan struct{}), make(chan struct{})
		current.enqueue(func() { close(started); <-release })
		<-started

		enqueueBatched(current, numbers, 1)
		enqueueBatched(current, numbers, 2, 3)
		enqueueBatched(current, words, "a")
		enqueueBatched(current, numbers, 4)
		current.enqueue(func() { ran = append(ran, "task") })
		enqueueBatched(current, numbers, 5)
		enqueueBatched(current, numbers, 6)
		done := make(chan struct{})
		current.enqueue(func() { close(done) })
		close(release)
		<-done

		assert.Equal(t, []string{"[1 2 3]", "[a]", "[4]", "task", "[5 6]"}, ran)
	})
}

func TestEngineRaces(t *testing.T) {
	t.Run("Converges on one document when two devices create the same path at once", func(t *testing.T) {
		server, first, second := syncedPair(t)
		first.write("same.md", "from first")
		second.write("same.md", "from second")
		server.hold()
		first.engine.NoteChanged("same.md")
		second.engine.NoteChanged("same.md")
		settle(t, server, first, second)

		server.release()
		settle(t, server, first, second)

		assert.Equal(t, first.notes(), second.notes())
		assert.Equal(t, first.notes(), server.liveDocs())
		assert.Len(t, first.notes(), 4)
		assert.ElementsMatch(t, []string{"original", "other", "from first", "from second"}, values(first.notes()))
	})

	t.Run("Converges on one document when both created identical notes at once", func(t *testing.T) {
		server, first, second := syncedPair(t)
		first.write("same.md", "identical")
		second.write("same.md", "identical")
		server.hold()
		first.engine.NoteChanged("same.md")
		second.engine.NoteChanged("same.md")
		settle(t, server, first, second)

		server.release()
		settle(t, server, first, second)

		assert.Equal(t, first.notes(), second.notes())
		assert.Equal(t, first.notes(), server.liveDocs())
		assert.Len(t, first.notes(), 3)
	})
}

func TestEngineFailures(t *testing.T) {
	t.Run("Reports a failed upload and retries it until it succeeds", func(t *testing.T) {
		server, first, second := syncedPair(t)
		server.setFailing(true)
		first.write("new.md", "new")
		first.engine.NoteChanged("new.md")
		require.Eventually(t, func() bool { return first.engine.Status().State == StateError }, 5*time.Second, time.Millisecond)

		server.setFailing(false)
		settle(t, server, first, second)

		assert.Equal(t, "new", second.notes()["new.md"])
		assert.Equal(t, StateSynced, first.engine.Status().State)
	})

	t.Run("Pauses instead of retrying every note when the server refuses access", func(t *testing.T) {
		setupEngineTest(t)
		server := newFakeServer()
		server.setRefusing(true)
		refused := newDevice(t, server)
		for i := range 40 {
			refused.write(fmt.Sprintf("note-%d.md", i), "content")
		}

		refused.signIn()
		// A refused session does not listen, so settle would never see it as ready.
		require.Eventually(t, func() bool { return refused.engine.Status().State == StateError }, 5*time.Second, time.Millisecond)
		// Long enough for several retry rounds, had any been scheduled.
		time.Sleep(10 * RETRY_DELAY)

		assert.LessOrEqual(t, server.writeAttempts(), SYNC_WORKERS)
		assert.Equal(t, StateError, refused.engine.Status().State)
		assert.Contains(t, refused.engine.Status().Message, "refused access")
	})

	t.Run("Resumes with a full pass when a fresh token arrives after a refusal", func(t *testing.T) {
		setupEngineTest(t)
		server := newFakeServer()
		server.setRefusing(true)
		refused := newDevice(t, server)
		refused.write("note.md", "content")
		refused.signIn()
		require.Eventually(t, func() bool { return refused.engine.Status().State == StateError }, 5*time.Second, time.Millisecond)
		server.setRefusing(false)

		refused.signIn()
		settle(t, server, refused)

		assert.Equal(t, map[string]string{"note.md": "content"}, server.liveDocs())
		assert.Equal(t, StateSynced, refused.engine.Status().State)
	})

	t.Run("Retries failed uploads as soon as a fresh token arrives", func(t *testing.T) {
		server, first, second := syncedPair(t)
		retry := RETRY_DELAY
		RETRY_DELAY = time.Hour
		t.Cleanup(func() { RETRY_DELAY = retry })
		server.setFailing(true)
		first.write("new.md", "new")
		first.engine.NoteChanged("new.md")
		require.Eventually(t, func() bool { return first.engine.Status().State == StateError }, 5*time.Second, time.Millisecond)
		server.setFailing(false)

		first.signIn()

		require.Eventually(t, func() bool { return second.notes()["new.md"] == "new" }, 5*time.Second, time.Millisecond)
	})
}

func TestEngineOfflineChanges(t *testing.T) {
	t.Run("Uploads an edit made while signed out", func(t *testing.T) {
		server, first, second := syncedPair(t)
		first.engine.Stop()
		first.write("folder/note.md", "edited offline")

		first.signIn()
		settle(t, server, first, second)

		assert.Equal(t, "edited offline", second.notes()["folder/note.md"])
	})

	t.Run("Propagates a delete made while signed out", func(t *testing.T) {
		server, first, second := syncedPair(t)
		first.engine.Stop()
		require.NoError(t, os.Remove(first.absolute("folder/note.md")))

		first.signIn()
		settle(t, server, first, second)

		assert.Equal(t, map[string]string{"other.md": "other"}, second.notes())
	})

	t.Run("Keeps both versions when two devices edit the same note", func(t *testing.T) {
		server, first, second := syncedPair(t)
		second.engine.Stop()
		first.write("folder/note.md", "first's edit")
		first.engine.NoteWritten("folder/note.md")
		settle(t, server, first)
		second.write("folder/note.md", "second's edit")

		second.signIn()
		settle(t, server, first, second)

		assert.Equal(t, first.notes(), second.notes())
		assert.Len(t, second.notes(), 3)
		assert.Equal(t, "first's edit", second.notes()["folder/note.md"])
		assert.Contains(t, values(second.notes()), "second's edit")
	})

	t.Run("Lets an edit win over a delete made on another device", func(t *testing.T) {
		server, first, second := syncedPair(t)
		second.engine.Stop()
		require.NoError(t, os.Remove(first.absolute("folder/note.md")))
		first.engine.NoteChanged("folder/note.md")
		settle(t, server, first)
		second.write("folder/note.md", "still wanted")

		second.signIn()
		settle(t, server, first, second)

		assert.Equal(t, "still wanted", first.notes()["folder/note.md"])
		assert.Equal(t, first.notes(), second.notes())
	})
}

func TestEngineRecovery(t *testing.T) {
	t.Run("Recreates a note at a path that was deleted earlier", func(t *testing.T) {
		server, first, second := syncedPair(t)
		require.NoError(t, os.Remove(first.absolute("folder/note.md")))
		first.engine.NoteChanged("folder/note.md")
		settle(t, server, first, second)
		second.write("folder/note.md", "back again")

		second.engine.NoteChanged("folder/note.md")
		settle(t, server, first, second)

		assert.Equal(t, "back again", first.notes()["folder/note.md"])
		assert.Equal(t, first.notes(), server.liveDocs())
	})

	t.Run("Uploads a note again when its document vanished from the server", func(t *testing.T) {
		server, first, second := syncedPair(t)
		server.wipe()
		first.write("folder/note.md", "edited after the wipe")

		first.engine.NoteWritten("folder/note.md")
		settle(t, server, first, second)

		assert.Equal(t, map[string]string{"folder/note.md": "edited after the wipe"}, server.liveDocs())
		assert.Equal(t, map[string]string{"folder/note.md": "edited after the wipe", "other.md": "other"}, first.notes())
	})
}

func (f *fakeServer) wipe() {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.docs = map[string]Doc{}
}

func values(notes map[string]string) []string {
	contents := make([]string, 0, len(notes))
	for _, content := range notes {
		contents = append(contents, content)
	}
	return contents
}

func TestTokenHolder(t *testing.T) {
	t.Run("Returns the current token while it is valid", func(t *testing.T) {
		holder := &tokenHolder{onExpired: func() {}}
		holder.set("token", time.Now().Add(time.Hour))

		token, err := holder.Token()

		require.NoError(t, err)
		assert.Equal(t, "token", token.AccessToken)
	})

	t.Run("Asks for a new token once when the current one has expired", func(t *testing.T) {
		asked := make(chan struct{}, 2)
		holder := &tokenHolder{onExpired: func() { asked <- struct{}{} }}
		holder.set("token", time.Now().Add(-time.Minute))

		_, firstErr := holder.Token()
		_, secondErr := holder.Token()

		assert.ErrorIs(t, firstErr, ErrAuthRequired)
		assert.ErrorIs(t, secondErr, ErrAuthRequired)
		<-asked
		select {
		case <-asked:
			t.Fatal("asked for a new token twice")
		case <-time.After(20 * time.Millisecond):
		}
		assert.True(t, holder.expired())
	})
}
