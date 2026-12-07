package repository

import (
	"context"
	db "flowstate/api/internal/db"
	"flowstate/api/internal/model"

	"github.com/jackc/pgx/v5/pgxpool"
)

type NotificationRepository interface {
	Create(ctx context.Context, userID, notifType, title, body string) (*model.Notification, error)
	ListByUser(ctx context.Context, userID string) ([]model.Notification, error)
	MarkRead(ctx context.Context, userID, notifID string) error
	MarkAllRead(ctx context.Context, userID string) error
	MarkReadByIDs(ctx context.Context, userID string, ids []string) error
}

func NewNotificationRepository(q *db.Queries, pool *pgxpool.Pool) NotificationRepository {
	return &notificationRepo{q: q, pool: pool}
}

type notificationRepo struct {
	q    *db.Queries
	pool *pgxpool.Pool
}

func (r *notificationRepo) Create(ctx context.Context, userID, notifType, title, body string) (*model.Notification, error) {
	row, err := r.q.CreateNotification(ctx, &db.CreateNotificationParams{
		Column1: userID,
		Column2: notifType,
		Column3: title,
		Column4: body,
	})
	if err != nil {
		return nil, err
	}
	return &model.Notification{
		ID:        row.ID,
		UserID:    row.UserID,
		Type:      row.Type,
		Title:     row.Title,
		Body:      row.Body,
		Read:      row.Read,
		CreatedAt: row.CreatedAt,
	}, nil
}

func (r *notificationRepo) ListByUser(ctx context.Context, userID string) ([]model.Notification, error) {
	rows, err := r.pool.Query(ctx, `
		SELECT n.id, n.user_id, n.type, n.title, n.body, n.read, n.created_at,
		       COALESCE(i.team_id::text, ''), COALESCE(i.role, ''), COALESCE(i.status, '')
		FROM notifications n
		LEFT JOIN team_invitations i ON i.notification_id = n.id AND i.user_id = n.user_id
		WHERE n.user_id = $1
		ORDER BY n.created_at DESC, n.id`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	notifs := []model.Notification{}
	for rows.Next() {
		var item model.Notification
		var teamID, role string
		var status model.InvitationStatus
		if err := rows.Scan(&item.ID, &item.UserID, &item.Type, &item.Title, &item.Body, &item.Read, &item.CreatedAt, &teamID, &role, &status); err != nil {
			return nil, err
		}
		if teamID != "" {
			item.Invitation = &model.TeamInvitation{ID: item.ID, TeamID: teamID, UserID: item.UserID, Role: role, Status: status}
		}
		notifs = append(notifs, item)
	}
	return notifs, rows.Err()
}

func (r *notificationRepo) MarkRead(ctx context.Context, userID, notifID string) error {
	return r.q.MarkNotificationRead(ctx, &db.MarkNotificationReadParams{
		Column1: notifID,
		Column2: userID,
	})
}

func (r *notificationRepo) MarkAllRead(ctx context.Context, userID string) error {
	return r.q.MarkAllNotificationsRead(ctx, userID)
}

func (r *notificationRepo) MarkReadByIDs(ctx context.Context, userID string, ids []string) error {
	return r.q.MarkNotificationsReadByIDs(ctx, &db.MarkNotificationsReadByIDsParams{
		Column1: ids,
		Column2: userID,
	})
}
