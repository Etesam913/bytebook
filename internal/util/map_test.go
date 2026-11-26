package util

import (
	"maps"
	"slices"
	"testing"

	"github.com/stretchr/testify/assert"
)

// --- Tests for Set ---

func TestSet_Add(t *testing.T) {
	t.Run("int set - add new and existing", func(t *testing.T) {
		s := make(Set[int])
		assert.False(t, s.Has(1), "Set should not have 1 initially")
		assert.Len(t, slices.Sorted(maps.Keys(s)), 0, "Set should be empty initially")

		s.Add(1)
		assert.True(t, s.Has(1), "Set should have 1 after adding")
		assert.Len(t, slices.Sorted(maps.Keys(s)), 1, "Set should have 1 element")
		assert.ElementsMatch(t, []int{1}, slices.Sorted(maps.Keys(s)))

		s.Add(2)
		assert.True(t, s.Has(2), "Set should have 2 after adding")
		assert.Len(t, slices.Sorted(maps.Keys(s)), 2, "Set should have 2 elements")
		assert.ElementsMatch(t, []int{1, 2}, slices.Sorted(maps.Keys(s)))

		s.Add(1) // Add existing element
		assert.True(t, s.Has(1), "Set should still have 1")
		assert.Len(t, slices.Sorted(maps.Keys(s)), 2, "Set size should not change when adding existing element")
		assert.ElementsMatch(t, []int{1, 2}, slices.Sorted(maps.Keys(s)))
	})

	t.Run("string set - add new and existing", func(t *testing.T) {
		s := make(Set[string])
		s.Add("hello")
		assert.True(t, s.Has("hello"))
		s.Add("world")
		assert.True(t, s.Has("world"))
		assert.Len(t, slices.Sorted(maps.Keys(s)), 2)
		assert.ElementsMatch(t, []string{"hello", "world"}, slices.Sorted(maps.Keys(s)))

		s.Add("hello")
		assert.Len(t, slices.Sorted(maps.Keys(s)), 2)
		assert.ElementsMatch(t, []string{"hello", "world"}, slices.Sorted(maps.Keys(s)))
	})
}

func TestSet_Has(t *testing.T) {
	t.Run("int set", func(t *testing.T) {
		s := make(Set[int])
		assert.False(t, s.Has(1), "Empty set should not have 1")

		s.Add(1)
		assert.True(t, s.Has(1), "Set should have 1")
		assert.False(t, s.Has(2), "Set should not have 2 yet")

		s.Add(2)
		assert.True(t, s.Has(2), "Set should have 2")
		assert.False(t, s.Has(0), "Set should not have 0")
	})

	t.Run("string set", func(t *testing.T) {
		s := make(Set[string])
		s.Add("alpha")
		assert.True(t, s.Has("alpha"))
		assert.False(t, s.Has("beta"))
		assert.False(t, s.Has(""), "Set should not have empty string unless added")

		s.Add("")
		assert.True(t, s.Has(""), "Set should have empty string after adding it")
	})
}

func TestUniqueTrimmed(t *testing.T) {
	t.Run("preserves first occurrence order after trimming", func(t *testing.T) {
		input := []string{" zeta ", "alpha", "zeta", "", "\t ", " alpha ", "beta"}
		original := append([]string{}, input...)

		result := UniqueTrimmed(input)

		assert.Equal(t, []string{"zeta", "alpha", "beta"}, result)
		assert.Equal(t, original, input)
	})

	t.Run("returns an empty slice for nil input", func(t *testing.T) {
		assert.Equal(t, []string{}, UniqueTrimmed(nil))
	})
}
