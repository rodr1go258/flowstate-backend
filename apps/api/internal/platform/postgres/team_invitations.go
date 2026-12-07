package postgres

import (
	"context"
	_ "embed"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

//go:embed team_invitations.sql
var teamInvitationSchema string

// EnsureTeamInvitations upgrades databases created with the original schema.
func EnsureTeamInvitations(ctx context.Context, pool *pgxpool.Pool) error {
	return pgx.BeginFunc(ctx, pool, func(tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, "SELECT pg_advisory_xact_lock(611921, 2)"); err != nil {
			return err
		}
		var exists bool
		if err := tx.QueryRow(ctx, "SELECT to_regclass(format('%I.team_invitations', current_schema())) IS NOT NULL").Scan(&exists); err != nil {
			return err
		}
		if !exists {
			_, err := tx.Exec(ctx, teamInvitationSchema)
			return err
		}
		return nil
	})
}
