package services

import (
	"testing"
	"time"

	"github.com/etesam913/bytebook/internal/cloudsync"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestSyncService(t *testing.T) {
	t.Run("Reports sync as off before anyone signs in", func(t *testing.T) {
		service := SyncService{Engine: cloudsync.NewEngine(t.TempDir())}

		status := service.GetSyncStatus()

		require.True(t, status.Success)
		assert.Equal(t, cloudsync.StateOff, status.Data.State)
	})

	t.Run("Refuses an account id that is not a plain name without leaking the error", func(t *testing.T) {
		service := SyncService{Engine: cloudsync.NewEngine(t.TempDir())}

		response := service.SetAuthSession(SetAuthSessionRequest{
			UID:         "../escape",
			IDToken:     "token",
			ExpiresAtMs: time.Now().Add(time.Hour).UnixMilli(),
		})

		assert.False(t, response.Success)
		assert.Equal(t, "Could not start syncing your notes", response.Message)
		assert.Equal(t, cloudsync.StateError, service.GetSyncStatus().Data.State)
	})

	t.Run("Signing out and shutting down succeed when nothing is syncing", func(t *testing.T) {
		service := SyncService{Engine: cloudsync.NewEngine(t.TempDir())}

		response := service.ClearAuthSession()
		err := service.ServiceShutdown()

		assert.True(t, response.Success)
		assert.NoError(t, err)
	})
}
