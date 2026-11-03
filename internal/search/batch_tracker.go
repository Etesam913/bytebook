package search

import (
	"sync/atomic"

	"github.com/blevesearch/bleve/v2"
)

type trackedIndex interface{ bleve.Index }

// BatchTracker records successful commits, including intermediate full batches.
type BatchTracker struct {
	trackedIndex
	committed atomic.Bool
}

// TrackBatches wraps an index to record successful batch commits.
func TrackBatches(index bleve.Index) *BatchTracker {
	return &BatchTracker{trackedIndex: index}
}

func (t *BatchTracker) Batch(batch *bleve.Batch) error {
	if err := t.trackedIndex.Batch(batch); err != nil {
		return err
	}
	t.committed.Store(true)
	return nil
}

// Committed reports whether any batch was successfully committed.
func (t *BatchTracker) Committed() bool {
	return t.committed.Load()
}
