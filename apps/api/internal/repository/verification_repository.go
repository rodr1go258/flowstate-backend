package repository

import (
	"context"
	"errors"
	"time"

	"flowstate/api/internal/model"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

var ErrVerificationNotFound = errors.New("verification not found")

type VerificationRepository interface {
	InvalidatePending(ctx context.Context, userID string) error
	Create(ctx context.Context, userID, codeHash string, expiresAt time.Time) error
	GetPending(ctx context.Context, userID string) (*model.EmailVerification, error)
	Consume(ctx context.Context, id string) error
	IncrementAttempts(ctx context.Context, id string) error
}

// ponytail: raw pgx queries avoid the nullable consumed_at scan issue in the
// generated sqlc row for GetPendingVerification.
func NewVerificationRepository(pool *pgxpool.Pool) VerificationRepository {
	return &verificationRepo{pool: pool}
}

type verificationRepo struct{ pool *pgxpool.Pool }

func (r *verificationRepo) InvalidatePending(ctx context.Context, userID string) error {
	_, err := r.pool.Exec(ctx, `UPDATE email_verifications SET consumed_at = now() WHERE user_id = $1 AND consumed_at IS NULL`, userID)
	return err
}

func (r *verificationRepo) Create(ctx context.Context, userID, codeHash string, expiresAt time.Time) error {
	_, err := r.pool.Exec(ctx, `INSERT INTO email_verifications (user_id, code_hash, expires_at) VALUES ($1, $2, $3)`, userID, codeHash, expiresAt)
	return err
}

func (r *verificationRepo) GetPending(ctx context.Context, userID string) (*model.EmailVerification, error) {
	var v model.EmailVerification
	err := r.pool.QueryRow(ctx,
		`SELECT id, user_id, code_hash, expires_at, attempts
		 FROM email_verifications
		 WHERE user_id = $1 AND consumed_at IS NULL AND expires_at > now()
		 ORDER BY created_at DESC LIMIT 1`,
		userID,
	).Scan(&v.ID, &v.UserID, &v.CodeHash, &v.ExpiresAt, &v.Attempts)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrVerificationNotFound
	}
	if err != nil {
		return nil, err
	}
	return &v, nil
}

func (r *verificationRepo) Consume(ctx context.Context, id string) error {
	_, err := r.pool.Exec(ctx, `UPDATE email_verifications SET consumed_at = now() WHERE id = $1`, id)
	return err
}

func (r *verificationRepo) IncrementAttempts(ctx context.Context, id string) error {
	_, err := r.pool.Exec(ctx, `UPDATE email_verifications SET attempts = attempts + 1 WHERE id = $1`, id)
	return err
}
