package model

import "time"

type InvitationStatus string

const (
	InvitationPending      InvitationStatus = "pending"
	InvitationAccepted     InvitationStatus = "accepted"
	InvitationRejected     InvitationStatus = "rejected"
	InvitationJoinedByCode InvitationStatus = "joined_by_code"
)

type TeamInvitation struct {
	ID     string           `json:"id"`
	TeamID string           `json:"team_id"`
	UserID string           `json:"user_id"`
	Role   string           `json:"role"`
	Status InvitationStatus `json:"status"`
}

type Notification struct {
	ID         string          `json:"id"`
	UserID     string          `json:"-"`
	Type       string          `json:"type"`
	Title      string          `json:"title"`
	Body       string          `json:"body"`
	Read       bool            `json:"read"`
	CreatedAt  time.Time       `json:"created_at"`
	Invitation *TeamInvitation `json:"invitation,omitempty"`
}

type InvitationResponse struct {
	Decision InvitationStatus `json:"decision"`
}

type MarkNotificationsReadRequest struct {
	IDs []string `json:"ids"`
}
