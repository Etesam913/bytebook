package sidecar

import (
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"slices"
	"sync"

	"github.com/etesam913/bytebook/internal/util"
)

// Serialize sidecar read-modify-write operations for tag edits.
var tagsIO sync.Mutex

// sanitizeTags trims, de-duplicates, and removes empty tags.
func sanitizeTags(tags []string) []string {
	return util.UniqueTrimmed(tags)
}

// ReadTags returns the tags stored in the file's sidecar, or an empty slice if absent.
func ReadTags(projectPath, folder, fileName string) ([]string, error) {
	data, err := read(PathForFile(projectPath, folder, fileName))
	if err != nil {
		return []string{}, err
	}
	return sanitizeTags(data.Tags), nil
}

// WriteTags updates tags while preserving other sidecar metadata.
func WriteTags(projectPath, folder, fileName string, tags []string) error {
	tagsIO.Lock()
	defer tagsIO.Unlock()
	sidecarPath := PathForFile(projectPath, folder, fileName)
	data, err := readTagMetadata(sidecarPath)
	if err != nil {
		return err
	}
	return writeTags(sidecarPath, data, sanitizeTags(tags))
}

func readTagMetadata(sidecarPath string) (map[string]json.RawMessage, error) {
	var data map[string]json.RawMessage
	if err := util.ReadJsonFromPath(sidecarPath, &data); err != nil && !errors.Is(err, os.ErrNotExist) {
		return nil, err
	}
	if data == nil {
		data = map[string]json.RawMessage{}
	}
	return data, nil
}

func writeTags(sidecarPath string, data map[string]json.RawMessage, tags []string) error {
	encoded, err := json.Marshal(tags)
	if err != nil {
		return err
	}
	data["tags"] = encoded

	if err := os.MkdirAll(filepath.Dir(sidecarPath), 0755); err != nil {
		return err
	}
	return util.WriteJsonToPath(sidecarPath, data)
}

// GetTags reads sidecar tags for the file at folder/fileName.
func GetTags(projectPath, folderAndFileName string) ([]string, error) {
	folder, fileName := util.SplitFolderAndFile(folderAndFileName)
	return ReadTags(projectPath, folder, fileName)
}

// UpdateTags edits the tags in a file's sidecar while preserving its other metadata.
func UpdateTags(filePath string, update func([]string) []string) ([]string, error) {
	tagsIO.Lock()
	defer tagsIO.Unlock()
	sidecarPath := PathFor(filePath)
	data, err := readTagMetadata(sidecarPath)
	if err != nil {
		return nil, err
	}

	var existing []string
	if encoded, ok := data["tags"]; ok {
		if err := json.Unmarshal(encoded, &existing); err != nil {
			return nil, err
		}
	}
	tags := sanitizeTags(update(sanitizeTags(existing)))
	if slices.Equal(existing, tags) {
		return tags, nil
	}
	if err := writeTags(sidecarPath, data, tags); err != nil {
		return nil, err
	}
	return tags, nil
}
