package redis

import (
	"context"
	"encoding/json"
	"fmt"
	"time"

	"github.com/google/uuid"
)

type CacheRepository struct {
	redis *RedisClient
}

func NewCacheRepository(redisClient *RedisClient) *CacheRepository {
	return &CacheRepository{redis: redisClient}
}

func (c *CacheRepository) GetJSON(ctx context.Context, key string, dest interface{}) bool {
	val, err := c.redis.Get(ctx, key)
	if err != nil || val == "" {
		return false
	}
	return json.Unmarshal([]byte(val), dest) == nil
}

func (c *CacheRepository) SetJSON(ctx context.Context, key string, src interface{}, ttl time.Duration) {
	bytes, err := json.Marshal(src)
	if err != nil {
		return
	}
	_ = c.redis.Set(ctx, key, string(bytes), ttl)
}

func (c *CacheRepository) InvalidateUserCache(ctx context.Context, userID uuid.UUID) {
	patternUser := fmt.Sprintf("user:profile:%s", userID)
	patternStores := fmt.Sprintf("user:stores:%s", userID)
	patternMetrics := fmt.Sprintf("metrics:user:%s:*", userID)
	_ = c.redis.Del(ctx, patternUser, patternStores, patternMetrics)
}

func (c *CacheRepository) InvalidateProductsCache(ctx context.Context) {
	_ = c.redis.Del(ctx, "products:active:all")
}

func (c *CacheRepository) InvalidateTargetCache(ctx context.Context, month, year int) {
	pattern := fmt.Sprintf("metrics:target:%d:%d:*", month, year)
	_ = c.redis.Del(ctx, pattern)
}

func (c *CacheRepository) InvalidateConfigCache(ctx context.Context) {
	_ = c.redis.Del(ctx, "config:public:all")
}
