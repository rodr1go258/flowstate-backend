package service

import (
	"reflect"
	"testing"
)

func TestExtractWikiLinksDeduplicatesAndTrims(t *testing.T) {
	content := "Ver [[Cálculo]] y [[ Cálculo ]] y también [[Regla de la cadena]]"
	got := ExtractWikiLinks(content)
	want := []string{"Cálculo", "Regla de la cadena"}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("expected %v, got %v", want, got)
	}
}

func TestExtractWikiLinksIgnoresEmptyAndMalformedBrackets(t *testing.T) {
	content := "[[  ]] [ [no link] ] [[ok]] [[unclosed"
	got := ExtractWikiLinks(content)
	want := []string{"ok"}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("expected %v, got %v", want, got)
	}
}

func TestExtractWikiLinksReturnsEmptySliceForPlainText(t *testing.T) {
	got := ExtractWikiLinks("sin enlaces aquí")
	if len(got) != 0 {
		t.Fatalf("expected no links, got %v", got)
	}
}
