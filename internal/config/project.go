package config

import (
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"math"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"sync"

	"github.com/etesam913/bytebook/internal/util"
	"github.com/wailsapp/wails/v3/pkg/application"
)

const PROJECT_NAME = "Bytebook"
const DefaultAccentColor = "rgb(96, 165, 250)"
const DefaultEditorFontSize = 14
const MinEditorFontSize = 8
const MaxEditorFontSize = 24
const DefaultEditorLineHeight = 2.0
const MinEditorLineHeight = 1.2
const MaxEditorLineHeight = 3.0
const DefaultCodeBlockFontSize = 13
const MinCodeBlockFontSize = 8
const MaxCodeBlockFontSize = 24
const DefaultCodeBlockLanguage = "python"

var validCodeBlockLanguages = []string{"python", "go", "javascript", "java", "text"}

// Serialize settings recovery with settings writes.
var settingsMu sync.Mutex

// NotesDir returns the project's notes directory.
func NotesDir(projectPath string) string {
	return filepath.Join(projectPath, "notes")
}

// NotesPath resolves a notes-relative path within the project's notes directory.
func NotesPath(projectPath, relativePath string) (string, error) {
	return util.SafeJoin(NotesDir(projectPath), relativePath)
}

type BackendResponseWithData[T any] struct {
	Success bool   `json:"success"`
	Message string `json:"message"`
	Data    T      `json:"data"`
}

type BackendResponseWithoutData struct {
	Success bool   `json:"success"`
	Message string `json:"message"`
}

// getProjectPath returns the macOS project path without creating any directories.
func getProjectPath() (string, error) {
	homeDir, err := os.UserHomeDir()
	if err != nil {
		return "", fmt.Errorf("could not get user's home directory: %w", err)
	}

	return filepath.Join(homeDir, "Library", "Application Support", PROJECT_NAME), nil
}

// InitProject creates the project directories and initializes settings.
func InitProject() (string, error) {
	projectPath, err := getProjectPath()
	if err != nil {
		return "", err
	}

	for _, directory := range []string{"settings", "notes", "search"} {
		if err := os.MkdirAll(filepath.Join(projectPath, directory), os.ModePerm); err != nil {
			return "", fmt.Errorf("failed to create project %s directory: %w", directory, err)
		}
	}

	if _, err := GetProjectSettings(projectPath); err != nil {
		return "", fmt.Errorf("failed to initialize project settings: %w", err)
	}

	return projectPath, nil
}

type SidebarVisibilitySettings struct {
	HidePinned        bool `json:"hidePinned"`
	HideRecent        bool `json:"hideRecent"`
	HideTags          bool `json:"hideTags"`
	HideSavedSearches bool `json:"hideSavedSearches"`
}

type AppearanceProjectSettingsJson struct {
	SidebarWidth                 float64                   `json:"sidebarWidth"`
	SidebarOrder                 []string                  `json:"sidebarOrder"`
	Theme                        string                    `json:"theme"`
	AccentColor                  string                    `json:"accentColor"`
	NoteWidth                    string                    `json:"noteWidth"`
	UiFontFamily                 string                    `json:"uiFontFamily"`
	EditorFontFamily             string                    `json:"editorFontFamily"`
	EditorFontSize               int                       `json:"editorFontSize"`
	EditorLineHeight             float64                   `json:"editorLineHeight"`
	ShowEmptyLinePlaceholder     bool                      `json:"showEmptyLinePlaceholder"`
	ShowTableOfContentsByDefault bool                      `json:"showTableOfContentsByDefault"`
	ShowFloatingToolbar          bool                      `json:"showFloatingToolbar"`
	EditorSpellCheck             bool                      `json:"editorSpellCheck"`
	EditorAutoCorrect            bool                      `json:"editorAutoCorrect"`
	ShowLastUpdated              bool                      `json:"showLastUpdated"`
	SidebarVisibility            SidebarVisibilitySettings `json:"sidebarVisibility"`
}

type CodeProjectSettingsJson struct {
	CodeBlockVimMode         bool   `json:"codeBlockVimMode"`
	CodeBlockFontFamily      string `json:"codeBlockFontFamily"`
	CodeBlockFontSize        int    `json:"codeBlockFontSize"`
	CodeBlockLineWrapping    bool   `json:"codeBlockLineWrapping"`
	CodeBlockShowLineNumbers bool   `json:"codeBlockShowLineNumbers"`
	CodeBlockDefaultLanguage string `json:"codeBlockDefaultLanguage"`
}

type ProjectSettingsJson struct {
	PinnedNotes []string                      `json:"pinnedNotes"`
	Appearance  AppearanceProjectSettingsJson `json:"appearance"`
	Code        CodeProjectSettingsJson       `json:"code"`
}

// SettingsFile returns the path to the project's settings file.
func SettingsFile(projectPath string) string {
	return filepath.Join(projectPath, "settings", "settings.json")
}

// LoadProjectSettings reads and normalizes existing settings without creating or writing files.
func LoadProjectSettings(projectPath string) (ProjectSettingsJson, error) {
	settings, _, err := loadProjectSettings(projectPath)
	return settings, err
}

func loadProjectSettings(projectPath string) (ProjectSettingsJson, []byte, error) {
	data, err := os.ReadFile(SettingsFile(projectPath))
	if err != nil {
		return ProjectSettingsJson{}, nil, fmt.Errorf("failed to read project settings: %w", err)
	}

	var settings ProjectSettingsJson
	if err := json.Unmarshal(data, &settings); err != nil {
		return ProjectSettingsJson{}, data, fmt.Errorf("failed to decode project settings: %w", err)
	}
	return NormalizeProjectSettings(projectPath, settings), nil, nil
}

// SaveProjectSettings normalizes and writes settings, returning the persisted values.
func SaveProjectSettings(projectPath string, settings ProjectSettingsJson) (ProjectSettingsJson, error) {
	settingsMu.Lock()
	defer settingsMu.Unlock()
	return saveProjectSettings(projectPath, settings)
}

func saveProjectSettings(projectPath string, settings ProjectSettingsJson) (ProjectSettingsJson, error) {
	settings = NormalizeProjectSettings(projectPath, settings)

	if err := os.MkdirAll(filepath.Dir(SettingsFile(projectPath)), 0o755); err != nil {
		return settings, fmt.Errorf("failed to create settings directory: %w", err)
	}

	if err := util.WriteJsonToPath(SettingsFile(projectPath), settings); err != nil {
		return settings, fmt.Errorf("failed to save project settings: %w", err)
	}

	return settings, nil
}

// GetProjectSettings loads existing settings or creates defaults, backing up malformed settings first.
func GetProjectSettings(projectPath string) (ProjectSettingsJson, error) {
	settingsMu.Lock()
	defer settingsMu.Unlock()

	settings, malformed, err := loadProjectSettings(projectPath)
	if err == nil {
		return settings, nil
	}
	if !errors.Is(err, os.ErrNotExist) {
		var syntaxError *json.SyntaxError
		var typeError *json.UnmarshalTypeError
		if !errors.As(err, &syntaxError) && !errors.As(err, &typeError) {
			return settings, err
		}

		backupPath, backupErr := backupMalformedSettings(SettingsFile(projectPath), malformed)
		if backupErr != nil {
			return settings, fmt.Errorf("failed to back up malformed project settings: %w", backupErr)
		}
		log.Printf("Backed up malformed project settings to %q: %v", backupPath, err)
	}

	// Default settings
	defaultSettings := ProjectSettingsJson{
		PinnedNotes: []string{},
		Appearance: AppearanceProjectSettingsJson{
			Theme:                        "light",
			AccentColor:                  DefaultAccentColor,
			UiFontFamily:                 "ui-sans-serif",
			EditorFontFamily:             "",
			EditorFontSize:               DefaultEditorFontSize,
			EditorLineHeight:             DefaultEditorLineHeight,
			ShowEmptyLinePlaceholder:     true,
			ShowTableOfContentsByDefault: false,
			ShowFloatingToolbar:          true,
			EditorSpellCheck:             true,
			EditorAutoCorrect:            true,
			ShowLastUpdated:              true,
			SidebarVisibility:            SidebarVisibilitySettings{},
		},
		Code: CodeProjectSettingsJson{
			CodeBlockVimMode:         false,
			CodeBlockFontFamily:      "",
			CodeBlockFontSize:        DefaultCodeBlockFontSize,
			CodeBlockLineWrapping:    false,
			CodeBlockShowLineNumbers: false,
			CodeBlockDefaultLanguage: DefaultCodeBlockLanguage,
		},
	}

	return saveProjectSettings(projectPath, defaultSettings)
}

func backupMalformedSettings(settingsPath string, data []byte) (string, error) {
	backup, err := os.CreateTemp(filepath.Dir(settingsPath), filepath.Base(settingsPath)+".corrupt-*")
	if err != nil {
		return "", err
	}

	_, err = backup.Write(data)
	if err == nil {
		err = backup.Sync()
	}
	if err = errors.Join(err, backup.Close()); err != nil {
		os.Remove(backup.Name())
		return "", err
	}
	return backup.Name(), nil
}

type numericSettingBounds[T ~int | ~float64] struct {
	minimum  T
	maximum  T
	fallback T
}

// Non-positive values represent missing settings and use the default in Go and TypeScript.
func clampOrDefault[T ~int | ~float64](value T, bounds numericSettingBounds[T]) T {
	if value <= 0 || math.IsNaN(float64(value)) || math.IsInf(float64(value), 0) {
		return bounds.fallback
	}
	return min(bounds.maximum, max(bounds.minimum, value))
}

// NormalizeProjectSettings applies numeric bounds, language defaults, valid pins, and the system accent color.
func NormalizeProjectSettings(projectPath string, projectSettings ProjectSettingsJson) ProjectSettingsJson {
	projectSettings.Appearance.EditorFontSize = clampOrDefault(projectSettings.Appearance.EditorFontSize, numericSettingBounds[int]{
		minimum:  MinEditorFontSize,
		maximum:  MaxEditorFontSize,
		fallback: DefaultEditorFontSize,
	})
	projectSettings.Appearance.EditorLineHeight = clampOrDefault(projectSettings.Appearance.EditorLineHeight, numericSettingBounds[float64]{
		minimum:  MinEditorLineHeight,
		maximum:  MaxEditorLineHeight,
		fallback: DefaultEditorLineHeight,
	})
	projectSettings.Code.CodeBlockFontSize = clampOrDefault(projectSettings.Code.CodeBlockFontSize, numericSettingBounds[int]{
		minimum:  MinCodeBlockFontSize,
		maximum:  MaxCodeBlockFontSize,
		fallback: DefaultCodeBlockFontSize,
	})

	if !slices.Contains(validCodeBlockLanguages, projectSettings.Code.CodeBlockDefaultLanguage) {
		projectSettings.Code.CodeBlockDefaultLanguage = DefaultCodeBlockLanguage
	}

	projectSettings.PinnedNotes = validPinned(projectPath, projectSettings.PinnedNotes)

	app := application.Get()
	if app != nil {
		if accentColor := strings.TrimSpace(app.Env.GetAccentColor()); accentColor != "" {
			projectSettings.Appearance.AccentColor = accentColor
		}
	}

	if strings.TrimSpace(projectSettings.Appearance.AccentColor) == "" {
		projectSettings.Appearance.AccentColor = DefaultAccentColor
	}

	return projectSettings
}

// validPinned returns the pinned paths that still exist in the project's notes directory.
func validPinned(projectPath string, pinned []string) []string {
	validPinnedNotes := []string{}

	for _, pinnedNote := range pinned {
		pathToPinnedNote := filepath.Join(projectPath, "notes", pinnedNote)
		pathExists, _ := util.FileOrFolderExists(pathToPinnedNote)
		if pathExists {
			validPinnedNotes = append(validPinnedNotes, pinnedNote)
		}
	}

	return validPinnedNotes
}

// updatePinnedNotesOnDisk reads settings.json, applies transform to PinnedNotes,
// and writes back only if the resulting slice differs from the original. It is
// a no-op (and returns nil) when settings.json does not exist.
func updatePinnedNotesOnDisk(projectPath string, transform func([]string) []string) error {
	settingsMu.Lock()
	defer settingsMu.Unlock()

	settingsPath := SettingsFile(projectPath)

	// Read raw pins: a renamed source no longer exists, but still needs rewriting.
	var cfg ProjectSettingsJson
	if err := util.ReadJsonFromPath(settingsPath, &cfg); err != nil {
		if errors.Is(err, os.ErrNotExist) {
			return nil
		}
		return err
	}

	updated := transform(cfg.PinnedNotes)
	if slices.Equal(cfg.PinnedNotes, updated) {
		return nil
	}

	cfg.PinnedNotes = updated
	return util.WriteJsonToPath(settingsPath, cfg)
}

type PinnedPathRename struct {
	ProjectPath string
	OldPath     string
	NewPath     string
}

// RenamePinnedPath rewrites pinned entries where path == oldPath OR
// path starts with oldPath + "/" to use newPath instead.
func RenamePinnedPath(rename PinnedPathRename) error {
	oldPath, newPath := rename.OldPath, rename.NewPath
	if oldPath == "" || newPath == "" || oldPath == newPath {
		return nil
	}

	prefix := oldPath + "/"

	return updatePinnedNotesOnDisk(rename.ProjectPath, func(pinned []string) []string {
		next := make([]string, len(pinned))
		for i, p := range pinned {
			switch {
			case p == oldPath:
				next[i] = newPath
			case strings.HasPrefix(p, prefix):
				next[i] = newPath + "/" + p[len(prefix):]
			default:
				next[i] = p
			}
		}

		return next
	})
}

// DeletePinnedPath removes the pinned path and any pinned descendants.
func DeletePinnedPath(projectPath, path string) error {
	if path == "" {
		return nil
	}

	prefix := path + "/"

	return updatePinnedNotesOnDisk(projectPath, func(pinned []string) []string {
		next := make([]string, 0, len(pinned))
		for _, p := range pinned {
			if p == path || strings.HasPrefix(p, prefix) {
				continue
			}
			next = append(next, p)
		}

		return next
	})
}
