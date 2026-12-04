package notes

import (
	"bytes"
	"encoding/json"
	"os"
	"path/filepath"
	"testing"
	"time"

	"github.com/etesam913/bytebook/internal/config"
	"github.com/etesam913/bytebook/internal/testutil"
	"github.com/etesam913/bytebook/internal/util"
	"github.com/fsnotify/fsnotify"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestShouldIgnoreFile(t *testing.T) {
	t.Run("should ignore .DS_Store files", func(t *testing.T) {
		assert.True(t, shouldIgnoreFile(".DS_Store"))
	})

	t.Run("should ignore other hidden files", func(t *testing.T) {
		assert.True(t, shouldIgnoreFile(".gitignore"))
		assert.True(t, shouldIgnoreFile(".env"))
		assert.True(t, shouldIgnoreFile(".hidden"))
	})

	t.Run("should not ignore json sidecars", func(t *testing.T) {
		assert.False(t, shouldIgnoreFile(".note.md.json"))
		assert.False(t, shouldIgnoreFile(".note.pdf.json"))
	})

	t.Run("should ignore hidden markdown files", func(t *testing.T) {
		assert.True(t, shouldIgnoreFile(".hidden.md"))
		assert.True(t, shouldIgnoreFile(".note.md"))
	})

	t.Run("should not ignore regular files", func(t *testing.T) {
		assert.False(t, shouldIgnoreFile("note.md"))
		assert.False(t, shouldIgnoreFile("document.txt"))
		assert.False(t, shouldIgnoreFile("image.png"))
	})
}

func TestAddProjectFoldersToWatcher(t *testing.T) {
	t.Run("should watch settings, search, and notes root", func(t *testing.T) {
		testDir, settingsDir, notesDir, searchDir, _ := setupProjectFolders(t)
		alphaDir := filepath.Join(notesDir, "alpha")
		betaDir := filepath.Join(alphaDir, "beta")
		gammaDir := filepath.Join(notesDir, "gamma")
		rootNotePath := testutil.WriteFile(t, notesDir, "root.md", []byte("root"))
		betaNotePath := testutil.WriteFile(t, betaDir, "note1.md", []byte("beta"))
		gammaNotePath := testutil.WriteFile(t, gammaDir, "note2.md", []byte("gamma"))

		watcher := newTestWatcher(t)

		AddProjectFoldersToWatcher(testDir, watcher)

		watchList := watcher.WatchList()
		assert.Len(t, watchList, 3)
		assert.Contains(t, watchList, notesDir)
		assert.Contains(t, watchList, settingsDir)
		assert.Contains(t, watchList, searchDir)

		// Should NOT include any files
		assert.NotContains(t, watchList, alphaDir)
		assert.NotContains(t, watchList, betaDir)
		assert.NotContains(t, watchList, gammaDir)
		assert.NotContains(t, watchList, rootNotePath)
		assert.NotContains(t, watchList, betaNotePath)
		assert.NotContains(t, watchList, gammaNotePath)
	})

	t.Run("should not watch any files in notes/ at startup", func(t *testing.T) {
		testDir, settingsDir, notesDir, searchDir, _ := setupProjectFolders(t)

		// Create files that would have been watched in the old implementation
		hiddenFile := testutil.WriteFile(t, notesDir, ".hidden", []byte("ignored"))
		validFile := testutil.WriteFile(t, notesDir, "note.md", []byte("valid"))
		hiddenMarkdown := testutil.WriteFile(t, notesDir, ".note.md", []byte("valid"))
		dsStorePath := testutil.WriteFile(t, notesDir, ".DS_Store", []byte("ignored"))

		watcher := newTestWatcher(t)

		AddProjectFoldersToWatcher(testDir, watcher)

		watchList := watcher.WatchList()
		// Should include settings, notes root (no subfolders here), and search
		assert.Len(t, watchList, 3)
		assert.Contains(t, watchList, notesDir)
		assert.Contains(t, watchList, settingsDir)
		assert.Contains(t, watchList, searchDir)

		// None of the files should be watched
		assert.NotContains(t, watchList, dsStorePath)
		assert.NotContains(t, watchList, hiddenFile)
		assert.NotContains(t, watchList, validFile)
		assert.NotContains(t, watchList, hiddenMarkdown)
	})

	t.Run("should handle empty notes directory", func(t *testing.T) {
		testDir, settingsDir, notesDir, searchDir, _ := setupProjectFolders(t)

		watcher := newTestWatcher(t)

		AddProjectFoldersToWatcher(testDir, watcher)

		watchList := watcher.WatchList()
		// Should only include: settingsDir, notesDir, searchDir
		assert.Equal(t, 3, len(watchList))
		assert.Contains(t, watchList, notesDir)
		assert.Contains(t, watchList, settingsDir)
		assert.Contains(t, watchList, searchDir)
	})
}

func TestProcessEventRoutingDoesNotCollideWithUserFolders(t *testing.T) {
	t.Run("notes/settings/* file write is routed as a file event, not a settings update", func(t *testing.T) {
		testDir, _, notesDir, _, _ := setupProjectFolders(t)
		userSettingsDir := filepath.Join(notesDir, "settings")
		userNote := testutil.WriteFile(t, userSettingsDir, "note.md", []byte("hello"))

		fw := newTestFileWatcher(t, testDir)

		fw.processEvent(fsnotify.Event{Name: userNote, Op: fsnotify.Write})

		assert.Equal(t, []util.FileWriteEventData{
			{FilePath: "settings/note.md", Markdown: "hello"},
		}, fw.batch.fileWrites)
	})

	t.Run("notes/search/saved-searches.json is routed as a file event, not a saved-search update", func(t *testing.T) {
		testDir, _, notesDir, _, _ := setupProjectFolders(t)
		userSearchDir := filepath.Join(notesDir, "search")
		collidingFile := testutil.WriteFile(t, userSearchDir, "saved-searches.json", []byte("{}"))

		fw := newTestFileWatcher(t, testDir)

		fw.processEvent(fsnotify.Event{Name: collidingFile, Op: fsnotify.Write})

		assert.Equal(t, []util.FileWriteEventData{
			{FilePath: "search/saved-searches.json"},
		}, fw.batch.fileWrites)
	})

	t.Run("chmod inside notes/settings/* is ignored, not treated as settings update", func(t *testing.T) {
		testDir, _, notesDir, _, _ := setupProjectFolders(t)
		userSettingsDir := filepath.Join(notesDir, "settings")
		userNote := testutil.WriteFile(t, userSettingsDir, "note.md", []byte("hello"))

		fw := newTestFileWatcher(t, testDir)

		fw.processEvent(fsnotify.Event{Name: userNote, Op: fsnotify.Chmod})

		assert.Empty(t, fw.batch.events())
	})

	t.Run("write combined with chmod is queued", func(t *testing.T) {
		testDir, _, notesDir, _, _ := setupProjectFolders(t)
		userNote := testutil.WriteFile(t, notesDir, "note.md", []byte("hello"))
		fw := newTestFileWatcher(t, testDir)

		fw.processEvent(fsnotify.Event{Name: userNote, Op: fsnotify.Write | fsnotify.Chmod})

		assert.Len(t, fw.batch.fileWrites, 1)
		assert.Equal(t, "note.md", fw.batch.fileWrites[0].FilePath)
	})
}

func TestCollectWatchableFolderPaths(t *testing.T) {
	testDir, _, notesDir, _, _ := setupProjectFolders(t)
	alphaDir := filepath.Join(notesDir, "alpha")
	betaDir := filepath.Join(alphaDir, "beta")
	hiddenDir := filepath.Join(notesDir, ".hidden")
	hiddenChild := filepath.Join(hiddenDir, "child")

	err := os.MkdirAll(betaDir, 0755)
	assert.NoError(t, err)
	err = os.MkdirAll(hiddenChild, 0755)
	assert.NoError(t, err)
	err = os.WriteFile(filepath.Join(notesDir, "root.md"), []byte("root"), 0644)
	assert.NoError(t, err)

	paths := collectWatchableFolderPaths(filepath.Join(testDir, "notes"))

	assert.Contains(t, paths, notesDir)
	assert.Contains(t, paths, alphaDir)
	assert.Contains(t, paths, betaDir)
	assert.NotContains(t, paths, hiddenDir)
	assert.NotContains(t, paths, hiddenChild)
}

func TestResolvePendingRenames(t *testing.T) {
	t.Run("emits file rename for an unambiguous file pair", func(t *testing.T) {
		testDir, _, notesDir, _, _ := setupProjectFolders(t)
		newPath := filepath.Join(notesDir, "new.md")
		oldPath := testutil.WriteFile(t, notesDir, "old.md", []byte("new"))

		fw := newTestFileWatcher(t, testDir)
		fw.addFolderTreeToWatcher(notesDir)
		require.NoError(t, os.Rename(oldPath, newPath))
		fw.fileStateCache[oldPath] = fileState{modTime: time.Now(), size: 3}
		fw.addPendingRename(&fw.files, fsnotify.Event{Name: oldPath, Op: fsnotify.Rename})
		fw.files.creates = []pendingPath{{path: newPath}}

		fw.resolveFileQueue(make(exactPathCache))

		assert.Equal(t, []util.FileRenameEventData{
			{OldFilePath: "old.md", NewFilePath: "new.md"},
		}, fw.batch.fileRenames)
		assert.NotContains(t, fw.fileStateCache, oldPath)
		assert.Contains(t, fw.fileStateCache, newPath)
		assert.Empty(t, fw.files.creates)
	})

	t.Run("unmatched file rename becomes delete", func(t *testing.T) {
		testDir, _, notesDir, _, _ := setupProjectFolders(t)
		oldPath := filepath.Join(notesDir, "old.md")

		fw := newTestFileWatcher(t, testDir)
		fw.addPendingRename(&fw.files, fsnotify.Event{Name: oldPath, Op: fsnotify.Rename})

		fw.resolveFileQueue(make(exactPathCache))

		assert.Equal(t, []util.FileDeleteEventData{
			{FilePath: "old.md"},
		}, fw.batch.fileDeletes)
	})

	t.Run("unmatched file create becomes create", func(t *testing.T) {
		testDir, _, notesDir, _, _ := setupProjectFolders(t)
		newPath := testutil.WriteFile(t, notesDir, "new.md", []byte("new"))

		fw := newTestFileWatcher(t, testDir)
		fw.files.creates = []pendingPath{{path: newPath}}

		fw.resolveFileQueue(make(exactPathCache))

		assert.Equal(t, []util.FileCreateEventData{
			{FilePath: "new.md"},
		}, fw.batch.fileCreates)
	})

	t.Run("ambiguous file batch degrades to delete and create", func(t *testing.T) {
		testDir, _, notesDir, _, _ := setupProjectFolders(t)
		oldPath := filepath.Join(notesDir, "old.md")
		newPathB := testutil.WriteFile(t, notesDir, "new-b.md", []byte("b"))
		newPathA := testutil.WriteFile(t, notesDir, "new-a.md", []byte("a"))

		fw := newTestFileWatcher(t, testDir)
		fw.addPendingRename(&fw.files, fsnotify.Event{Name: oldPath, Op: fsnotify.Rename})
		fw.files.creates = []pendingPath{
			{path: newPathA},
			{path: newPathB},
		}

		fw.resolveFileQueue(make(exactPathCache))

		assert.Equal(t, []util.FileDeleteEventData{
			{FilePath: "old.md"},
		}, fw.batch.fileDeletes)
		assert.Equal(t, []util.FileCreateEventData{
			{FilePath: "new-a.md"},
			{FilePath: "new-b.md"},
		}, fw.batch.fileCreates)
		assert.Empty(t, fw.batch.fileRenames)
	})

	t.Run("same-path file pair emits file write", func(t *testing.T) {
		testDir, _, notesDir, _, _ := setupProjectFolders(t)
		path := testutil.WriteFile(t, notesDir, "same.md", []byte("# title"))

		fw := newTestFileWatcher(t, testDir)
		fw.fileStateCache[path] = fileState{modTime: time.Unix(0, 0), size: 0}
		fw.files.renames = []pendingPath{{path: path}}
		fw.files.creates = []pendingPath{{path: path}}

		fw.resolveFileQueue(make(exactPathCache))

		assert.Equal(t, []util.FileWriteEventData{
			{FilePath: "same.md", Markdown: "# title"},
		}, fw.batch.fileWrites)
		assert.Empty(t, fw.batch.fileRenames)
		assert.Empty(t, fw.batch.fileDeletes)
		assert.Empty(t, fw.batch.fileCreates)
	})

	t.Run("matched folder rename re-registers descendant watches", func(t *testing.T) {
		testDir, _, notesDir, _, _ := setupProjectFolders(t)
		oldDir := filepath.Join(notesDir, "old-folder")
		oldChild := filepath.Join(oldDir, "child")
		newDir := filepath.Join(notesDir, "new-folder")
		newChild := filepath.Join(newDir, "child")

		err := os.MkdirAll(oldChild, 0755)
		assert.NoError(t, err)

		watcher := newTestWatcher(t)

		AddProjectFoldersToWatcher(testDir, watcher)
		registry := NewDirectoryWatchRegistry()
		registry.SyncFromWatcher(watcher)
		fw := newFileWatcher(nil, testDir, watcher, registry)
		if !fw.debounceTimer.Stop() {
			select {
			case <-fw.debounceTimer.C:
			default:
			}
		}

		err = os.Rename(oldDir, newDir)
		assert.NoError(t, err)

		fw.addPendingRename(&fw.folders, fsnotify.Event{Name: oldDir, Op: fsnotify.Rename})
		fw.folders.creates = []pendingPath{{path: newDir}}

		fw.resolveFolderQueue(make(exactPathCache))

		assert.Equal(t, []util.FolderRenameEventData{
			{OldFolderPath: "old-folder", NewFolderPath: "new-folder"},
		}, fw.batch.folderRenames)

		watchList := watcher.WatchList()
		assert.Contains(t, watchList, newDir)
		assert.Contains(t, watchList, newChild)
		assert.NotContains(t, watchList, oldDir)
		assert.NotContains(t, watchList, oldChild)
	})

	t.Run("missing watched folder rename degrades to folder delete", func(t *testing.T) {
		testDir, _, notesDir, _, _ := setupProjectFolders(t)
		oldDir := filepath.Join(notesDir, "Third", "Fourth")

		err := os.MkdirAll(oldDir, 0755)
		assert.NoError(t, err)

		fw := newTestFileWatcher(t, testDir)
		fw.knownWatchedDirectories.Add(oldDir)

		err = os.RemoveAll(filepath.Join(notesDir, "Third"))
		assert.NoError(t, err)

		fw.processEvent(fsnotify.Event{Name: oldDir, Op: fsnotify.Rename})
		assert.Len(t, fw.folders.renames, 1)
		assert.Empty(t, fw.files.renames)

		fw.resolveFolderQueue(make(exactPathCache))

		assert.Equal(t, []util.FolderDeleteEventData{
			{FolderPath: "Third/Fourth"},
		}, fw.batch.folderDeletes)
		assert.Empty(t, fw.batch.fileDeletes)
	})
}

func waitForSavedSearchEvent(t *testing.T, watcher *fsnotify.Watcher, path string, op fsnotify.Op) {
	t.Helper()
	timer := time.NewTimer(3 * time.Second)
	defer timer.Stop()
	for {
		select {
		case event, ok := <-watcher.Events:
			require.True(t, ok, "watcher closed before %s", op)
			if event.Name == path && event.Has(op) {
				return
			}
		case err := <-watcher.Errors:
			t.Fatalf("watcher error: %v", err)
		case <-timer.C:
			t.Fatalf("timed out waiting for %s on %s", op, path)
		}
	}
}

func TestSavedSearchDirectoryWatch(t *testing.T) {
	t.Run("receives consecutive atomic saves", func(t *testing.T) {
		projectPath, _, _, _, savedSearchesPath := setupProjectFolders(t)
		watcher := newTestWatcher(t)
		AddProjectFoldersToWatcher(projectPath, watcher)

		require.NoError(t, util.WriteJsonToPath(savedSearchesPath, map[string]int{"revision": 1}))

		waitForSavedSearchEvent(t, watcher, savedSearchesPath, fsnotify.Create)

		require.NoError(t, util.WriteJsonToPath(savedSearchesPath, map[string]int{"revision": 2}))

		waitForSavedSearchEvent(t, watcher, savedSearchesPath, fsnotify.Create)

		require.NoError(t, util.WriteJsonToPath(savedSearchesPath, map[string]int{"revision": 3}))

		waitForSavedSearchEvent(t, watcher, savedSearchesPath, fsnotify.Create)
	})

	t.Run("receives deletion followed by recreation", func(t *testing.T) {
		projectPath, _, _, _, savedSearchesPath := setupProjectFolders(t)
		watcher := newTestWatcher(t)
		AddProjectFoldersToWatcher(projectPath, watcher)

		require.NoError(t, os.Remove(savedSearchesPath))

		waitForSavedSearchEvent(t, watcher, savedSearchesPath, fsnotify.Remove)

		require.NoError(t, util.WriteJsonToPath(savedSearchesPath, map[string]int{"revision": 4}))

		waitForSavedSearchEvent(t, watcher, savedSearchesPath, fsnotify.Create)
	})

	t.Run("watches for the first save when the file does not exist at startup", func(t *testing.T) {
		projectPath, _, _, _, savedSearchesPath := setupProjectFolders(t)
		require.NoError(t, os.Remove(savedSearchesPath))
		watcher := newTestWatcher(t)
		AddProjectFoldersToWatcher(projectPath, watcher)

		require.NoError(t, util.WriteJsonToPath(savedSearchesPath, map[string]int{"revision": 1}))

		waitForSavedSearchEvent(t, watcher, savedSearchesPath, fsnotify.Create)
	})

	t.Run("ignores unrelated files and directories in the search directory", func(t *testing.T) {
		projectPath, _, _, searchDir, _ := setupProjectFolders(t)
		indexDir := filepath.Join(searchDir, "index.bleve")
		require.NoError(t, os.Mkdir(indexDir, 0755))
		fw := newTestFileWatcher(t, projectPath)

		fw.processEvent(fsnotify.Event{Name: indexDir, Op: fsnotify.Create})
		fw.processEvent(fsnotify.Event{Name: filepath.Join(searchDir, "saved-searches.json.tmp"), Op: fsnotify.Create})
		fw.processEvent(fsnotify.Event{Name: filepath.Join(searchDir, ".tmp-123"), Op: fsnotify.Rename})
		fw.processEvent(fsnotify.Event{Name: filepath.Join(searchDir, "store"), Op: fsnotify.Remove})

		assert.Empty(t, fw.batch.events())
		assert.Empty(t, fw.files.creates)
		assert.Empty(t, fw.folders.creates)
		assert.Empty(t, fw.files.renames)
		assert.Empty(t, fw.watcher.WatchList())
	})
}

func TestFileWriteContent(t *testing.T) {
	t.Run("empty markdown survives event serialization", func(t *testing.T) {
		projectPath, _, notesPath, _, _ := setupProjectFolders(t)
		path := testutil.WriteFile(t, notesPath, "empty.md", nil)
		fw := newTestFileWatcher(t, projectPath)

		fw.emitFileWriteEvent(path)
		payload, err := json.Marshal(fw.batch.fileWrites)

		require.NoError(t, err)
		assert.JSONEq(t, `[{"filePath":"empty.md","markdown":""}]`, string(payload))
	})

	t.Run("large notes notify windows with the saved content hash", func(t *testing.T) {
		project, _, root, _, _ := setupProjectFolders(t)
		content := bytes.Repeat([]byte("prose "), 100000)
		path := testutil.WriteFile(t, root, "large.md", content)
		fw := newTestFileWatcher(t, project)

		fw.emitFileWriteEvent(path)

		require.Len(t, fw.batch.fileWrites, 1)
		change := fw.batch.fileWrites[0]
		assert.Empty(t, change.Markdown)
		assert.Len(t, change.ContentHash, 64)
		assert.Equal(t, LargeMarkdownHash(content), change.ContentHash)
	})

	t.Run("failed markdown read does not emit a content replacement", func(t *testing.T) {
		projectPath, _, notesPath, _, _ := setupProjectFolders(t)
		path := filepath.Join(notesPath, "missing.md")
		fw := newTestFileWatcher(t, projectPath)

		fw.emitFileWriteEvent(path)

		assert.Empty(t, fw.batch.fileWrites)
		assert.NotContains(t, fw.fileStateCache, path)
	})
}

func TestSettingsUpdateDoesNotRecreateDeletedFile(t *testing.T) {
	projectPath := t.TempDir()
	_, err := config.GetProjectSettings(projectPath)
	require.NoError(t, err)
	require.NoError(t, os.Remove(config.SettingsFile(projectPath)))
	watcher := &FileWatcher{projectPath: projectPath}

	watcher.handleSettingsUpdate()

	assert.NoFileExists(t, config.SettingsFile(projectPath))
}
