package search

import (
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"syscall"

	"github.com/blevesearch/bleve/v2"
)

type ReconcileDocumentsOptions struct {
	ProjectPath string
	Directories []string
	FilePaths   []string
	Index       bleve.Index
}

// ReconcileDocuments removes missing notes, attachments, and folders after a successful full scan.
// Rechecking disk preserves entries created after discovery. Callers must not use this for partial or failed scans.
// Returns an error without deleting entries whose filesystem state cannot be determined.
func ReconcileDocuments(options ReconcileDocumentsOptions) error {
	return reconcileDocuments(options, DEFAULT_BATCH_SIZE)
}

func reconcileDocuments(options ReconcileDocumentsOptions, batchSize int) error {
	seen := make(map[string]bool, len(options.Directories)+len(options.FilePaths))
	notesRoot := filepath.Join(options.ProjectPath, "notes")

	for _, directory := range options.Directories {
		relative, err := filepath.Rel(notesRoot, directory)
		if err != nil {
			return fmt.Errorf("relative discovered folder path: %w", err)
		}
		seen[filepath.ToSlash(relative)+"/"] = true
	}

	for _, filePath := range options.FilePaths {
		relative, err := filepath.Rel(notesRoot, filePath)
		if err != nil {
			return fmt.Errorf("relative discovered file path: %w", err)
		}
		seen[filepath.ToSlash(relative)] = true
	}
	request := bleve.NewSearchRequest(bleve.NewDisjunctionQuery(
		createTypeQuery(NOTE_TYPE), createTypeQuery(ATTACHMENT_TYPE), createTypeQuery(FOLDER_TYPE),
	))

	request.Size = batchSize
	request.SortBy([]string{"_id"})

	for {
		result, err := options.Index.Search(request)
		if err != nil {
			return fmt.Errorf("find stale documents: %w", err)
		}

		if len(result.Hits) == 0 {
			return nil
		}

		batch := options.Index.NewBatch()

		for _, hit := range result.Hits {
			if seen[hit.ID] {
				continue
			}

			stale, err := isStaleDocument(options.ProjectPath, hit.ID)
			if err != nil {
				return err
			}

			if stale {
				batch.Delete(hit.ID)
			}
		}

		if err := flushBatch(options.Index, batch); err != nil {
			return err
		}

		request.SetSearchAfter(result.Hits[len(result.Hits)-1].Sort)
	}
}

// isStaleDocument checks whether a normalized document ID is missing or has changed kind on disk.
func isStaleDocument(projectPath, documentID string) (bool, error) {
	// Only our normalized notes-relative IDs are eligible for filesystem reconciliation.
	isFolder := strings.HasSuffix(documentID, "/")
	relative := strings.TrimSuffix(documentID, "/")

	if relative == "." || filepath.IsAbs(relative) || filepath.Clean(relative) != relative || relative == ".." || strings.HasPrefix(relative, "../") {
		return false, nil
	}

	info, err := os.Stat(filepath.Join(projectPath, "notes", relative))
	if os.IsNotExist(err) || errors.Is(err, syscall.ENOTDIR) || (err == nil && info.IsDir() != isFolder) {
		return true, nil
	}

	if err != nil {
		return false, fmt.Errorf("stat indexed path %q: %w", relative, err)
	}

	return false, nil
}
