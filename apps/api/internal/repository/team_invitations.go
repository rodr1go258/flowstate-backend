package repository

import (
	"context"
	"errors"

	"flowstate/api/internal/db"
	"flowstate/api/internal/model"

	"github.com/jackc/pgx/v5"
)

func lockInvitationTeam(ctx context.Context, tx pgx.Tx, teamID string) error {
	var id string
	err := tx.QueryRow(ctx, "SELECT id FROM teams WHERE id = $1 FOR NO KEY UPDATE", teamID).Scan(&id)
	if errors.Is(err, pgx.ErrNoRows) {
		return model.ErrNotFound
	}
	return err
}

func (r *teamRepo) CreateInvitation(ctx context.Context, team model.Team, userID, role string) (*model.TeamInvitation, error) {
	invitation := &model.TeamInvitation{TeamID: team.ID, UserID: userID, Status: model.InvitationPending}
	err := pgx.BeginFunc(ctx, r.pool, func(tx pgx.Tx) error {
		if err := lockInvitationTeam(ctx, tx, team.ID); err != nil {
			return err
		}
		queries := r.q.WithTx(tx)
		_, err := queries.GetTeamMember(ctx, &db.GetTeamMemberParams{Column1: userID, Column2: team.ID})
		if err == nil {
			return model.ErrConflict
		}
		if !errors.Is(err, pgx.ErrNoRows) {
			return err
		}

		err = tx.QueryRow(ctx,
			"SELECT notification_id, role FROM team_invitations WHERE team_id = $1 AND user_id = $2 AND status = 'pending'",
			team.ID, userID,
		).Scan(&invitation.ID, &invitation.Role)
		if err == nil {
			return nil
		}
		if !errors.Is(err, pgx.ErrNoRows) {
			return err
		}

		notification, err := queries.CreateNotification(ctx, &db.CreateNotificationParams{
			Column1: userID, Column2: "invitation", Column3: "Invitación a un equipo",
			Column4: "Te invitaron a unirte al equipo «" + team.Name + "».",
		})
		if err != nil {
			return err
		}
		invitation.ID = notification.ID
		invitation.Role = role
		_, err = tx.Exec(ctx,
			"INSERT INTO team_invitations (notification_id, team_id, user_id, role) VALUES ($1, $2, $3, $4)",
			invitation.ID, team.ID, userID, role,
		)
		return err
	})
	if err != nil {
		return nil, err
	}
	return invitation, nil
}

func (r *teamRepo) RespondInvitation(ctx context.Context, notificationID, userID string, decision model.InvitationStatus) error {
	return pgx.BeginFunc(ctx, r.pool, func(tx pgx.Tx) error {
		var teamID string
		err := tx.QueryRow(ctx, "SELECT team_id FROM team_invitations WHERE notification_id = $1 AND user_id = $2",
			notificationID, userID,
		).Scan(&teamID)
		if errors.Is(err, pgx.ErrNoRows) {
			return model.ErrNotFound
		}
		if err != nil {
			return err
		}
		if err := lockInvitationTeam(ctx, tx, teamID); err != nil {
			return err
		}

		var status model.InvitationStatus
		var role string
		err = tx.QueryRow(ctx, "SELECT status, role FROM team_invitations WHERE notification_id = $1 AND user_id = $2 FOR UPDATE",
			notificationID, userID,
		).Scan(&status, &role)
		if errors.Is(err, pgx.ErrNoRows) {
			return model.ErrNotFound
		}
		if err != nil {
			return err
		}
		if status == decision {
			return nil
		}
		if status != model.InvitationPending {
			return model.ErrConflict
		}

		if decision == model.InvitationAccepted {
			if _, err := tx.Exec(ctx,
				"INSERT INTO team_members (user_id, team_id, role) VALUES ($1, $2, $3) ON CONFLICT (user_id, team_id) DO NOTHING",
				userID, teamID, role,
			); err != nil {
				return err
			}
		}
		if _, err := tx.Exec(ctx, "UPDATE team_invitations SET status = $1 WHERE notification_id = $2", decision, notificationID); err != nil {
			return err
		}
		return r.q.WithTx(tx).MarkNotificationRead(ctx, &db.MarkNotificationReadParams{Column1: notificationID, Column2: userID})
	})
}
