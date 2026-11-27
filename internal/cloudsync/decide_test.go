package cloudsync

import (
	"testing"

	"github.com/stretchr/testify/assert"
)

func TestDecide(t *testing.T) {
	synced := Synced{Exists: true, Hash: "a", Rev: 2}
	unchangedLocal := Local{Exists: true, Hash: "a"}
	unchangedRemote := Remote{Rev: 2, Hash: "a"}

	tests := []struct {
		name     string
		local    Local
		synced   Synced
		remote   Remote
		expected Action
	}{
		{
			name:     "nothing changed",
			local:    unchangedLocal,
			synced:   synced,
			remote:   unchangedRemote,
			expected: ActionNone,
		},

		{
			name:     "never synced and absent everywhere",
			expected: ActionNone,
		},

		{
			name:     "created locally",
			local:    Local{Exists: true, Hash: "a"},
			expected: ActionUpload,
		},

		{
			name:     "edited locally",
			local:    Local{Exists: true, Hash: "b"},
			synced:   synced,
			remote:   unchangedRemote,
			expected: ActionUpload,
		},

		{
			name:     "deleted locally",
			synced:   synced,
			remote:   unchangedRemote,
			expected: ActionTombstoneRemote,
		},

		{
			name:     "created remotely",
			remote:   Remote{Rev: 1, Hash: "a"},
			expected: ActionDownload,
		},

		{
			name:     "edited remotely",
			local:    unchangedLocal,
			synced:   synced,
			remote:   Remote{Rev: 3, Hash: "b"},
			expected: ActionDownload,
		},

		{
			name:     "deleted remotely",
			local:    unchangedLocal,
			synced:   synced,
			remote:   Remote{Rev: 3, Deleted: true},
			expected: ActionTrashLocal,
		},

		{
			name:     "a remote tombstone for a note this device never had",
			remote:   Remote{Rev: 2, Deleted: true},
			expected: ActionRecordOnly,
		},

		{
			name:     "created on both sides with the same content",
			local:    Local{Exists: true, Hash: "a"},
			remote:   Remote{Rev: 1, Hash: "a"},
			expected: ActionRecordOnly,
		},

		{
			name:     "created on both sides with different content",
			local:    Local{Exists: true, Hash: "a"},
			remote:   Remote{Rev: 1, Hash: "b"},
			expected: ActionConflictCopy,
		},

		{
			name:     "edited differently on both sides",
			local:    Local{Exists: true, Hash: "b"},
			synced:   synced,
			remote:   Remote{Rev: 3, Hash: "c"},
			expected: ActionConflictCopy,
		},

		{
			name:     "edited locally and deleted remotely",
			local:    Local{Exists: true, Hash: "b"},
			synced:   synced,
			remote:   Remote{Rev: 3, Deleted: true},
			expected: ActionUpload,
		},

		{
			name:     "deleted locally and edited remotely",
			synced:   synced,
			remote:   Remote{Rev: 3, Hash: "b"},
			expected: ActionDownload,
		},

		{
			name:     "deleted on both sides",
			synced:   synced,
			remote:   Remote{Rev: 3, Deleted: true},
			expected: ActionRecordOnly,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			result := Decide(tt.local, tt.synced, tt.remote)

			assert.Equal(t, tt.expected, result)
		})
	}
}
