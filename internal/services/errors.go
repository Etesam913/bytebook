package services

import (
	"errors"
	"log"

	"github.com/etesam913/bytebook/internal/apperr"
)

// userFacingError preserves explicitly user-facing messages and logs unexpected errors.
// Returns the message to show the user.
func userFacingError(err error, fallback string) string {
	var ue *apperr.UserError
	if errors.As(err, &ue) {
		return ue.Msg
	}
	log.Printf("%s: %v", fallback, err)
	return fallback
}
