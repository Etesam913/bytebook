package cloudsync

import (
	"errors"
	"path/filepath"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func openTestState(t *testing.T, projectPath string) *State {
	t.Helper()
	state, err := OpenState(projectPath, "user-1")
	require.NoError(t, err)
	t.Cleanup(func() { state.Close() })
	return state
}

func TestOpenState(t *testing.T) {
	t.Run("Creates one state file per account under the sync directory", func(t *testing.T) {
		projectPath := t.TempDir()

		openTestState(t, projectPath)

		assert.FileExists(t, filepath.Join(projectPath, "sync", "user-1.db"))
	})

	t.Run("Rejects account ids that are not a plain file name", func(t *testing.T) {
		for _, uid := range []string{"", ".", "..", "../escape", "nested/uid"} {
			_, err := OpenState(t.TempDir(), uid)

			assert.Error(t, err, "uid %q", uid)
		}
	})

	t.Run("Keeps entries and the cursor after reopening", func(t *testing.T) {
		projectPath := t.TempDir()
		entry := Entry{Hash: "a", Rev: 3, ModTime: 42, Size: 7}
		cursor := time.Date(2026, 11, 22, 10, 0, 0, 123, time.UTC)

		first, err := OpenState(projectPath, "user-1")
		require.NoError(t, err)
		require.NoError(t, first.Put("folder/note.md", entry))
		require.NoError(t, first.SetCursor(cursor))
		require.NoError(t, first.Close())

		second := openTestState(t, projectPath)

		stored, found, err := second.Get("folder/note.md")
		require.NoError(t, err)
		assert.True(t, found)
		assert.Equal(t, entry, stored)

		storedCursor, err := second.Cursor()
		require.NoError(t, err)
		assert.True(t, cursor.Equal(storedCursor))
	})
}

func TestStateEntries(t *testing.T) {
	t.Run("Reports a path that was never synced as not found", func(t *testing.T) {
		state := openTestState(t, t.TempDir())

		_, found, err := state.Get("missing.md")

		require.NoError(t, err)
		assert.False(t, found)
	})

	t.Run("Forgets a deleted path", func(t *testing.T) {
		state := openTestState(t, t.TempDir())
		require.NoError(t, state.Put("note.md", Entry{Rev: 1}))

		err := state.Delete("note.md")

		require.NoError(t, err)

		_, found, err := state.Get("note.md")
		require.NoError(t, err)
		assert.False(t, found)
	})

	t.Run("Visits every entry and stops at the first error", func(t *testing.T) {
		state := openTestState(t, t.TempDir())
		require.NoError(t, state.Put("b.md", Entry{Hash: "hash-b", Rev: 1}))
		require.NoError(t, state.Put("a.md", Entry{Rev: 2, Deleted: true}))
		stop := errors.New("stop")
		visited := map[string]Entry{}

		err := state.Each(func(path string, entry Entry) error {
			visited[path] = entry
			return nil
		})

		stopErr := state.Each(func(string, Entry) error { return stop })

		require.NoError(t, err)
		assert.Equal(t, map[string]Entry{"a.md": {Rev: 2, Deleted: true}, "b.md": {Hash: "hash-b", Rev: 1}}, visited)
		assert.ErrorIs(t, stopErr, stop)
	})
}

func TestStateBuffering(t *testing.T) {
	t.Run("Reads see buffered writes before they are saved", func(t *testing.T) {
		state := openTestState(t, t.TempDir())
		cursor := time.Date(2026, 11, 22, 10, 0, 0, 0, time.UTC)
		require.NoError(t, state.Put("saved.md", Entry{Rev: 1}))
		require.NoError(t, state.Put("removed.md", Entry{Rev: 1}))
		state.StartBuffering()

		require.NoError(t, state.Put("saved.md", Entry{Rev: 2}))
		require.NoError(t, state.Put("new.md", Entry{Rev: 1}))
		require.NoError(t, state.Delete("removed.md"))
		require.NoError(t, state.SetCursor(cursor))

		updated, _, err := state.Get("saved.md")
		require.NoError(t, err)
		assert.EqualValues(t, 2, updated.Rev)

		_, removedFound, err := state.Get("removed.md")
		require.NoError(t, err)
		assert.False(t, removedFound)

		visited := map[string]int64{}
		require.NoError(t, state.Each(func(path string, entry Entry) error {
			visited[path] = entry.Rev
			return nil
		}))
		assert.Equal(t, map[string]int64{"saved.md": 2, "new.md": 1}, visited)

		storedCursor, err := state.Cursor()
		require.NoError(t, err)
		assert.True(t, cursor.Equal(storedCursor))
	})

	t.Run("Saves buffered writes on flush and on close", func(t *testing.T) {
		projectPath := t.TempDir()
		first, err := OpenState(projectPath, "user-1")
		require.NoError(t, err)
		first.StartBuffering()
		require.NoError(t, first.Put("flushed.md", Entry{Rev: 1}))
		require.NoError(t, first.Flush())
		require.NoError(t, first.Put("closed.md", Entry{Rev: 1}))
		require.NoError(t, first.SetCursor(time.Date(2026, 11, 22, 10, 0, 0, 0, time.UTC)))

		require.NoError(t, first.Close())

		second := openTestState(t, projectPath)
		_, flushedFound, err := second.Get("flushed.md")
		require.NoError(t, err)
		_, closedFound, err := second.Get("closed.md")
		require.NoError(t, err)

		cursor, err := second.Cursor()
		require.NoError(t, err)
		assert.True(t, flushedFound)
		assert.True(t, closedFound)
		assert.False(t, cursor.IsZero())
	})

	t.Run("Saves each write immediately again once buffering stops", func(t *testing.T) {
		state := openTestState(t, t.TempDir())
		state.StartBuffering()
		require.NoError(t, state.Put("note.md", Entry{Rev: 1}))

		require.NoError(t, state.StopBuffering())

		_, found, err := state.Get("note.md")
		require.NoError(t, err)
		assert.True(t, found)
	})

	t.Run("Saves writes left over from a failed save the next time buffering stops", func(t *testing.T) {
		state := openTestState(t, t.TempDir())
		state.StartBuffering()
		require.NoError(t, state.Put("note.md", Entry{Rev: 1}))
		// bbolt rejects an empty key, which fails the whole save.
		require.NoError(t, state.Put("", Entry{Rev: 1}))
		require.Error(t, state.StopBuffering())
		require.NoError(t, state.Delete(""))

		state.StartBuffering()
		require.NoError(t, state.StopBuffering())

		assert.Nil(t, state.buffer)
		entry, found, err := state.Get("note.md")
		require.NoError(t, err)
		assert.True(t, found)
		assert.EqualValues(t, 1, entry.Rev)
	})
}

func TestStateCursor(t *testing.T) {
	t.Run("Starts at the zero time before anything is pulled", func(t *testing.T) {
		state := openTestState(t, t.TempDir())

		cursor, err := state.Cursor()

		require.NoError(t, err)
		assert.True(t, cursor.IsZero())
	})
}
