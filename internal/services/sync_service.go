// sync_service.go exposes the sync engine to the frontend, which hands over
// the signed-in user's ID token.

package services

import (
	"log"
	"time"

	"github.com/etesam913/bytebook/internal/cloudsync"
	"github.com/etesam913/bytebook/internal/config"
)

type SyncService struct {
	Engine *cloudsync.Engine
}

type SetAuthSessionRequest struct {
	UID         string `json:"uid"`
	IDToken     string `json:"idToken"`
	ExpiresAtMs int64  `json:"expiresAtMs"`
}

// SetAuthSession starts syncing for the signed-in user, or replaces the ID
// token when that user is already syncing. Returns whether sync could start.
func (s *SyncService) SetAuthSession(request SetAuthSessionRequest) config.BackendResponseWithoutData {
	if err := s.Engine.SetSession(cloudsync.SessionCredentials{
		UID:     request.UID,
		IDToken: request.IDToken,
		Expiry:  time.UnixMilli(request.ExpiresAtMs),
	}); err != nil {
		log.Printf("Failed to start sync: %v", err)
		return config.BackendResponseWithoutData{Success: false, Message: "Could not start syncing your notes"}
	}
	return config.BackendResponseWithoutData{Success: true}
}

// ClearAuthSession stops syncing after sign-out. Local notes are left untouched.
// Returns once pending uploads have finished or timed out.
func (s *SyncService) ClearAuthSession() config.BackendResponseWithoutData {
	s.Engine.Stop()

	return config.BackendResponseWithoutData{Success: true}
}

// GetSyncStatus returns the engine's latest sync status.
func (s *SyncService) GetSyncStatus() config.BackendResponseWithData[cloudsync.Status] {
	return config.BackendResponseWithData[cloudsync.Status]{Success: true, Data: s.Engine.Status()}
}

// ServiceShutdown lets pending uploads finish before the app exits.
// Returns nil; a failed flush is retried by the next launch's reconcile.
func (s *SyncService) ServiceShutdown() error {
	s.Engine.Stop()
	return nil
}
