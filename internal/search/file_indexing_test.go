package search

import (
	"context"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"testing"

	"github.com/blevesearch/bleve/v2"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func collectPopulateJobs(t *testing.T, notesDir string) []documentJob {
	jobs := make(chan documentJob, MAX_JOBS)
	done := make(chan error, 1)

	go func() {
		defer close(jobs)
		done <- populateJobs(context.Background(), filepath.Dir(notesDir), notesDir, jobs)
	}()

	var receivedJobs []documentJob
	for job := range jobs {
		receivedJobs = append(receivedJobs, job)
	}

	require.NoError(t, <-done)

	return receivedJobs
}

func runWorkerJobs(projectPath string, jobsToRun []documentJob) []documentResult {
	jobs := make(chan documentJob, len(jobsToRun))
	results := make(chan documentResult, len(jobsToRun))

	for _, job := range jobsToRun {
		jobs <- job
	}

	close(jobs)
	startWorker(context.Background(), projectPath, jobs, results)
	close(results)

	var receivedResults []documentResult
	for result := range results {
		receivedResults = append(receivedResults, result)
	}
	return receivedResults
}

// filterFileJobs excludes folder jobs, including files without extensions.
func filterFileJobs(jobs []documentJob) []documentJob {
	var fileJobs []documentJob
	for _, job := range jobs {
		if !job.isFolder {
			fileJobs = append(fileJobs, job)
		}
	}
	return fileJobs
}

func TestPopulateJobs(t *testing.T) {
	t.Parallel()

	t.Run("should populate jobs for all files across multiple folders", func(t *testing.T) {
		_, notesDir := setupTempNotesDir(t)

		createFolderWithFiles(t, notesDir, "folder1", map[string]string{
			"note1.md":  "# Note 1",
			"image.png": "binary content",
		})
		createFolderWithFiles(t, notesDir, "folder2", map[string]string{
			"note2.md":  "# Note 2",
			"data.json": `{"key": "value"}`,
		})

		receivedJobs := collectPopulateJobs(t, notesDir)
		fileJobs := filterFileJobs(receivedJobs)

		assert.Len(t, fileJobs, 4)

		extensions := make(map[string]int)
		folderNames := make(map[string]int)
		for _, job := range fileJobs {
			extensions[filepath.Ext(job.entryName)]++
			folderNames[job.folder]++
		}

		assert.Equal(t, 2, extensions[".md"])
		assert.Equal(t, 1, extensions[".png"])
		assert.Equal(t, 1, extensions[".json"])

		assert.Equal(t, 2, folderNames["folder1"])
		assert.Equal(t, 2, folderNames["folder2"])
	})

	t.Run("should populate jobs for nested files with nested folder paths", func(t *testing.T) {
		_, notesDir := setupTempNotesDir(t)

		writeFilesRelative(t, notesDir, map[string]string{
			filepath.Join("folder1", "top.md"):              "# Top level",
			filepath.Join("folder1", "nested", "deep.md"):   "# Deep markdown",
			filepath.Join("folder1", "nested", "asset.png"): "binary content",
		})

		receivedJobs := collectPopulateJobs(t, notesDir)
		fileJobs := filterFileJobs(receivedJobs)

		assert.Len(t, fileJobs, 3)

		jobsByFileID := make(map[string]documentJob)
		for _, job := range fileJobs {
			jobsByFileID[job.entryId] = job
		}

		require.Contains(t, jobsByFileID, filepath.Join("folder1", "top.md"))
		require.Contains(t, jobsByFileID, filepath.Join("folder1", "nested", "deep.md"))
		require.Contains(t, jobsByFileID, filepath.Join("folder1", "nested", "asset.png"))

		assert.Equal(t, "folder1", jobsByFileID[filepath.Join("folder1", "top.md")].folder)
		assert.Equal(t, filepath.Join("folder1", "nested"), jobsByFileID[filepath.Join("folder1", "nested", "deep.md")].folder)
		assert.Equal(t, filepath.Join("folder1", "nested"), jobsByFileID[filepath.Join("folder1", "nested", "asset.png")].folder)
	})

	t.Run("should emit a folder job for empty folders", func(t *testing.T) {
		_, notesDir := setupTempNotesDir(t)

		emptyFolderPath := filepath.Join(notesDir, "empty-folder")
		require.NoError(t, os.MkdirAll(emptyFolderPath, 0755))

		receivedJobs := collectPopulateJobs(t, notesDir)
		require.Len(t, receivedJobs, 1)
		assert.True(t, receivedJobs[0].isFolder)
		assert.Equal(t, "empty-folder/", receivedJobs[0].entryId)
	})

	t.Run("should skip hidden files and hidden folders", func(t *testing.T) {
		_, notesDir := setupTempNotesDir(t)

		writeFilesRelative(t, notesDir, map[string]string{
			filepath.Join("folder1", "visible.md"):             "# Visible",
			filepath.Join("folder1", ".hidden-file.md"):        "# Hidden file",
			filepath.Join("folder1", ".visible.md.json"):       `{"tags":["private"]}`,
			filepath.Join("folder1", ".hidden-dir", "deep.md"): "# In hidden dir",
			filepath.Join(".hidden-top", "note.md"):            "# In hidden top-level folder",
		})

		receivedJobs := collectPopulateJobs(t, notesDir)
		fileJobs := filterFileJobs(receivedJobs)

		assert.Len(t, fileJobs, 1)
		assert.Equal(t, "visible.md", fileJobs[0].entryName)
	})
}

func TestStartWorker(t *testing.T) {
	t.Parallel()

	t.Run("should process markdown and attachment files correctly", func(t *testing.T) {
		projectDir, notesDir := setupTempNotesDir(t)

		createFolderWithFiles(t, notesDir, "test-folder", map[string]string{
			"note1.md":  "# Note 1",
			"note2.md":  "# Note 2",
			"image.png": "binary content",
		})

		receivedResults := runWorkerJobs(projectDir, []documentJob{
			{folder: "test-folder", entryName: "note1.md"},
			{folder: "test-folder", entryName: "note2.md"},
			{folder: "test-folder", entryName: "image.png"},
		})

		assert.Len(t, receivedResults, 3)

		markdownCount := 0
		attachmentCount := 0
		for _, result := range receivedResults {
			assert.NoError(t, result.err)
			if doc, ok := result.document.(NoteBleveDocument); ok {
				markdownCount++
				assert.Equal(t, "test-folder", doc.Folder)
			} else if doc, ok := result.document.(attachmentBleveDocument); ok {
				attachmentCount++
				assert.Equal(t, "test-folder", doc.Folder)
				assert.Equal(t, "image.png", doc.FileName)
				assert.Equal(t, ".png", doc.FileExtension)
			}
		}

		assert.Equal(t, 2, markdownCount)
		assert.Equal(t, 1, attachmentCount)
	})

	t.Run("should return error result for non-existent file", func(t *testing.T) {
		receivedResults := runWorkerJobs(t.TempDir(), []documentJob{{folder: "test-folder", entryName: "file.md"}})

		assert.Len(t, receivedResults, 1)
		assert.ErrorIs(t, receivedResults[0].err, os.ErrNotExist)
		assert.Nil(t, receivedResults[0].document)
	})

	t.Run("worker rejects missing attachments", func(t *testing.T) {
		results := runWorkerJobs(t.TempDir(), []documentJob{{entryId: "missing.png", entryName: "missing.png"}})

		require.Len(t, results, 1)
		assert.ErrorIs(t, results[0].err, os.ErrNotExist)
	})
}

func TestIndexFolderTree(t *testing.T) {
	t.Parallel()

	t.Run("should return error for non-existent notes directory", func(t *testing.T) {
		tmpDir := t.TempDir()
		index := createTempIndex(t, tmpDir)

		err := IndexFolderTree("/non/existent/path", "", index)
		assert.Error(t, err)
	})

	t.Run("should index nested markdown and attachment files", func(t *testing.T) {
		projectDir, notesDir := setupTempNotesDir(t)

		index := createTempIndex(t, projectDir)

		writeFilesRelative(t, notesDir, map[string]string{
			filepath.Join("folder1", "nested", "deep-note.md"): "# Deep note",
			filepath.Join("folder1", "nested", "asset.png"):    "binary content",
		})

		err := IndexFolderTree(projectDir, "", index)
		require.NoError(t, err)

		deepMarkdownID := filepath.Join("folder1", "nested", "deep-note.md")
		deepAttachmentID := filepath.Join("folder1", "nested", "asset.png")

		deepMarkdownDoc, err := index.Document(deepMarkdownID)
		require.NoError(t, err)
		require.NotNil(t, deepMarkdownDoc)

		deepAttachmentDoc, err := index.Document(deepAttachmentID)
		require.NoError(t, err)
		require.NotNil(t, deepAttachmentDoc)
	})

	t.Run("skips dangling symlinks and flushes valid notes", func(t *testing.T) {
		projectDir, notesDir := setupTempNotesDir(t)
		index := createTempIndex(t, projectDir)

		writeFilesRelative(t, notesDir, map[string]string{
			"note1.md": "# Note 1",
			"note2.md": "# Note 2",
		})
		require.NoError(t, os.Symlink("nonexistent.md", filepath.Join(notesDir, "dangling.md")))

		require.NoError(t, IndexFolderTree(projectDir, "", index))

		for _, id := range []string{"note1.md", "note2.md"} {
			doc, err := index.Document(id)
			require.NoError(t, err)
			assert.NotNil(t, doc, id)
		}
		danglingDoc, err := index.Document("dangling.md")
		require.NoError(t, err)
		assert.Nil(t, danglingDoc)
	})

	t.Run("skips unreadable subdirectories and continues indexing siblings", func(t *testing.T) {
		if os.Geteuid() == 0 {
			t.Skip("root ignores directory permission restrictions")
		}

		projectDir, notesDir := setupTempNotesDir(t)
		index := createTempIndex(t, projectDir)

		// filepath.WalkDir visits entries in lexical order, so aaa_locked fails
		// os.ReadDir before zzz_sibling is reached; sibling indexing proves the
		// walk logged and skipped the error instead of aborting.
		lockedDir := filepath.Join(notesDir, "aaa_locked")
		require.NoError(t, os.MkdirAll(lockedDir, 0755))
		require.NoError(t, os.WriteFile(filepath.Join(lockedDir, "secret.md"), []byte("# Secret"), 0644))
		require.NoError(t, os.Chmod(lockedDir, 0000))
		t.Cleanup(func() {
			_ = os.Chmod(lockedDir, 0755)
		})

		writeFilesRelative(t, notesDir, map[string]string{
			filepath.Join("zzz_sibling", "note.md"): "# Sibling",
		})

		require.NoError(t, IndexFolderTree(projectDir, "", index))

		siblingDoc, err := index.Document(filepath.Join("zzz_sibling", "note.md"))
		require.NoError(t, err)
		assert.NotNil(t, siblingDoc)
	})
}

func TestIndexDiscoveredFilesSkipsHiddenSidecars(t *testing.T) {
	t.Parallel()

	projectDir, notesDir := setupTempNotesDir(t)
	index := createTempIndex(t, projectDir)

	writeFilesRelative(t, notesDir, map[string]string{
		filepath.Join("folder", "note.md"):       "# Visible",
		filepath.Join("folder", ".note.md.json"): `{"metadata":"secret"}`,
	})

	require.NoError(t, IndexDiscoveredFiles(DiscoveredFilesOptions{
		ProjectPath: projectDir,
		FilePaths: []string{
			filepath.Join(notesDir, "folder", "note.md"),
			filepath.Join(notesDir, "folder", ".note.md.json"),
		},
		Index:       index,
		WorkerCount: 1,
	}))

	noteDoc, err := index.Document(filepath.Join("folder", "note.md"))
	require.NoError(t, err)
	assert.NotNil(t, noteDoc)

	sidecarDoc, err := index.Document(filepath.Join("folder", ".note.md.json"))
	require.NoError(t, err)
	assert.Nil(t, sidecarDoc)
}

// failingBatchIndex keeps real document construction and lookups while failing
// the persistence boundary that must stop the entire pipeline.
type testBatchIndex interface {
	bleve.Index
}

type failingBatchIndex struct {
	testBatchIndex
	err error
}

func (index *failingBatchIndex) Batch(_ *bleve.Batch) error {
	return index.err
}

func TestIndexDiscoveredFilesPipeline(t *testing.T) {
	t.Parallel()

	t.Run("indexes full and final batches with a nonpositive worker count", func(t *testing.T) {
		projectDir, notesDir := setupTempNotesDir(t)
		index := createTempIndex(t, projectDir)

		const batchSize = 3
		paths := make([]string, 0, batchSize+1)

		for i := 0; i <= batchSize; i++ {
			path := filepath.Join(notesDir, fmt.Sprintf("attachment-%d.png", i))
			require.NoError(t, os.WriteFile(path, []byte("attachment"), 0644))
			paths = append(paths, path)
		}

		err := indexDiscoveredFiles(DiscoveredFilesOptions{
			ProjectPath: projectDir,
			FilePaths:   paths,
			Index:       index,
			WorkerCount: 0,
		}, batchSize)

		require.NoError(t, err)
		count, err := index.DocCount()
		require.NoError(t, err)
		assert.Equal(t, uint64(len(paths)), count)
	})

	t.Run("skips unreadable files and flushes remaining documents", func(t *testing.T) {
		projectDir, notesDir := setupTempNotesDir(t)
		index := createTempIndex(t, projectDir)

		path := filepath.Join(notesDir, "note.md")
		require.NoError(t, os.WriteFile(path, []byte("New content"), 0644))
		original := createNoteBleveDocument("Original content", "", "note.md")
		require.NoError(t, index.Index("note.md", original))

		err := IndexDiscoveredFiles(DiscoveredFilesOptions{
			ProjectPath: projectDir,
			FilePaths:   []string{path, filepath.Join(notesDir, "missing.md")},
			Index:       index,
			WorkerCount: 2,
		})

		require.NoError(t, err)
		result, err := index.Search(bleve.NewSearchRequest(bleve.NewMatchQuery("New")))
		require.NoError(t, err)
		assert.Equal(t, uint64(1), result.Total)
		count, err := index.DocCount()
		require.NoError(t, err)
		assert.Equal(t, uint64(1), count)
	})

	t.Run("returns final batch errors", func(t *testing.T) {
		projectDir, notesDir := setupTempNotesDir(t)
		index := createTempIndex(t, projectDir)

		path := filepath.Join(notesDir, "note.md")
		require.NoError(t, os.WriteFile(path, []byte("Note"), 0644))
		batchErr := errors.New("batch failed")
		failingIndex := &failingBatchIndex{testBatchIndex: index, err: batchErr}

		err := IndexDiscoveredFiles(DiscoveredFilesOptions{
			ProjectPath: projectDir,
			FilePaths:   []string{path},
			Index:       failingIndex,
			WorkerCount: 1,
		})

		assert.ErrorIs(t, err, batchErr)
	})
}

func TestIndexingPipelineFailure(t *testing.T) {
	t.Parallel()

	t.Run("cancels and joins discovery after an intermediate batch fails", func(t *testing.T) {
		projectDir, notesDir := setupTempNotesDir(t)
		index := createTempIndex(t, projectDir)

		batchErr := errors.New("batch failed")
		failingIndex := &failingBatchIndex{testBatchIndex: index, err: batchErr}
		discoveryStopped := make(chan struct{})
		discover := func(ctx context.Context, jobs chan<- documentJob) error {
			defer close(discoveryStopped)
			for i := 0; ; i++ {
				name := fmt.Sprintf("attachment-%d.png", i)
				if err := os.WriteFile(filepath.Join(notesDir, name), []byte("attachment"), 0600); err != nil {
					return err
				}
				job := documentJob{entryId: name, entryName: name}
				if err := enqueueDocumentJob(ctx, jobs, job); err != nil {
					return err
				}
			}
		}

		err := indexFiles(fileIndexingOptions{
			projectPath: projectDir,
			index:       failingIndex,
			workerCount: 2,
			batchSize:   3,
			discover:    discover,
		})

		assert.ErrorIs(t, err, batchErr)
		select {
		case <-discoveryStopped:
		default:
			t.Fatal("indexing returned before discovery stopped")
		}
	})

	t.Run("returns discovery errors", func(t *testing.T) {
		projectDir, _ := setupTempNotesDir(t)
		index := createTempIndex(t, projectDir)

		discoveryErr := errors.New("directory disappeared")
		discover := func(context.Context, chan<- documentJob) error { return discoveryErr }

		err := indexFiles(fileIndexingOptions{
			projectPath: projectDir,
			index:       index,
			workerCount: 2,
			batchSize:   DEFAULT_BATCH_SIZE,
			discover:    discover,
		})

		assert.ErrorIs(t, err, discoveryErr)
	})
}

func TestIndexFolderTreeSubtree(t *testing.T) {
	t.Parallel()

	t.Run("indexes only the visible subtree with path based IDs", func(t *testing.T) {
		env := setupTestEnv(t)
		writeFilesRelative(t, env.NotesDir, map[string]string{
			"parent/note.md":         markdownWithId,
			"parent/nested/note.md":  basicMarkdown,
			"parent/nested/asset":    "attachment",
			"parent/.hidden.md":      "hidden",
			"parent/.hidden.png":     "hidden",
			"parent/.hidden/note.md": "hidden",
			"sibling/note.md":        "outside subtree",
		})
		env.createTestFolder("parent/empty")

		require.NoError(t, IndexFolderTree(env.TmpDir, "parent", env.Index))

		result, err := env.Index.Search(bleve.NewSearchRequest(bleve.NewMatchAllQuery()))
		require.NoError(t, err)
		ids := make([]string, 0, len(result.Hits))
		for _, hit := range result.Hits {
			ids = append(ids, hit.ID)
		}
		assert.ElementsMatch(t, []string{"parent/", "parent/note.md", "parent/nested/", "parent/nested/note.md", "parent/nested/asset", "parent/empty/"}, ids)
	})

	t.Run("returns an error for a missing subtree", func(t *testing.T) {
		env := setupTestEnv(t)

		err := IndexFolderTree(env.TmpDir, "missing", env.Index)

		assert.ErrorIs(t, err, os.ErrNotExist)
	})

	t.Run("commits the remainder after a full batch", func(t *testing.T) {
		env := setupTestEnv(t)
		folder := env.createTestFolder("large")
		const batchSize = 3
		for i := 0; i < batchSize+1; i++ {
			env.createFile(folder, fmt.Sprintf("attachment-%04d.bin", i), "data")
		}

		require.NoError(t, indexFolderTree(FolderIndexOptions{
			ProjectPath: env.TmpDir,
			Folder:      "large",
			Index:       env.Index,
			BatchSize:   batchSize,
		}))

		count, err := env.Index.DocCount()
		require.NoError(t, err)
		assert.EqualValues(t, batchSize+2, count)
	})
}
