// reconcile.go is the per-note work the engine's worker runs: compare the file
// on disk, the sync state and the remote document, ask Decide what to do, and
// carry it out. Every method here runs on the worker goroutine.

package cloudsync

import (
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"io/fs"
	"log"
	"maps"
	"os"
	"path"
	"path/filepath"
	"slices"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"github.com/etesam913/bytebook/internal/config"
	"github.com/etesam913/bytebook/internal/notes"
	"github.com/etesam913/bytebook/internal/notes/trash"
	"github.com/etesam913/bytebook/internal/util"
)

// How many notes a reconcile handles between progress updates to the frontend.
var PROGRESS_INTERVAL = 100

// How many notes a bulk sync handles at the same time. Each upload is a round
// trip to the server, so doing them one by one makes a large first sync take hours.
var SYNC_WORKERS = 32

// How many notes a bulk sync handles between saves of the sync state.
var STATE_FLUSH_INTERVAL = 500

// Log labels of the actions worth a log line.
// ActionNone and ActionRecordOnly transfer nothing, so they stay silent.
var actionLabels = map[Action]string{
	ActionUpload:          "uploaded",
	ActionDownload:        "downloaded",
	ActionTombstoneRemote: "deleted on server",
	ActionTrashLocal:      "moved to trash",
	ActionConflictCopy:    "kept as conflict copy",
}

// logAction counts a finished action and logs it. A reconcile can touch
// thousands of notes, so it logs the counts once at the end instead.
func (s *session) logAction(action Action, notePath string) {
	label, logged := actionLabels[action]
	if !logged {
		return
	}
	s.actionCounts[action].Add(1)
	if !s.reconciling.Load() {
		log.Printf("[sync] %s: %s", label, notePath)
	}
}

// actionSummary describes the actions counted since the last call, and resets them.
func (s *session) actionSummary() string {
	var parts []string
	for action := range s.actionCounts {
		if count := s.actionCounts[action].Swap(0); count > 0 {
			parts = append(parts, fmt.Sprintf("%d %s", count, actionLabels[Action(action)]))
		}
	}
	if len(parts) == 0 {
		return "nothing to transfer"
	}
	return strings.Join(parts, ", ")
}

// localNote is a note as it currently is on disk.
type localNote struct {
	exists  bool
	hash    string
	modTime int64
	size    int64
	// content is nil when the hash came from the sync state instead of a read.
	content []byte
}

// change is everything known about one note when an action is applied to it.
type change struct {
	path  string
	local localNote
	// entry is the synced state for path; its zero value means never synced.
	entry Entry
	// doc is the newest remote document when one was just pulled, else nil.
	doc *Doc
}

// remoteRevision is the newest revision known for the note's document.
func (c change) remoteRevision() int64 {
	if c.doc != nil {
		return c.doc.Rev
	}
	return c.entry.Rev
}

// isNote reports whether path is something sync handles: a visible Markdown file.
func isNote(notePath string) bool {
	return util.IsMarkdownPath(notePath) && !strings.HasPrefix(path.Base(notePath), ".")
}

func hashContent(content []byte) string {
	sum := sha256.Sum256(content)
	return hex.EncodeToString(sum[:])
}

// synced describes entry the way Decide wants it. A deleted entry counts as
// absent but keeps its revision, so the tombstone can be written over.
func synced(entry Entry) Synced {
	return Synced{Exists: entry.Rev > 0 && !entry.Deleted, Hash: entry.Hash, Rev: entry.Rev}
}

// readLocal inspects the note on disk. When its size and modification time
// match the synced entry it reuses that entry's hash instead of reading the file.
func (s *session) readLocal(notePath string, entry Entry) (localNote, error) {
	absolute, err := config.NotesPath(s.engine.projectPath, notePath)
	if err != nil {
		return localNote{}, err
	}

	info, err := os.Stat(absolute)
	if errors.Is(err, fs.ErrNotExist) || (err == nil && info.IsDir()) {
		return localNote{}, nil
	}
	if err != nil {
		return localNote{}, fmt.Errorf("inspecting %q: %w", notePath, err)
	}

	local := localNote{exists: true, modTime: info.ModTime().UnixNano(), size: info.Size()}
	if synced(entry).Exists && entry.ModTime == local.modTime && entry.Size == local.size {
		local.hash = entry.Hash
		return local, nil
	}

	local.content, err = s.readContent(notePath)
	if err != nil {
		return localNote{}, err
	}

	local.hash = hashContent(local.content)
	return local, nil
}

// readContent reads a note's bytes from disk.
func (s *session) readContent(notePath string) ([]byte, error) {
	absolute, err := config.NotesPath(s.engine.projectPath, notePath)
	if err != nil {
		return nil, err
	}

	content, err := notes.ReadMarkdown(absolute)
	if err != nil {
		return nil, fmt.Errorf("reading %q: %w", notePath, err)
	}

	return content, nil
}

// content returns the note's bytes, reading the file if readLocal skipped it.
func (s *session) content(c change) ([]byte, error) {
	if c.local.content != nil {
		return c.local.content, nil
	}
	return s.readContent(c.path)
}

// deletedEntry is the synced state of a note whose document is a tombstone.
func deletedEntry(rev int64) Entry {
	return Entry{Rev: rev, Deleted: true}
}

// syncPath handles a local event for one note. No remote document was pulled,
// so the remote is taken to be where the sync state last saw it.
func (s *session) syncPath(notePath string) {
	s.reconcileNote(notePath, nil)
}

// applyRemote handles one document pulled from the server.
func (s *session) applyRemote(doc Doc) {
	if _, err := config.NotesPath(s.engine.projectPath, doc.Path); err != nil {
		log.Printf("Ignoring remote note with an unsafe path %q: %v", doc.Path, err)
		return
	}
	s.reconcileNote(doc.Path, &doc)
}

// applyRemoteDocs handles documents the listener delivered, oldest first.
func (s *session) applyRemoteDocs(docs []Doc) {
	s.buffered(func(step func()) {
		for _, doc := range docs {
			s.applyRemote(doc)
			// Leave the cursor behind anything skipped, so it is pulled again.
			if s.ctx.Err() != nil || s.refused.Load() {
				return
			}
			s.advanceCursor(doc.UpdatedAt)
			step()
		}
	})
}

// reconcileNote gathers the three views of one note and applies what Decide picks.
func (s *session) reconcileNote(notePath string, doc *Doc) {
	if !isNote(notePath) || s.refused.Load() {
		return
	}

	entry, _, err := s.state.Get(notePath)
	if err != nil {
		s.fail(notePath, err)
		return
	}

	if doc != nil && doc.Rev <= entry.Rev {
		// Already applied: this device's own write echoing back, or a re-read.
		return
	}

	local, err := s.readLocal(notePath, entry)
	if err != nil {
		s.fail(notePath, err)
		return
	}

	// With no pulled document, the remote is assumed unchanged since the last sync.
	remote := Remote{Rev: entry.Rev, Hash: entry.Hash, Deleted: entry.Deleted}
	if doc != nil {
		remote = Remote{Rev: doc.Rev, Hash: doc.Hash, Deleted: doc.Deleted}
	}

	action := Decide(Local{Exists: local.exists, Hash: local.hash}, synced(entry), remote)
	if action != ActionNone && action != ActionRecordOnly && !s.reconciling.Load() {
		s.engine.setStatus(Status{State: StateSyncing})
	}

	s.apply(action, change{path: notePath, local: local, entry: entry, doc: doc})
}

// apply carries out one action for one note.
func (s *session) apply(action Action, c change) {
	var err error
	switch action {
	case ActionNone:
		err = s.refreshEntry(c)
	case ActionUpload:
		err = s.upload(c)
	case ActionDownload:
		err = s.download(c)
	case ActionTombstoneRemote:
		err = s.tombstone(c)
	case ActionTrashLocal:
		err = s.trashLocal(c)
	case ActionRecordOnly:
		err = s.recordOnly(c)
	case ActionConflictCopy:
		err = s.keepBoth(c)
	}

	switch {
	case err == nil:
		s.logAction(action, c.path)
		s.setOutcome(c.path, noteOutcome{})
	case errors.Is(err, ErrStale):
		// The server is ahead of what this device knew, so look at what is there.
		log.Printf("[sync] server has a newer version, catching up: %s", c.path)
		s.catchUp(c.path)
	case errors.Is(err, ErrTooLarge):
		if !s.reconciling.Load() {
			log.Printf("[sync] skipped, too large to sync: %s", c.path)
		}
		s.setOutcome(c.path, noteOutcome{tooLarge: true})
	default:
		s.fail(c.path, err)
	}
}

// catchUp runs after a write was refused as stale: what this device remembers
// about the note's document is wrong, so it forgets that and reconciles the
// note against whatever the server holds now.
func (s *session) catchUp(notePath string) {
	doc, found, err := s.remote.Get(s.ctx, notePath)
	if err == nil {
		err = s.state.Delete(notePath)
	}

	if err != nil {
		s.fail(notePath, err)
		return
	}

	if found {
		s.applyRemote(doc)
		return
	}

	// No document at all: the note uploads again from revision 1.
	s.syncPath(notePath)
}

// refreshEntry updates the stored size and modification time for a note whose
// content is unchanged, so the next sync can skip reading it.
func (s *session) refreshEntry(c change) error {
	if !c.local.exists || !synced(c.entry).Exists || (c.entry.ModTime == c.local.modTime && c.entry.Size == c.local.size) {
		return nil
	}
	c.entry.ModTime, c.entry.Size = c.local.modTime, c.local.size
	return s.state.Put(c.path, c.entry)
}

func (s *session) upload(c change) error {
	content, err := s.content(c)
	if err != nil {
		return err
	}

	doc := Doc{
		Path:    c.path,
		Content: string(content),
		Hash:    hashContent(content),
		Rev:     c.remoteRevision() + 1,
	}

	if err := s.remote.Write(s.ctx, doc); err != nil {
		return err
	}

	return s.state.Put(c.path, Entry{Hash: doc.Hash, Rev: doc.Rev, ModTime: c.local.modTime, Size: c.local.size})
}

func (s *session) download(c change) error {
	absolute, err := config.NotesPath(s.engine.projectPath, c.path)
	if err != nil {
		return err
	}

	if err := os.MkdirAll(filepath.Dir(absolute), 0o755); err != nil {
		return fmt.Errorf("creating folder for %q: %w", c.path, err)
	}

	content := []byte(c.doc.Content)
	if err := notes.WriteMarkdown(absolute, content); err != nil {
		return fmt.Errorf("writing %q: %w", c.path, err)
	}

	info, err := os.Stat(absolute)
	if err != nil {
		return fmt.Errorf("inspecting %q: %w", c.path, err)
	}

	// The watcher reports this write next; the entry recorded here is what
	// makes that event a no-op instead of an upload.
	return s.state.Put(c.path, Entry{
		Hash:    hashContent(content),
		Rev:     c.doc.Rev,
		ModTime: info.ModTime().UnixNano(),
		Size:    info.Size(),
	})
}

// tombstone replaces the note's document with a tombstone after a local delete.
func (s *session) tombstone(c change) error {
	doc := Doc{Path: c.path, Rev: c.remoteRevision() + 1, Deleted: true}
	if err := s.remote.Write(s.ctx, doc); err != nil {
		return err
	}

	return s.state.Put(c.path, deletedEntry(doc.Rev))
}

// trashLocal applies a remote delete by moving the note to the system trash,
// never deleting it outright.
func (s *session) trashLocal(c change) error {
	s.trashMu.Lock()
	defer s.trashMu.Unlock()

	if _, err := trash.MoveNotesToTrash(s.engine.projectPath, []string{c.path}); err != nil {
		return fmt.Errorf("moving %q to trash: %w", c.path, err)
	}

	return s.state.Put(c.path, deletedEntry(c.doc.Rev))
}

// recordOnly notes that both sides already agree, without transferring anything.
func (s *session) recordOnly(c change) error {
	if c.doc == nil {
		return nil
	}

	if c.doc.Deleted || !c.local.exists {
		return s.state.Put(c.path, deletedEntry(c.doc.Rev))
	}

	return s.state.Put(c.path, Entry{Hash: c.local.hash, Rev: c.doc.Rev, ModTime: c.local.modTime, Size: c.local.size})
}

// keepBoth resolves two differing edits: the local version is saved beside the
// note as a conflict copy, and the note itself takes the remote version.
func (s *session) keepBoth(c change) error {
	content, err := s.content(c)
	if err != nil {
		return err
	}

	extension := path.Ext(c.path)
	stamp := time.Now().Format("2006-01-02 150405")
	copyPath := fmt.Sprintf("%s (conflict %s)%s", strings.TrimSuffix(c.path, extension), stamp, extension)

	absolute, err := config.NotesPath(s.engine.projectPath, copyPath)
	if err != nil {
		return err
	}

	if absolute, err = util.CreateUniqueNameForFileIfExists(absolute); err != nil {
		return fmt.Errorf("naming conflict copy of %q: %w", c.path, err)
	}

	if err := notes.WriteMarkdown(absolute, content); err != nil {
		return fmt.Errorf("writing conflict copy of %q: %w", c.path, err)
	}

	if err := s.download(c); err != nil {
		return err
	}

	// Upload the copy now instead of waiting for the watcher to report it.
	relative, err := filepath.Rel(config.NotesDir(s.engine.projectPath), absolute)
	if err != nil {
		return err
	}
	s.syncPath(filepath.ToSlash(relative))
	return nil
}

// fail records that a note could not be synced and schedules another attempt.
func (s *session) fail(notePath string, err error) {
	if s.ctx.Err() != nil || s.refuse(err) {
		return
	}
	log.Printf("Error syncing %s: %v", notePath, err)
	s.setOutcome(notePath, noteOutcome{failed: true})
	s.schedule(notePath, RETRY_DELAY)
}

// retryFailed re-attempts every failed note now, without waiting for its timer.
func (s *session) retryFailed() {
	s.outcomesMu.Lock()
	failed := slices.Collect(maps.Keys(s.failed))
	s.outcomesMu.Unlock()
	s.syncPaths(failed)
}

type noteOutcome struct {
	failed   bool
	tooLarge bool
}

// setOutcome records how the latest attempt at a note ended.
func (s *session) setOutcome(notePath string, outcome noteOutcome) {
	s.outcomesMu.Lock()
	defer s.outcomesMu.Unlock()
	setMembership(s.failed, notePath, outcome.failed)
	setMembership(s.tooLarge, notePath, outcome.tooLarge)
}

func setMembership(set util.Set[string], value string, member bool) {
	if member {
		set.Add(value)
	} else {
		set.Remove(value)
	}
}

// syncFolder syncs every note under a folder, whether it is on disk or only
// in the sync state (as after the folder was deleted or renamed away).
func (s *session) syncFolder(folder string) {
	s.syncPaths(slices.Collect(maps.Keys(s.notePathsUnder(folder))))
}

// syncPaths syncs several notes at once. Notes on disk go before missing ones:
// an interrupted move then leaves a duplicate, not a lost note.
func (s *session) syncPaths(notePaths []string) {
	if len(notePaths) == 1 {
		s.syncPath(notePaths[0])
		return
	}

	present, missing := util.Set[string]{}, util.Set[string]{}
	for _, notePath := range notePaths {
		if s.onDisk(notePath) {
			present.Add(notePath)
		} else {
			missing.Add(notePath)
		}
	}

	s.buffered(func(step func()) {
		s.forEachNote(present, step)
		s.forEachNote(missing, step)
	})
}

func (s *session) onDisk(notePath string) bool {
	absolute, err := config.NotesPath(s.engine.projectPath, notePath)
	if err != nil {
		return false
	}
	info, err := os.Stat(absolute)
	return err == nil && !info.IsDir()
}

// buffered runs work with sync state writes collected in memory, saving them
// every STATE_FLUSH_INTERVAL steps and at the end. Only whole tasks may call it:
// a nested call would end the outer one's buffering early.
func (s *session) buffered(work func(step func())) {
	s.state.StartBuffering()
	defer func() {
		// On an error the writes stay buffered until the next batch or Close.
		if err := s.state.StopBuffering(); err != nil {
			log.Printf("Error saving sync state: %v", err)
		}
	}()

	var steps atomic.Int64
	work(func() {
		if steps.Add(1)%int64(STATE_FLUSH_INTERVAL) == 0 {
			if err := s.state.Flush(); err != nil {
				log.Printf("Error saving sync state: %v", err)
			}
		}
	})
}

// forEachNote syncs notePaths on SYNC_WORKERS goroutines, calling done after
// each, and waits for them all. Each path is handled by exactly one goroutine
// and the engine's worker waits here, so no two ever touch the same note.
func (s *session) forEachNote(notePaths util.Set[string], done func()) {
	work := make(chan string)
	var workers sync.WaitGroup

	for range SYNC_WORKERS {
		workers.Add(1)
		go func() {
			defer workers.Done()
			for notePath := range work {
				s.syncPath(notePath)
				done()
			}
		}()
	}

	for notePath := range notePaths {
		if s.ctx.Err() != nil || s.refused.Load() {
			break
		}
		work <- notePath
	}

	close(work)
	workers.Wait()
}

// notePathsUnder is every note inside folder that is on disk or in the sync state; "" means all notes.
func (s *session) notePathsUnder(folder string) util.Set[string] {
	notePaths := util.Set[string]{}
	for _, notePath := range s.trackedUnder(folder) {
		notePaths.Add(notePath)
	}

	for _, notePath := range s.notesOnDisk(folder) {
		notePaths.Add(notePath)
	}

	return notePaths
}

// trackedUnder lists the note paths in the sync state inside folder; "" means all of them.
func (s *session) trackedUnder(folder string) []string {
	prefix := ""
	if folder != "" {
		prefix = folder + "/"
	}

	var notePaths []string
	err := s.state.Each(func(notePath string, _ Entry) error {
		if strings.HasPrefix(notePath, prefix) {
			notePaths = append(notePaths, notePath)
		}
		return nil
	})

	if err != nil {
		log.Printf("Error listing synced notes under %q: %v", folder, err)
	}

	return notePaths
}

// notesOnDisk lists the notes inside folder on disk; "" means the whole notes directory.
func (s *session) notesOnDisk(folder string) []string {
	notesDir := config.NotesDir(s.engine.projectPath)
	root, err := config.NotesPath(s.engine.projectPath, folder)
	if err != nil {
		return nil
	}

	var notePaths []string
	err = filepath.WalkDir(root, func(absolute string, entry fs.DirEntry, err error) error {
		if err != nil {
			// A folder that vanished mid-walk has nothing left to list.
			return fs.SkipDir
		}
		relative, relErr := filepath.Rel(notesDir, absolute)
		if relErr == nil && !entry.IsDir() && isNote(filepath.ToSlash(relative)) {
			notePaths = append(notePaths, filepath.ToSlash(relative))
		}
		return nil
	})

	if err != nil {
		log.Printf("Error listing notes under %q: %v", folder, err)
	}

	return notePaths
}

// reconcile brings this device and the server back in step: it pulls what
// changed remotely, then checks every local and tracked note for local changes.
func (s *session) reconcile() {
	cursor, err := s.state.Cursor()
	if err != nil {
		s.reconcileFailed(err)
		return
	}
	notePaths := s.notePathsUnder("")

	// Every write to the sync state forces a flush to disk, so they are
	// buffered here and saved once per STATE_FLUSH_INTERVAL notes.
	s.state.StartBuffering()

	started := time.Now()
	since := "the beginning"
	if !cursor.IsZero() {
		since = cursor.Local().Format(time.DateTime)
	}

	log.Printf("[sync] reconcile started: %d notes to check, pulling server changes since %s", len(notePaths), since)
	s.actionSummary()
	s.reconciling.Store(true)

	defer func() {
		s.reconciling.Store(false)
		if err := s.state.StopBuffering(); err != nil {
			log.Printf("Error saving sync state: %v", err)
		}
		s.outcomesMu.Lock()
		failed, tooLarge := len(s.failed), len(s.tooLarge)
		s.outcomesMu.Unlock()
		log.Printf("[sync] reconcile ended after %s: %s (%d failed, %d too large)",
			time.Since(started).Round(time.Millisecond), s.actionSummary(), failed, tooLarge)
	}()

	// Total and Done count notes, each once. A note that is both on this device
	// and on the server is visited twice, by the pull and by the local pass, so
	// only the local pass counts it; the pull counts notes new to this device.
	progress := Status{State: StateSyncing, Total: len(notePaths)}
	var progressMu sync.Mutex
	visits := 0
	// step records one visit. counted says whether the visit finishes a note,
	// and isNew whether that note was missing from the starting Total.
	step := func(counted, isNew bool) {
		progressMu.Lock()
		defer progressMu.Unlock()
		visits++
		if isNew {
			progress.Total++
		}
		if counted {
			progress.Done++
		}
		if visits%PROGRESS_INTERVAL == 0 {
			s.engine.setStatus(progress)
		}
		if visits%STATE_FLUSH_INTERVAL == 0 {
			if err := s.state.Flush(); err != nil {
				log.Printf("Error saving sync state: %v", err)
			}
		}
	}

	s.engine.setStatus(progress)

	// A zero cursor, on this device's first sync, pulls every document. The
	// cursor moves forward with each one, so an interrupted pull resumes
	// roughly where it stopped.
	pulled := 0
	err = s.remote.ChangedSince(s.ctx, overlapBefore(cursor), func(doc Doc) {
		s.applyRemote(doc)
		s.advanceCursor(doc.UpdatedAt)
		isNew := !notePaths.Has(doc.Path)
		step(isNew, isNew)
		pulled++
	})
	if err != nil {
		s.reconcileFailed(err)
		return
	}

	s.reconcileNeedsRetry = false
	log.Printf("[sync] pulled %d changed documents from the server, checking local notes", pulled)

	s.forEachNote(notePaths, func() { step(true, false) })
}

func (s *session) reconcileFailed(err error) {
	if s.ctx.Err() != nil || s.refuse(err) {
		return
	}
	log.Printf("Error reconciling notes: %v", err)
	s.reconcileNeedsRetry = true
	time.AfterFunc(RETRY_DELAY, func() { s.enqueue(s.reconcile) })
}

// advanceCursor moves the pull cursor forward to a document's server time.
func (s *session) advanceCursor(updatedAt time.Time) {
	cursor, err := s.state.Cursor()

	if err == nil && updatedAt.After(cursor) {
		err = s.state.SetCursor(updatedAt)
	}

	if err != nil {
		log.Printf("Error advancing sync cursor: %v", err)
	}
}
