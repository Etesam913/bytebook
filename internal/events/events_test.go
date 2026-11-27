package events

import (
	"fmt"
	"testing"

	"github.com/blevesearch/bleve/v2"
	"github.com/etesam913/bytebook/internal/search"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

// addBatchDocs queues n documents on batch without committing them
func addBatchDocs(t *testing.T, batch *bleve.Batch, n int) {
	for i := range n {
		require.NoError(t, batch.Index(fmt.Sprintf("doc-%d", i), map[string]string{"text": "x"}))
	}
}

func TestFlushBatchIfFull(t *testing.T) {
	t.Parallel()

	t.Run("leaves a batch below the threshold uncommitted", func(t *testing.T) {
		idx := createTestIndex(t)
		batch := idx.NewBatch()
		addBatchDocs(t, batch, 2)

		require.NoError(t, search.FlushBatchIfFull(idx, batch, 3))

		assert.EqualValues(t, 2, batch.Size())
		count, err := idx.DocCount()
		require.NoError(t, err)
		assert.Zero(t, count)
	})

	t.Run("commits and resets a batch at the threshold", func(t *testing.T) {
		idx := createTestIndex(t)
		batch := idx.NewBatch()
		addBatchDocs(t, batch, 3)

		require.NoError(t, search.FlushBatchIfFull(idx, batch, 3))

		assert.Zero(t, batch.Size())
		count, err := idx.DocCount()
		require.NoError(t, err)
		assert.EqualValues(t, 3, count)
	})

	t.Run("resets the batch and returns the error when the commit fails", func(t *testing.T) {
		idx, err := search.OpenOrCreateIndex(t.TempDir())
		require.NoError(t, err)
		batch := idx.NewBatch()
		addBatchDocs(t, batch, 3)
		require.NoError(t, idx.Close())

		assert.Error(t, search.FlushBatchIfFull(idx, batch, 3))
		assert.Zero(t, batch.Size())
	})
}

func TestWithBatchNotifiesAfterCommittedChanges(t *testing.T) {
	t.Run("notifies once after intermediate and final commits", func(t *testing.T) {
		params := createTestParams(t)
		calls := 0
		params.notifyIndexUpdate = func() {
			calls++
			count, err := rawIndex(params).DocCount()
			require.NoError(t, err)
			assert.EqualValues(t, 3, count)
		}

		params.withBatch(func(idx bleve.Index, batch *bleve.Batch) {
			addBatchDocs(t, batch, 2)
			require.NoError(t, search.FlushBatchIfFull(idx, batch, 2))
			require.NoError(t, batch.Index("last", map[string]string{"text": "x"}))
		})

		assert.Equal(t, 1, calls)
	})

	t.Run("notifies when the final batch is exactly full", func(t *testing.T) {
		params := createTestParams(t)
		calls := 0
		params.notifyIndexUpdate = func() { calls++ }

		params.withBatch(func(idx bleve.Index, batch *bleve.Batch) {
			addBatchDocs(t, batch, 2)
			require.NoError(t, search.FlushBatchIfFull(idx, batch, 2))
		})

		assert.Equal(t, 1, calls)
	})

	t.Run("does not notify for an empty or failed batch", func(t *testing.T) {
		idx, err := search.OpenOrCreateIndex(t.TempDir())
		require.NoError(t, err)
		params := EventParams{Index: search.NewIndexHolder(idx)}
		calls := 0
		params.notifyIndexUpdate = func() { calls++ }

		params.withBatch(func(_ bleve.Index, _ *bleve.Batch) {})

		require.NoError(t, idx.Close())
		params.withBatch(func(_ bleve.Index, batch *bleve.Batch) { addBatchDocs(t, batch, 1) })

		assert.Zero(t, calls)
	})
}
