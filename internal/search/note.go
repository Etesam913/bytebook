package search

import (
	"path/filepath"

	"github.com/blevesearch/bleve/v2"
	"github.com/blevesearch/bleve/v2/mapping"
	"github.com/etesam913/bytebook/internal/notes"
)

const NOTE_TYPE = "note"

type NoteBleveDocument struct {
	Type              string   `json:"type"`
	Folder            string   `json:"folder"`
	FileName          string   `json:"file_name"`
	FileExtension     string   `json:"file_extension"`
	TextContent       string   `json:"text_content"`
	TextContentNgram  string   `json:"text_content_ngram"`
	CodeContent       []string `json:"code_content"`
	HasCode           bool     `json:"has_code"`
	HasGoCode         bool     `json:"has_go_code"`
	HasJavaCode       bool     `json:"has_java_code"`
	HasPythonCode     bool     `json:"has_python_code"`
	HasJavascriptCode bool     `json:"has_javascript_code"`
	Tags              []string `json:"tags"`
	Links             []string `json:"links"`
	LastUpdated       string   `json:"last_updated"`
	CreatedDate       string   `json:"created_date"`
	Size              int64    `json:"size"`
}

// createNoteBleveDocument constructs a NoteBleveDocument from markdown content.
// It extracts all relevant information using the markdown processing functions and populates
// the document structure for search indexing.
func createNoteBleveDocument(markdown, folder, fileName string) NoteBleveDocument {
	metadata := notes.ParseMarkdownMetadata(markdown)
	links := notes.GetInternalLinksFromBody(markdown, filepath.ToSlash(folder))
	textContent := notes.GetTextContent(markdown)
	code := metadata.Code
	return NoteBleveDocument{
		Type:              NOTE_TYPE,
		Folder:            folder,
		FileName:          fileName,
		FileExtension:     ".md",
		TextContent:       textContent,
		TextContentNgram:  textContent,
		CodeContent:       code.All,
		HasCode:           code.HasLanguage,
		HasGoCode:         code.HasGo,
		HasJavaCode:       code.HasJava,
		HasPythonCode:     code.HasPython,
		HasJavascriptCode: code.HasJavaScript,
		Tags:              metadata.Tags,
		Links:             links,
		LastUpdated:       metadata.LastUpdated,
		CreatedDate:       metadata.CreatedDate,
		Size:              int64(len([]byte(markdown))),
	}
}

// createNoteDocumentMapping creates the Bleve document mapping for notes.
// Returns a mapping covering every field in NoteBleveDocument.
func createNoteDocumentMapping() *mapping.DocumentMapping {
	documentMapping := bleve.NewDocumentMapping()
	addNameFields(documentMapping)
	documentMapping.AddFieldMappingsAt(FieldFileExtension, bleve.NewKeywordFieldMapping())
	documentMapping.AddFieldMappingsAt(FieldTextContent, textField("simple"))
	documentMapping.AddFieldMappingsAt(FieldTextContentNgram, textField(nGramAnalyzer))
	documentMapping.AddFieldMappingsAt(FieldCodeContent, bleve.NewKeywordFieldMapping())

	for _, field := range []string{FieldHasCode, FieldHasGoCode, FieldHasJavaCode, FieldHasPythonCode, FieldHasJavascriptCode} {
		documentMapping.AddFieldMappingsAt(field, bleve.NewBooleanFieldMapping())
	}

	documentMapping.AddFieldMappingsAt(FieldTags, bleve.NewKeywordFieldMapping())
	documentMapping.AddFieldMappingsAt(FieldLinks, bleve.NewKeywordFieldMapping())
	documentMapping.AddFieldMappingsAt(FieldLastUpdated, bleve.NewDateTimeFieldMapping())
	documentMapping.AddFieldMappingsAt(FieldCreatedDate, bleve.NewDateTimeFieldMapping())
	documentMapping.AddFieldMappingsAt(FieldSize, bleve.NewNumericFieldMapping())

	return documentMapping
}
