package search

import (
	"context"
	"fmt"
	"io/fs"
	"log"
	"path/filepath"
	"strings"
	"sync"

	"github.com/blevesearch/bleve/v2"
	"github.com/etesam913/bytebook/internal/util"
	"golang.org/x/sync/errgroup"
)

const MAX_JOBS = 100

type documentJob struct {
	entryId   string
	folder    string
	entryName string
	isFolder  bool
}

type documentResult struct {
	err      error
	entryId  string
	document any
}

type FolderIndexOptions struct {
	ProjectPath string
	Folder      string
	Index       bleve.Index
	BatchSize   int
}

type DiscoveredFilesOptions struct {
	ProjectPath string
	FilePaths   []string
	Index       bleve.Index
	WorkerCount int
}

type fileIndexingOptions struct {
	projectPath string
	index       bleve.Index
	workerCount int
	batchSize   int
	discover    func(context.Context, chan<- documentJob) error
}

// IndexFolderTree recursively upserts a notes-relative subtree in bounded batches.
// An empty folder indexes the entire notes directory.
// Completed batches remain committed if a later discovery or indexing operation fails.
func IndexFolderTree(projectPath, folder string, bleveIndex bleve.Index) error {
	return indexFolderTree(FolderIndexOptions{
		ProjectPath: projectPath,
		Folder:      folder,
		Index:       bleveIndex,
		BatchSize:   DEFAULT_BATCH_SIZE,
	})
}

func indexFolderTree(options FolderIndexOptions) error {
	return indexFiles(folderIndexingOptions(options))
}

// IndexFolderTreeToBatch queues a subtree in batch, flushing full batches as needed.
// The caller owns the remaining batch, including when indexing fails.
func IndexFolderTreeToBatch(batch *bleve.Batch, options FolderIndexOptions) error {
	return indexFilesToBatch(batch, folderIndexingOptions(options))
}

func folderIndexingOptions(options FolderIndexOptions) fileIndexingOptions {
	return fileIndexingOptions{
		projectPath: options.ProjectPath,
		index:       options.Index,
		workerCount: util.WORKER_COUNT,
		batchSize:   options.BatchSize,
		discover:    discoverFolderTree(options.ProjectPath, options.Folder),
	}
}

// discoverFolderTree returns the job discovery for a notes-relative subtree.
func discoverFolderTree(projectPath, folder string) func(context.Context, chan<- documentJob) error {
	return func(ctx context.Context, jobs chan<- documentJob) error {
		return populateJobs(ctx, projectPath, filepath.Join(projectPath, "notes", folder), jobs)
	}
}

// IndexDiscoveredFiles upserts already-discovered files using bounded worker concurrency.
func IndexDiscoveredFiles(options DiscoveredFilesOptions) error {
	return indexDiscoveredFiles(options, DEFAULT_BATCH_SIZE)
}

func indexDiscoveredFiles(options DiscoveredFilesOptions, batchSize int) error {
	if len(options.FilePaths) == 0 {
		return nil
	}
	discover := func(ctx context.Context, jobs chan<- documentJob) error {
		for _, filePath := range options.FilePaths {
			if err := ctx.Err(); err != nil {
				return err
			}
			if shouldSkipIndexedPath(options.ProjectPath, filePath) {
				continue
			}
			job, err := buildDocumentJob(options.ProjectPath, filePath)
			if err != nil {
				log.Printf("Skipping path %s during indexing: %v", filePath, err)
				continue
			}
			if err := enqueueDocumentJob(ctx, jobs, job); err != nil {
				return err
			}
		}
		return nil
	}
	return indexFiles(fileIndexingOptions{
		projectPath: options.ProjectPath,
		index:       options.Index,
		workerCount: options.WorkerCount,
		batchSize:   batchSize,
		discover:    discover,
	})
}

// indexFiles owns the bounded pipeline. A discovery or batch error cancels
// channel operations, and every goroutine exits before the caller gets the error.
// Any documents already added to the batch are still flushed.
func indexFiles(options fileIndexingOptions) error {
	batch := options.index.NewBatch()
	indexErr := indexFilesToBatch(batch, options)

	flushErr := flushBatch(options.index, batch)
	if indexErr != nil {
		if flushErr != nil {
			log.Printf("Error flushing remaining indexing batch after indexing error: %v", flushErr)
		}
		return indexErr
	}

	if flushErr != nil {
		return fmt.Errorf("flush final indexing batch: %w", flushErr)
	}

	return nil
}

func indexFilesToBatch(batch *bleve.Batch, options fileIndexingOptions) error {
	workerCount := max(1, options.workerCount)
	group, ctx := errgroup.WithContext(context.Background())
	jobs := make(chan documentJob, MAX_JOBS)
	results := make(chan documentResult, MAX_JOBS)
	var workers sync.WaitGroup

	group.Go(func() error {
		defer close(jobs)
		if err := options.discover(ctx, jobs); err != nil {
			return fmt.Errorf("discover indexing jobs: %w", err)
		}
		return nil
	})

	workers.Add(workerCount)

	for w := 0; w < workerCount; w++ {
		group.Go(func() error {
			defer workers.Done()
			startWorker(ctx, options.projectPath, jobs, results)
			return nil
		})
	}

	group.Go(func() error {
		workers.Wait()
		close(results)
		return nil
	})

	group.Go(func() error {
		if err := addResultsToIndex(ctx, options.index, batch, results, options.batchSize); err != nil {
			return err
		}
		return ctx.Err()
	})

	return group.Wait()
}

func enqueueDocumentJob(ctx context.Context, jobs chan<- documentJob, job documentJob) error {
	if err := ctx.Err(); err != nil {
		return err
	}

	select {
	case <-ctx.Done():
		return ctx.Err()
	case jobs <- job:
		return nil
	}
}

func addResultsToIndex(ctx context.Context, bleveIndex bleve.Index, bleveBatch *bleve.Batch, results <-chan documentResult, batchSize int) error {
	indexCount := 0

	for {
		var docResult documentResult
		select {
		case <-ctx.Done():
			return ctx.Err()
		case result, ok := <-results:
			if !ok {
				log.Printf("Indexed %d documents", indexCount)
				return nil
			}
			docResult = result
		}

		if docResult.err != nil {
			log.Printf("Skipping document %s during indexing: %v", docResult.entryId, docResult.err)
			continue
		}

		if err := bleveBatch.Index(docResult.entryId, docResult.document); err != nil {
			return fmt.Errorf("add document %s to indexing batch: %w", docResult.entryId, err)
		}

		indexCount += 1

		if err := FlushBatchIfFull(bleveIndex, bleveBatch, batchSize); err != nil {
			return fmt.Errorf("flush indexing batch: %w", err)
		}
	}
}

// populateJobs walks a subtree once, skipping hidden entries, unreadable descendants, and the notes root.
func populateJobs(ctx context.Context, projectPath, root string, jobs chan<- documentJob) error {
	return filepath.WalkDir(root, func(path string, entry fs.DirEntry, err error) error {
		if ctxErr := ctx.Err(); ctxErr != nil {
			return ctxErr
		}

		if err != nil {
			if path == root {
				return err
			}
			log.Printf("Skipping unreadable path %s during indexing: %v", path, err)
			return nil
		}

		if path == filepath.Join(projectPath, "notes") {
			return nil
		}

		if shouldSkipIndexedPath(projectPath, path) {
			if entry.IsDir() {
				return filepath.SkipDir
			}
			return nil
		}

		job, err := buildDocumentJob(projectPath, path)
		if err != nil {
			log.Printf("Skipping path %s during indexing: %v", path, err)
			return nil
		}

		job.isFolder = entry.IsDir()
		if job.isFolder {
			job.entryId += "/"
		}

		return enqueueDocumentJob(ctx, jobs, job)
	})
}

func shouldSkipIndexedPath(projectPath, filePath string) bool {
	notesPath := filepath.Join(projectPath, "notes")
	relativePath, err := filepath.Rel(notesPath, filePath)
	if err != nil {
		return true
	}

	// filepath.Rel returns paths beginning with ".." for files outside the
	// project notes directory; the dotted-part check skips those paths and
	// hidden sidecar files.
	for _, pathPart := range strings.Split(relativePath, string(filepath.Separator)) {
		if strings.HasPrefix(pathPart, ".") {
			return true
		}
	}

	return false
}

// startWorker processes folders and files until discovery ends or the pipeline is cancelled.
func startWorker(ctx context.Context, projectPath string, jobs <-chan documentJob, results chan<- documentResult) {
	for {
		if ctx.Err() != nil {
			return
		}
		var job documentJob
		select {
		case <-ctx.Done():
			return
		case next, ok := <-jobs:
			if !ok {
				return
			}
			job = next
		}

		result := documentResult{entryId: job.entryId}

		if job.isFolder {
			result.document = folderBleveDocument{Type: FOLDER_TYPE, Folder: job.folder, FileName: job.entryName}
		} else {
			result.document, result.err = buildDocument(IndexFileOptions{
				ProjectPath: projectPath,
				Folder:      job.folder,
				FileName:    job.entryName,
			})
		}

		select {
		case <-ctx.Done():
			return
		case results <- result:
		}
	}
}

// buildDocumentJob converts an absolute file path under notes/ into the metadata
// needed by the existing worker/indexing pipeline.
func buildDocumentJob(projectPath, filePath string) (documentJob, error) {
	notesPath := filepath.Join(projectPath, "notes")
	fileID, err := filepath.Rel(notesPath, filePath)
	if err != nil {
		return documentJob{}, err
	}

	folderPath, fileName := filepath.Split(fileID)
	folderPath = strings.TrimSuffix(folderPath, string(filepath.Separator))

	return documentJob{
		entryId:   fileID,
		folder:    folderPath,
		entryName: fileName,
	}, nil
}
