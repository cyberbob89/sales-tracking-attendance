package redis

import (
	"context"
	"fmt"
	"time"
)

type IdempotencyRepository struct {
	redis *RedisClient
}

func NewIdempotencyRepository(redisClient *RedisClient) *IdempotencyRepository {
	return &IdempotencyRepository{redis: redisClient}
}

// LockKey returns true if the key was acquired (first request), false if it already exists (duplicate)
func (r *IdempotencyRepository) LockKey(ctx context.Context, key string, ttl time.Duration) (bool, error) {
	if key == "" {
		return true, nil
	}
	redisKey := fmt.Sprintf("idempotency:%s", key)
	return r.redis.SetNX(ctx, redisKey, "processing", ttl)
}

func (r *IdempotencyRepository) SetResult(ctx context.Context, key string, responsePayload string, ttl time.Duration) error {
	if key == "" {
		return nil
	}
	redisKey := fmt.Sprintf("idempotency:%s", key)
	return r.redis.Set(ctx, redisKey, responsePayload, ttl)
}

func (r *IdempotencyRepository) GetResult(ctx context.Context, key string) (string, error) {
	if key == "" {
		return "", nil
	}
	redisKey := fmt.Sprintf("idempotency:%s", key)
	return r.redis.Get(ctx, redisKey)
}
