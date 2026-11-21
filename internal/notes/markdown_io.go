package notes

import (
	"crypto/sha256"
	"encoding/hex"
	"os"
	"sync"
)

// A watcher or a second window can read a note between truncate and write.
// Keep the existing inode, permissions and links while serving complete snapshots.
var markdownIO sync.RWMutex

func ReadMarkdown(path string) ([]byte, error) {
	markdownIO.RLock()
	defer markdownIO.RUnlock()
	return os.ReadFile(path)
}

func WriteMarkdown(path string, content []byte) error {
	markdownIO.Lock()
	defer markdownIO.Unlock()
	return os.WriteFile(path, content, 0644)
}

const largeNoteThresholdBytes = 512 * 1024

// LargeMarkdownHash identifies snapshots too large to broadcast inline to every window.
func LargeMarkdownHash(content []byte) string {
	if len(content) < largeNoteThresholdBytes {
		return ""
	}
	sum := sha256.Sum256(content)
	return hex.EncodeToString(sum[:])
}
