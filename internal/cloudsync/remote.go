// remote.go is the only file that talks to Firestore. The engine depends on the
// RemoteStore interface so tests can use an in-memory fake.
//
// Each note is one document at users/<uid>/files/<id>, where the id is a hash
// of the note's path. Two devices that create the same path therefore write to
// the same document, and a rename is a delete of one path plus a create of another.

package cloudsync

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"time"

	"cloud.google.com/go/firestore"
	"golang.org/x/oauth2"
	"google.golang.org/api/option"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"
)

var (
	PROJECT_ID  = "inner-radius-446219-f7"
	DATABASE_ID = "bytebook"
	// Firestore caps a document at 1 MiB; this leaves room for the other fields.
	MAX_CONTENT_BYTES = 900 * 1024
	// How many documents one request fetches when pulling changes.
	PULL_PAGE_SIZE = 500
)

// KindNote is the only kind synced so far; folders exist implicitly through note paths.
const KindNote = "note"

var (
	// ErrStale means another device wrote the document after this one last synced it.
	ErrStale = errors.New("remote changed since last sync")
	// ErrTooLarge means the note cannot fit in a single Firestore document.
	ErrTooLarge = errors.New("note is too large to sync")
)

// Doc is one remote document. A deleted note stays forever as a tombstone
// (Deleted set, Content empty) so other devices learn about the delete.
type Doc struct {
	Path    string `firestore:"path"`
	Kind    string `firestore:"kind"`
	Content string `firestore:"content,omitempty"`
	Hash    string `firestore:"contentHash"`
	// Rev starts at 1 and goes up by one on every write, from any device.
	Rev      int64  `firestore:"rev"`
	Deleted  bool   `firestore:"deleted"`
	DeviceID string `firestore:"deviceId"`
	// UpdatedAt is set by the server on every write and is what the pull cursor tracks.
	UpdatedAt time.Time `firestore:"updatedAt,serverTimestamp"`
}

// DocID derives a note's document id from its path. Returns a hex SHA-256,
// since a path can contain characters a document id cannot.
func DocID(notePath string) string {
	sum := sha256.Sum256([]byte(notePath))
	return hex.EncodeToString(sum[:])
}

// RemoteStore is the set of remote operations the sync engine needs.
type RemoteStore interface {
	// Write stores doc, returning ErrStale unless the stored revision is doc.Rev-1.
	Write(ctx context.Context, doc Doc) error
	// ChangedSince calls onDoc for each document written after cursor, oldest
	// first. A zero cursor visits every document.
	ChangedSince(ctx context.Context, cursor time.Time, onDoc func(Doc)) error
	// Listen calls onChange for each document written after cursor until ctx ends.
	Listen(ctx context.Context, cursor time.Time, onChange func(Doc)) error
	// Get fetches the document for one path. Returns false when there is none.
	Get(ctx context.Context, notePath string) (Doc, bool, error)
	Close() error
}

type firestoreStore struct {
	client *firestore.Client
	files  *firestore.CollectionRef
}

// NewFirestoreStore connects as the signed-in user: tokenSource supplies their
// Firebase ID token, so Firestore applies the security rules for uid.
// Returns a store the caller must Close.
func NewFirestoreStore(ctx context.Context, uid string, tokenSource oauth2.TokenSource) (RemoteStore, error) {
	client, err := firestore.NewClientWithDatabase(ctx, PROJECT_ID, DATABASE_ID, option.WithTokenSource(tokenSource))
	if err != nil {
		return nil, fmt.Errorf("connecting to Firestore: %w", err)
	}
	return &firestoreStore{client: client, files: client.Collection("users/" + uid + "/files")}, nil
}

// Write stores doc if its revision is exactly one past the stored one, as a
// single request. It deliberately avoids a server-side transaction: Firebase's
// own client SDKs never open one with an end-user ID token.
// Returns ErrStale when another device wrote first, or ErrTooLarge for an oversized note.
func (s *firestoreStore) Write(ctx context.Context, doc Doc) error {
	if len(doc.Content) > MAX_CONTENT_BYTES {
		return fmt.Errorf("writing %q: %w", doc.Path, ErrTooLarge)
	}
	// A zero time tells the client to let the server stamp the write.
	doc.UpdatedAt = time.Time{}
	ref := s.files.Doc(DocID(doc.Path))

	var err error
	if doc.Rev == 1 {
		// Create fails if the document exists, which is the revision check for a first write.
		_, err = ref.Create(ctx, doc)
		if status.Code(err) == codes.AlreadyExists {
			err = ErrStale
		}
	} else {
		// The security rules only accept an update whose rev is the stored rev
		// plus one, checked atomically with the write. That is what stops two
		// devices both succeeding, so the rules must keep that condition.
		_, err = ref.Set(ctx, doc)
		if status.Code(err) == codes.PermissionDenied && s.isStale(ctx, doc) {
			err = ErrStale
		}
	}
	if err != nil {
		return fmt.Errorf("writing %q: %w", doc.Path, err)
	}
	return nil
}

// isStale tells a write the rules rejected for its revision apart from one
// rejected because the user has no access at all.
func (s *firestoreStore) isStale(ctx context.Context, doc Doc) bool {
	stored, found, err := s.Get(ctx, doc.Path)
	return err == nil && (!found || stored.Rev != doc.Rev-1)
}

// ChangedSince pulls the documents written after cursor, oldest first, a page
// at a time, and hands each to onDoc before fetching the next page. Memory
// stays flat however many documents there are, and a pull that fails partway
// has already delivered the pages before it.
// Returns the error that stopped the pull, or nil once every page is delivered.
func (s *firestoreStore) ChangedSince(ctx context.Context, cursor time.Time, onDoc func(Doc)) error {
	page := s.changedSinceQuery(cursor).Limit(PULL_PAGE_SIZE)
	for {
		snapshots, err := page.Documents(ctx).GetAll()
		if err != nil {
			return fmt.Errorf("pulling remote changes: %w", err)
		}
		for _, snapshot := range snapshots {
			doc, err := toDoc(snapshot)
			if err != nil {
				return err
			}
			onDoc(doc)
		}
		if len(snapshots) < PULL_PAGE_SIZE {
			return nil
		}
		// Resuming from the last snapshot, not its timestamp, keeps documents
		// that share that timestamp from being skipped.
		page = s.changedSinceQuery(cursor).Limit(PULL_PAGE_SIZE).StartAfter(snapshots[len(snapshots)-1])
	}
}

// Listen streams documents written after cursor to onChange as they arrive.
// Returns nil once ctx is cancelled, or the error that broke the stream.
func (s *firestoreStore) Listen(ctx context.Context, cursor time.Time, onChange func(Doc)) error {
	snapshots := s.changedSinceQuery(cursor).Snapshots(ctx)
	defer snapshots.Stop()
	for {
		snapshot, err := snapshots.Next()
		if ctx.Err() != nil {
			return nil
		}
		if err != nil {
			return fmt.Errorf("listening for remote changes: %w", err)
		}
		for _, change := range snapshot.Changes {
			// Sync never removes documents, so a removal is someone clearing data
			// by hand in the console. Deleting local notes over that would be wrong.
			if change.Kind == firestore.DocumentRemoved {
				continue
			}
			doc, err := toDoc(change.Doc)
			if err != nil {
				return err
			}
			onChange(doc)
		}
	}
}

func (s *firestoreStore) changedSinceQuery(cursor time.Time) firestore.Query {
	query := s.files.OrderBy("updatedAt", firestore.Asc)
	if cursor.IsZero() {
		return query
	}
	return query.Where("updatedAt", ">", cursor)
}

func toDoc(snapshot *firestore.DocumentSnapshot) (Doc, error) {
	var doc Doc
	if err := snapshot.DataTo(&doc); err != nil {
		return Doc{}, fmt.Errorf("decoding remote document %q: %w", snapshot.Ref.ID, err)
	}
	return doc, nil
}

// Get fetches the document for one path. Returns false when it does not exist.
func (s *firestoreStore) Get(ctx context.Context, notePath string) (Doc, bool, error) {
	snapshot, err := s.files.Doc(DocID(notePath)).Get(ctx)
	if status.Code(err) == codes.NotFound {
		return Doc{}, false, nil
	}
	if err != nil {
		return Doc{}, false, fmt.Errorf("fetching %q: %w", notePath, err)
	}
	doc, err := toDoc(snapshot)
	return doc, err == nil, err
}

// Close shuts the connection to Firestore. Returns any error from closing it.
func (s *firestoreStore) Close() error {
	return s.client.Close()
}
