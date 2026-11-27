// state.go stores, per note path, what this device last agreed on with the
// server, so a later sync can tell which side changed.
//
// Each account has one bbolt file, <projectPath>/sync/<uid>.db, holding two
// buckets (bbolt's name for a table of key-value pairs):
//
//	entries: note path -> Entry as JSON, one per note ever synced
//	  "work/todo.md" -> {"hash":"9c1e...","rev":4,
//	                     "modTime":1795341600000000000,"size":2048}
//	  "work/old.md"  -> {"rev":7,"deleted":true}
//
//	meta: sync-wide values
//	  "cursor" -> server time of the newest remote change already pulled
//
// Based on that example: work/todo.md was last synced at revision 4 with that
// content hash. If the file on disk still has that modTime and size it has not
// been edited here, and if the remote document is still at revision 4 it has
// not been edited elsewhere. work/old.md was deleted, and its remote document
// was a tombstone at revision 7 when this device last saw it.

package cloudsync

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"sync"
	"time"

	"go.etcd.io/bbolt"
)

var (
	// Maps each synced note path to its Entry.
	entriesBucket = []byte("entries")
	// Holds values that apply to the whole sync rather than one note.
	metaBucket = []byte("meta")
	cursorKey  = []byte("cursor")

	// The uid becomes a file name, so allow only characters that cannot form a path.
	validUID = regexp.MustCompile(`^[A-Za-z0-9_-]+$`)
)

// Entry is what this device last agreed on with the server for one path.
type Entry struct {
	Hash string `json:"hash,omitempty"`
	// Rev is the remote document's revision counter as of the last sync.
	Rev int64 `json:"rev"`
	// ModTime (unix nanos) and Size let a reconcile skip hashing unchanged files.
	ModTime int64 `json:"modTime,omitempty"`
	Size    int64 `json:"size,omitempty"`
	// Deleted marks a note that was synced and then deleted. The entry is kept
	// because the remote tombstone's revision is needed to recreate the note.
	Deleted bool `json:"deleted,omitempty"`
}

// State is the on-disk record of what this device last synced, one file per account.
// Its methods are safe to call from several goroutines.
type State struct {
	// db is an embedded key-value file at <projectPath>/sync/<uid>.db.
	db *bbolt.DB

	mu sync.Mutex
	// buffer holds writes not yet saved to db while buffering is on; nil otherwise.
	buffer *stateBuffer
}

// stateBuffer is a set of pending writes. Every separate write to db forces a
// flush to disk, so a bulk sync collects its writes here and saves them together.
type stateBuffer struct {
	// A nil entry is a pending delete.
	entries map[string]*Entry
	cursor  *time.Time
}

// StartBuffering makes later writes collect in memory until Flush or
// StopBuffering saves them. Reads still see the buffered writes.
func (s *State) StartBuffering() {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.buffer == nil {
		s.buffer = &stateBuffer{entries: map[string]*Entry{}}
	}
}

// Flush saves the buffered writes in a single transaction and keeps buffering.
// If the app dies before a flush those writes are lost, which is safe: the
// next sync finds the notes already match the server and records them again.
// Returns the error from saving, in which case the writes stay buffered.
func (s *State) Flush() error {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.flushLocked()
}

// StopBuffering saves the buffered writes and returns to saving each write
// as it is made. Returns the error from saving.
func (s *State) StopBuffering() error {
	s.mu.Lock()
	defer s.mu.Unlock()
	err := s.flushLocked()
	if err == nil {
		s.buffer = nil
	}
	return err
}

// flushLocked holds the lock across the save so a concurrent read cannot land
// in the gap where a write is neither buffered nor yet in db.
func (s *State) flushLocked() error {
	if s.buffer == nil || (len(s.buffer.entries) == 0 && s.buffer.cursor == nil) {
		return nil
	}

	err := s.db.Update(func(tx *bbolt.Tx) error {
		for path, entry := range s.buffer.entries {
			if err := putEntry(tx, path, entry); err != nil {
				return err
			}
		}
		if s.buffer.cursor != nil {
			return putCursor(tx, *s.buffer.cursor)
		}
		return nil
	})

	if err != nil {
		return fmt.Errorf("saving buffered sync state: %w", err)
	}

	s.buffer = &stateBuffer{entries: map[string]*Entry{}}
	return nil
}

// putEntry writes one entry inside a transaction; a nil entry deletes the path.
func putEntry(tx *bbolt.Tx, path string, entry *Entry) error {
	if entry == nil {
		return tx.Bucket(entriesBucket).Delete([]byte(path))
	}

	raw, err := json.Marshal(entry)
	if err != nil {
		return err
	}
	return tx.Bucket(entriesBucket).Put([]byte(path), raw)
}

func putCursor(tx *bbolt.Tx, cursor time.Time) error {
	raw, err := cursor.MarshalBinary()
	if err != nil {
		return err
	}
	return tx.Bucket(metaBucket).Put(cursorKey, raw)
}

// OpenState opens the sync state for one account, creating it when missing.
// Returns the state, which the caller must Close.
func OpenState(projectPath, uid string) (*State, error) {
	if !validUID.MatchString(uid) {
		return nil, fmt.Errorf("invalid sync account id %q", uid)
	}

	dir := filepath.Join(projectPath, "sync")
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return nil, fmt.Errorf("creating sync directory: %w", err)
	}

	// Open creates the file if missing (0o600: readable by this user only), takes an
	// exclusive lock on it and memory-maps it. A second process waits for that lock;
	// the timeout makes it fail after a second instead of hanging forever.
	db, err := bbolt.Open(filepath.Join(dir, uid+".db"), 0o600, &bbolt.Options{Timeout: time.Second})
	if err != nil {
		return nil, fmt.Errorf("opening sync state: %w", err)
	}

	err = db.Update(func(tx *bbolt.Tx) error {
		for _, bucket := range [][]byte{entriesBucket, metaBucket} {
			if _, err := tx.CreateBucketIfNotExists(bucket); err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		db.Close()
		return nil, fmt.Errorf("preparing sync state: %w", err)
	}

	return &State{db: db}, nil
}

// Get looks up the synced entry for a path. Returns false when the path was never synced.
func (s *State) Get(path string) (Entry, bool, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.buffer != nil {
		if pending, buffered := s.buffer.entries[path]; buffered {
			if pending == nil {
				return Entry{}, false, nil
			}
			return *pending, true, nil
		}
	}

	var entry Entry
	found := false
	err := s.db.View(func(tx *bbolt.Tx) error {
		raw := tx.Bucket(entriesBucket).Get([]byte(path))
		if raw == nil {
			return nil
		}
		found = true
		return json.Unmarshal(raw, &entry)
	})

	if err != nil {
		return Entry{}, false, fmt.Errorf("reading sync entry %q: %w", path, err)
	}

	return entry, found, nil
}

// Put records the synced entry for a path, replacing any previous one.
func (s *State) Put(path string, entry Entry) error {
	return s.setEntry(path, &entry)
}

// Delete forgets a path. Deleting a path that was never synced is not an error.
func (s *State) Delete(path string) error {
	return s.setEntry(path, nil)
}

func (s *State) setEntry(path string, entry *Entry) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.buffer != nil {
		s.buffer.entries[path] = entry
		return nil
	}

	err := s.db.Update(func(tx *bbolt.Tx) error { return putEntry(tx, path, entry) })
	if err != nil {
		return fmt.Errorf("writing sync entry %q: %w", path, err)
	}

	return nil
}

// Each calls fn for every synced path, stopping at the first error.
func (s *State) Each(fn func(path string, entry Entry) error) error {
	s.mu.Lock()
	pending := map[string]*Entry{}
	if s.buffer != nil {
		for path, entry := range s.buffer.entries {
			pending[path] = entry
		}
	}
	s.mu.Unlock()

	// Saved entries first, skipping any a buffered write replaces or deletes.
	err := s.db.View(func(tx *bbolt.Tx) error {
		return tx.Bucket(entriesBucket).ForEach(func(key, raw []byte) error {
			if _, replaced := pending[string(key)]; replaced {
				return nil
			}
			var entry Entry
			if err := json.Unmarshal(raw, &entry); err != nil {
				return fmt.Errorf("decoding sync entry %q: %w", key, err)
			}
			return fn(string(key), entry)
		})
	})

	if err != nil {
		return err
	}

	for path, entry := range pending {
		if entry == nil {
			continue
		}
		if err := fn(path, *entry); err != nil {
			return err
		}
	}

	return nil
}

// Cursor reports the server time of the newest change already pulled.
// Returns the zero time when nothing has been pulled yet.
func (s *State) Cursor() (time.Time, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.buffer != nil && s.buffer.cursor != nil {
		return *s.buffer.cursor, nil
	}

	var cursor time.Time
	err := s.db.View(func(tx *bbolt.Tx) error {
		raw := tx.Bucket(metaBucket).Get(cursorKey)
		if raw == nil {
			return nil
		}
		return cursor.UnmarshalBinary(raw)
	})

	if err != nil {
		return time.Time{}, fmt.Errorf("reading sync cursor: %w", err)
	}

	return cursor, nil
}

// SetCursor records the server time of the newest change pulled so far.
func (s *State) SetCursor(cursor time.Time) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.buffer != nil {
		s.buffer.cursor = &cursor
		return nil
	}

	err := s.db.Update(func(tx *bbolt.Tx) error { return putCursor(tx, cursor) })
	if err != nil {
		return fmt.Errorf("writing sync cursor: %w", err)
	}

	return nil
}

// Close saves anything still buffered and releases the state file so another
// process can open it. Returns the first error from either step.
func (s *State) Close() error {
	flushErr := s.StopBuffering()
	if err := s.db.Close(); err != nil {
		return err
	}

	return flushErr
}
