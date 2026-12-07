package service

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"fmt"
	"strconv"
	"strings"
	"time"

	"flowstate/api/internal/model"
	"flowstate/api/internal/repository"

	"github.com/google/uuid"
)

type TeamService struct {
	repo       repository.TeamRepository
	users      repository.UserRepository
	joinSecret []byte
}

func NewTeamService(repo repository.TeamRepository, users repository.UserRepository, jwtSecret string) *TeamService {
	joinSecret := sha256.Sum256([]byte("flowstate:team-join:v1:" + jwtSecret))
	return &TeamService{repo: repo, users: users, joinSecret: joinSecret[:]}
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

func (s *TeamService) ownedTeam(ctx context.Context, teamID, actorID string) (*model.Team, error) {
	team, err := s.GetByID(ctx, teamID)
	if err != nil {
		return nil, err
	}
	if team.OwnerID != actorID {
		return nil, model.ErrForbidden
	}
	return team, nil
}

func (s *TeamService) InviteByEmail(ctx context.Context, teamID, actorID, email, role string) (*model.TeamInvitation, error) {
	team, err := s.ownedTeam(ctx, teamID, actorID)
	if err != nil {
		return nil, err
	}
	if role != "mentor" && role != "member" {
		return nil, model.ErrValidation
	}
	user, err := s.users.GetByEmail(ctx, email)
	if err != nil {
		return nil, model.ErrNotFound
	}
	return s.repo.CreateInvitation(ctx, *team, user.ID, role)
}

func (s *TeamService) RespondInvitation(ctx context.Context, notificationID, userID string, decision model.InvitationStatus) error {
	if _, err := uuid.Parse(notificationID); err != nil {
		return model.ErrValidation
	}
	if decision != model.InvitationAccepted && decision != model.InvitationRejected {
		return model.ErrValidation
	}
	return s.repo.RespondInvitation(ctx, notificationID, userID, decision)
}

func (s *TeamService) joinSignature(payload string) string {
	mac := hmac.New(sha256.New, s.joinSecret)
	mac.Write([]byte(payload))
	return base64.RawURLEncoding.EncodeToString(mac.Sum(nil))
}

func (s *TeamService) JoinCode(ctx context.Context, teamID, actorID string) (string, error) {
	team, err := s.ownedTeam(ctx, teamID, actorID)
	if err != nil {
		return "", err
	}
	payload := team.ID + "." + strconv.FormatInt(time.Now().Add(24*time.Hour).Unix(), 10)
	return payload + "." + s.joinSignature(payload), nil
}

func (s *TeamService) Join(ctx context.Context, teamID, userID, token string) (*model.TeamMember, error) {
	if len(token) > 128 {
		return nil, model.ErrForbidden
	}
	parts := strings.Split(token, ".")
	if len(parts) != 3 || parts[0] != teamID {
		return nil, model.ErrForbidden
	}
	expires, err := strconv.ParseInt(parts[1], 10, 64)
	if err != nil || expires <= time.Now().Unix() ||
		!hmac.Equal([]byte(parts[2]), []byte(s.joinSignature(parts[0]+"."+parts[1]))) {
		return nil, model.ErrForbidden
	}
	team, err := s.GetByID(ctx, teamID)
	if err != nil {
		return nil, err
	}
	member, err := s.repo.JoinByCode(ctx, userID, *team)
	if err != nil {
		return nil, err
	}
	if user, err := s.users.GetByID(ctx, userID); err == nil {
		member.Name = user.Name
		member.Email = user.Email
	}
	return member, nil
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
