// Package cloudsync keeps the local notes folder and the user's Firestore
// documents in step while they are signed in.
//
// decide.go holds the one rule that picks what to do with a note when the
// local file, the last synced state and the remote document disagree.
package cloudsync

// Action is the single step that brings one note back in sync.
type Action int

const (
	ActionNone Action = iota
	ActionUpload
	ActionDownload
	ActionTombstoneRemote
	ActionTrashLocal
	ActionRecordOnly
	ActionConflictCopy
)

// Zero values mean "absent": no local file, never synced, no remote document.
type Local struct {
	Exists bool
	Hash   string
}

// Rev is the remote document's revision: a counter that starts at 1 and goes up
// by one on every write to that document, from any device. Synced.Rev is the
// revision this device last saw, so a different Remote.Rev means someone else
// wrote since. A Rev of 0 means there is no remote document.
type Synced struct {
	Exists bool
	Hash   string
	Rev    int64
}

type Remote struct {
	Rev     int64
	Hash    string
	Deleted bool
}

// Decide compares each side against the last synced state, never against a clock.
// The local file changed if its hash differs; the remote changed if its rev differs.
// Returns the action that reconciles the three.
func Decide(l Local, s Synced, r Remote) Action {
	localChanged := l.Exists != s.Exists || l.Hash != s.Hash
	remoteChanged := r.Rev != s.Rev
	remoteLive := r.Rev > 0 && !r.Deleted

	switch {
	// Nothing changed on either side.
	case !localChanged && !remoteChanged:
		return ActionNone

	// Only the local side changed: push the edit, or the delete.
	case localChanged && !remoteChanged:
		if l.Exists {
			return ActionUpload
		}
		return ActionTombstoneRemote

	// Only the remote side changed: pull the edit, or apply the delete.
	case !localChanged && remoteChanged:
		if remoteLive {
			return ActionDownload
		}
		if l.Exists {
			return ActionTrashLocal
		}
		return ActionRecordOnly
	}

	// Both sides changed since the last sync.
	switch {
	// Both ended up with the same content, so there is nothing to transfer.
	case l.Exists && remoteLive && l.Hash == r.Hash:
		return ActionRecordOnly

	// Both edited differently: keep both rather than pick a winner.
	case l.Exists && remoteLive:
		return ActionConflictCopy

	// Edited locally, deleted remotely: the edit wins.
	case l.Exists:
		return ActionUpload

	// Deleted locally, edited remotely: the edit wins.
	case remoteLive:
		return ActionDownload
	}

	// Deleted on both sides.
	return ActionRecordOnly
}
