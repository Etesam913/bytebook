package cloudsync

import (
	"context"
	"fmt"
	"os"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"golang.org/x/oauth2"
)

// Talks to the real database, so it only runs when a signed-in test account is supplied:
//
//	BYTEBOOK_SYNC_UID=<uid> BYTEBOOK_SYNC_ID_TOKEN=<id token> go test ./internal/cloudsync/ -run TestFirestoreSmoke -v
//
// BYTEBOOK_SYNC_DATABASE overrides DATABASE_ID.
func TestFirestoreSmoke(t *testing.T) {
	uid, idToken := os.Getenv("BYTEBOOK_SYNC_UID"), os.Getenv("BYTEBOOK_SYNC_ID_TOKEN")
	if uid == "" || idToken == "" {
		t.Skip("set BYTEBOOK_SYNC_UID and BYTEBOOK_SYNC_ID_TOKEN to run against Firestore")
	}
	if database := os.Getenv("BYTEBOOK_SYNC_DATABASE"); database != "" {
		DATABASE_ID = database
	}
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	tokenSource := oauth2.StaticTokenSource(&oauth2.Token{AccessToken: idToken})
	store, err := NewFirestoreStore(ctx, uid, tokenSource)
	require.NoError(t, err)
	defer store.Close()
	// A unique path per run, so a document left by a failed run cannot interfere.
	doc := Doc{Path: fmt.Sprintf("smoke/%d.md", time.Now().UnixNano()), Kind: KindNote, Content: "# Smoke", Hash: "a", Rev: 1, DeviceID: "smoke-test"}
	t.Cleanup(func() {
		_, err := store.(*firestoreStore).files.Doc(DocID(doc.Path)).Delete(context.Background())
		assert.NoError(t, err)
	})

	t.Run("Reports no document for a path that was never written", func(t *testing.T) {
		_, found, err := store.Get(ctx, doc.Path)

		require.NoError(t, err)
		assert.False(t, found)
	})

	t.Run("Stores a new document and returns it by path and from a full pull", func(t *testing.T) {
		require.NoError(t, store.Write(ctx, doc))

		// A page size of one forces the pull to fetch a second page.
		pageSize := PULL_PAGE_SIZE
		PULL_PAGE_SIZE = 1
		t.Cleanup(func() { PULL_PAGE_SIZE = pageSize })

		stored, found, err := store.Get(ctx, doc.Path)
		docs, pullErr := pull(ctx, store, time.Time{})

		require.NoError(t, err)
		require.True(t, found)
		assert.Equal(t, "# Smoke", stored.Content)
		assert.False(t, stored.UpdatedAt.IsZero())
		require.NoError(t, pullErr)
		assert.NotNil(t, findDoc(docs, doc.Path))
	})

	t.Run("Rejects a write that skips or repeats a revision", func(t *testing.T) {
		repeated, skipped := doc, doc
		skipped.Rev = 3

		repeatedErr := store.Write(ctx, repeated)
		skippedErr := store.Write(ctx, skipped)

		assert.ErrorIs(t, repeatedErr, ErrStale)
		assert.ErrorIs(t, skippedErr, ErrStale)
	})

	t.Run("Rejects a note too large for one document", func(t *testing.T) {
		large := doc
		large.Rev = 2
		large.Content = string(make([]byte, MAX_CONTENT_BYTES+1))

		err := store.Write(ctx, large)

		assert.ErrorIs(t, err, ErrTooLarge)
	})

	t.Run("Delivers the next revision to a listener and to a delta pull", func(t *testing.T) {
		stored, _, err := store.Get(ctx, doc.Path)
		require.NoError(t, err)
		cursor := stored.UpdatedAt
		listenCtx, stopListening := context.WithCancel(ctx)
		defer stopListening()
		received := make(chan Doc, 1)
		listenErr := make(chan error, 1)
		go func() {
			listenErr <- store.Listen(listenCtx, cursor, func(changed Doc) {
				if changed.Path == doc.Path {
					received <- changed
				}
			})
		}()
		tombstone := Doc{Path: doc.Path, Kind: KindNote, Rev: 2, Deleted: true, DeviceID: "smoke-test"}

		require.NoError(t, store.Write(ctx, tombstone))

		select {
		case changed := <-received:
			assert.True(t, changed.Deleted)
			assert.Empty(t, changed.Content)
		case <-ctx.Done():
			t.Fatal("listener never saw the write")
		}
		stopListening()
		assert.NoError(t, <-listenErr)
		after, err := pull(ctx, store, cursor)
		require.NoError(t, err)
		require.NotNil(t, findDoc(after, doc.Path))
		assert.EqualValues(t, 2, findDoc(after, doc.Path).Rev)
	})

	t.Run("Is refused access to another user's documents", func(t *testing.T) {
		other, err := NewFirestoreStore(ctx, "not-"+uid, tokenSource)
		require.NoError(t, err)
		defer other.Close()

		_, err = pull(ctx, other, time.Time{})

		assert.Error(t, err)
	})
}

// pull collects everything ChangedSince delivers.
func pull(ctx context.Context, store RemoteStore, cursor time.Time) ([]Doc, error) {
	var docs []Doc
	err := store.ChangedSince(ctx, cursor, func(doc Doc) { docs = append(docs, doc) })
	return docs, err
}

func findDoc(docs []Doc, notePath string) *Doc {
	for i := range docs {
		if docs[i].Path == notePath {
			return &docs[i]
		}
	}
	return nil
}
