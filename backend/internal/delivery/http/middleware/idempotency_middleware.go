package middleware

import (
	"strings"

	"github.com/gin-gonic/gin"
)

const HeaderIdempotencyKey = "X-Idempotency-Key"
const ContextIdempotencyKey = "idempotency_key"

func IdempotencyMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		key := strings.TrimSpace(c.GetHeader(HeaderIdempotencyKey))
		if key != "" {
			c.Set(ContextIdempotencyKey, key)
		}
		c.Next()
	}
}
