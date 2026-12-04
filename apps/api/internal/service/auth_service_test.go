package service

import (
	"testing"

	"flowstate/api/internal/model"
)

func TestGenerateCodeReturnsSixDigits(t *testing.T) {
	for i := 0; i < 100; i++ {
		code, err := generateCode()
		if err != nil {
			t.Fatalf("unexpected error: %v", err)
		}
		if len(code) != 6 {
			t.Fatalf("expected 6 digits, got %q", code)
		}
		for _, c := range code {
			if c < '0' || c > '9' {
				t.Fatalf("expected digits only, got %q", code)
			}
		}
	}
}

func TestVerifyEmailRejectsMalformedCodeBeforeRepoLookup(t *testing.T) {
	svc := &AuthService{}

	for _, code := range []string{"", "12345", "1234567", "abcdef", "12a456"} {
		_, err := svc.VerifyEmail(nil, "user@example.com", code)
		if err != model.ErrValidation {
			t.Fatalf("code %q: expected ErrValidation, got %v", code, err)
		}
	}
}
