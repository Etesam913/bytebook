package util

import (
	"path/filepath"
)

// IsMarkdownPath reports whether the final extension is exactly lowercase .md.
func IsMarkdownPath(path string) bool {
	return filepath.Ext(path) == ".md"
}

// SplitFolderAndFile normalizes a folderAndFileName into folder and filename parts.
func SplitFolderAndFile(folderAndFileName string) (string, string) {
	folder := filepath.Dir(folderAndFileName)
	if folder == "." {
		folder = ""
	}
	fileName := filepath.Base(folderAndFileName)
	return folder, fileName
}
