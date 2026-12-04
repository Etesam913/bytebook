package search

import (
	"fmt"
	"os"
	"path/filepath"
	"time"

	"github.com/blevesearch/bleve/v2"
	"github.com/blevesearch/bleve/v2/mapping"
	"github.com/etesam913/bytebook/internal/notes/sidecar"
)

const ATTACHMENT_TYPE = "attachment"

type attachmentBleveDocument struct {
	Type        string   `json:"type"`
	Folder      string   `json:"folder"`
	FileName    string   `json:"file_name"`
	Tags        []string `json:"tags"`
	CreatedDate string   `json:"created_date"`
	Size        int64    `json:"size"`
}

// createAttachmentBleveDocument constructs an attachmentBleveDocument from file information.
// It extracts the filename and attachment tags for search indexing.
func createAttachmentBleveDocument(projectPath, folder, fileName string) (attachmentBleveDocument, error) {
	tags, err := sidecar.ReadTags(projectPath, folder, fileName)
	if err != nil {
		tags = []string{}
	}

	attachmentPath := filepath.Join(projectPath, "notes", folder, fileName)
	fileInfo, err := os.Stat(attachmentPath)
	if err != nil {
		return attachmentBleveDocument{}, fmt.Errorf("stat attachment %s: %w", attachmentPath, err)
	}

	return attachmentBleveDocument{
		Type:        ATTACHMENT_TYPE,
		Folder:      folder,
		FileName:    fileName,
		Tags:        tags,
		CreatedDate: fileInfo.ModTime().UTC().Format(time.RFC3339),
		Size:        fileInfo.Size(),
	}, nil
}

// createAttachmentDocumentMapping creates the Bleve document mapping for attachments.
// Returns a mapping covering every field in attachmentBleveDocument.
func createAttachmentDocumentMapping() *mapping.DocumentMapping {
	documentMapping := bleve.NewDocumentMapping()
	addNameFields(documentMapping)
	documentMapping.AddFieldMappingsAt(FieldTags, bleve.NewKeywordFieldMapping())
	documentMapping.AddFieldMappingsAt(FieldCreatedDate, bleve.NewDateTimeFieldMapping())
	documentMapping.AddFieldMappingsAt(FieldSize, bleve.NewNumericFieldMapping())
	return documentMapping
}
