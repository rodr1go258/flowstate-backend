package service

import (
	"context"
	"errors"
	"testing"

	"flowstate/api/internal/model"
)

type fakeGoalRepo struct {
	goal        *model.Goal
	updated     *model.Goal
	getErr      error
	updateErr   error
	progressErr error
}

func (f *fakeGoalRepo) Create(context.Context, string, string, string, *string, *string, float64, float64, *string) (*model.Goal, error) {
	return f.goal, nil
}

func (f *fakeGoalRepo) GetByID(context.Context, string) (*model.Goal, error) {
	if f.getErr != nil {
		return nil, f.getErr
	}
	return f.goal, nil
}

func (f *fakeGoalRepo) ListByUser(context.Context, string) ([]model.Goal, error) {
	return nil, nil
}

func (f *fakeGoalRepo) Update(context.Context, string, *string, *string, *string, *float64, *string) (*model.Goal, error) {
	if f.updateErr != nil {
		return nil, f.updateErr
	}
	return f.updated, nil
}

func (f *fakeGoalRepo) AddProgress(context.Context, string, float64) (*model.Goal, error) {
	if f.progressErr != nil {
		return nil, f.progressErr
	}
	return f.updated, nil
}

func (f *fakeGoalRepo) Delete(context.Context, string) error {
	return nil
}

func TestGoalServiceAddProgressAcceptsAmountWithinTarget(t *testing.T) {
	repo := &fakeGoalRepo{
		goal:    &model.Goal{ID: "goal-1", UserID: "user-1", Current: 30, Target: 100},
		updated: &model.Goal{ID: "goal-1", UserID: "user-1", Current: 80, Target: 100},
	}
	svc := NewGoalService(repo)

	got, err := svc.AddProgress(context.Background(), "user-1", "goal-1", model.AddProgressRequest{Amount: 50})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if got.Current != 80 {
		t.Fatalf("expected current 80, got %v", got.Current)
	}
}

func TestGoalServiceAddProgressRejectsAmountAboveTarget(t *testing.T) {
	repo := &fakeGoalRepo{
		goal:    &model.Goal{ID: "goal-1", UserID: "user-1", Current: 90, Target: 100},
		updated: &model.Goal{ID: "goal-1", Current: 110, Target: 100},
	}
	svc := NewGoalService(repo)

	_, err := svc.AddProgress(context.Background(), "user-1", "goal-1", model.AddProgressRequest{Amount: 20})
	if !errors.Is(err, model.ErrValidation) {
		t.Fatalf("expected ErrValidation, got %v", err)
	}
}

func TestGoalServiceAddProgressRejectsForeignGoal(t *testing.T) {
	repo := &fakeGoalRepo{
		goal:    &model.Goal{ID: "goal-1", UserID: "other-user", Current: 10, Target: 100},
		updated: &model.Goal{ID: "goal-1", Current: 20, Target: 100},
	}
	svc := NewGoalService(repo)

	_, err := svc.AddProgress(context.Background(), "user-1", "goal-1", model.AddProgressRequest{Amount: 10})
	if !errors.Is(err, model.ErrForbidden) {
		t.Fatalf("expected ErrForbidden, got %v", err)
	}
}

func TestGoalServiceGetReturnsNotFoundWhenRepoFails(t *testing.T) {
	repo := &fakeGoalRepo{getErr: errors.New("db unavailable")}
	svc := NewGoalService(repo)

	_, err := svc.GetByID(context.Background(), "user-1", "missing")
	if !errors.Is(err, model.ErrNotFound) {
		t.Fatalf("expected ErrNotFound, got %v", err)
	}
}
