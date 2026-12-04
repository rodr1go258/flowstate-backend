package service

import (
	"context"
	"fmt"
	"strings"

	"flowstate/api/internal/model"
	"flowstate/api/internal/repository"

	"github.com/google/uuid"
)

type TeamService struct {
	repo  repository.TeamRepository
	users repository.UserRepository
}

func NewTeamService(repo repository.TeamRepository, users repository.UserRepository) *TeamService {
	return &TeamService{repo: repo, users: users}
}

func (s *TeamService) Create(ctx context.Context, userID string, req model.CreateTeamRequest) (*model.Team, error) {
	slug := req.Slug
	if slug == "" {
		base := strings.ToLower(strings.ReplaceAll(strings.TrimSpace(req.Name), " ", "-"))
		slug = base + "-" + uuid.NewString()[:8]
	}
	team, err := s.repo.Create(ctx, req.Name, slug, userID, req.Description)
	if err != nil {
		return nil, fmt.Errorf("create team: %w", err)
	}
	_, err = s.repo.AddMember(ctx, userID, team.ID, "owner")
	if err != nil {
		return nil, fmt.Errorf("add owner as member: %w", err)
	}
	return team, nil
}

func (s *TeamService) GetByID(ctx context.Context, id string) (*model.Team, error) {
	team, err := s.repo.GetByID(ctx, id)
	if err != nil {
		return nil, model.ErrNotFound
	}
	return team, nil
}

func (s *TeamService) ListByUser(ctx context.Context, userID string) ([]model.Team, error) {
	return s.repo.ListByUser(ctx, userID)
}

func (s *TeamService) AddMember(ctx context.Context, teamID, userID, role string) (*model.TeamMember, error) {
	_, err := s.repo.GetByID(ctx, teamID)
	if err != nil {
		return nil, model.ErrNotFound
	}
	if role != "mentor" && role != "member" {
		return nil, model.ErrValidation
	}
	member, err := s.repo.AddMember(ctx, userID, teamID, role)
	if err != nil {
		return nil, fmt.Errorf("add member: %w", err)
	}
	if user, err := s.users.GetByID(ctx, userID); err == nil {
		member.Name = user.Name
		member.Email = user.Email
	}
	return member, nil
}

// InviteByEmail resolves the invited email to a registered user before adding
// them to the team. Inviting an unknown address returns ErrNotFound.
func (s *TeamService) InviteByEmail(ctx context.Context, teamID, email, role string) (*model.TeamMember, error) {
	user, err := s.users.GetByEmail(ctx, email)
	if err != nil {
		return nil, model.ErrNotFound
	}
	return s.AddMember(ctx, teamID, user.ID, role)
}

func (s *TeamService) ListMembers(ctx context.Context, teamID string) ([]model.TeamMember, error) {
	members, err := s.repo.ListMembers(ctx, teamID)
	if err != nil {
		return nil, err
	}
	for i := range members {
		user, err := s.users.GetByID(ctx, members[i].UserID)
		if err != nil {
			continue
		}
		members[i].Name = user.Name
		members[i].Email = user.Email
	}
	return members, nil
}

func (s *TeamService) RemoveMember(ctx context.Context, teamID, userID string) error {
	return s.repo.RemoveMember(ctx, userID, teamID)
}
