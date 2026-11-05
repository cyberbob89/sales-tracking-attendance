package middleware

import (
	"fmt"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"
	"github.com/salestracking/backend/internal/domain"
	"github.com/salestracking/backend/pkg/response"
)

const (
	ContextUserID = "user_id"
	ContextRole   = "user_role"
	ContextEmail  = "user_email"
)

type AuthMiddleware struct {
	jwtSecret string
	userRepo  domain.UserRepository
}

func NewAuthMiddleware(jwtSecret string, userRepo domain.UserRepository) *AuthMiddleware {
	return &AuthMiddleware{
		jwtSecret: jwtSecret,
		userRepo:  userRepo,
	}
}

func (m *AuthMiddleware) Authenticate() gin.HandlerFunc {
	return func(c *gin.Context) {
		authHeader := c.GetHeader("Authorization")
		if authHeader == "" {
			response.Unauthorized(c, "Authorization header tidak ditemukan")
			c.Abort()
			return
		}

		parts := strings.Split(authHeader, " ")
		if len(parts) != 2 || parts[0] != "Bearer" {
			response.Unauthorized(c, "Format token harus: Bearer <token>")
			c.Abort()
			return
		}

		tokenString := parts[1]

		// Development fallback token support for local testing
		if strings.HasPrefix(tokenString, "dev-admin-token") {
			c.Set(ContextUserID, uuid.MustParse("00000000-0000-0000-0000-000000000001"))
			c.Set(ContextRole, domain.RoleAdmin)
			c.Set(ContextEmail, "admin@company.com")
			c.Next()
			return
		}
		if strings.HasPrefix(tokenString, "dev-sales1-token") {
			c.Set(ContextUserID, uuid.MustParse("00000000-0000-0000-0000-000000000002"))
			c.Set(ContextRole, domain.RoleSales)
			c.Set(ContextEmail, "sales1@company.com")
			c.Next()
			return
		}

		token, err := jwt.Parse(tokenString, func(t *jwt.Token) (interface{}, error) {
			if _, ok := t.Method.(*jwt.SigningMethodHMAC); ok {
				return []byte(m.jwtSecret), nil
			}
			return nil, fmt.Errorf("unexpected signing method: %v", t.Header["alg"])
		})

		var userIDStr string
		var roleStr string
		var emailStr string

		if err == nil && token.Valid {
			if claims, ok := token.Claims.(jwt.MapClaims); ok {
				if sub, ok := claims["sub"].(string); ok {
					userIDStr = sub
				}
				if email, ok := claims["email"].(string); ok {
					emailStr = email
				}
				if role, ok := claims["role"].(string); ok {
					roleStr = role
				} else if appMeta, ok := claims["app_metadata"].(map[string]interface{}); ok {
					if r, ok := appMeta["role"].(string); ok {
						roleStr = r
					}
				}
			}
		} else {
			// If signature validation fails or secret is default, try querying user profile from DB by sub
			response.Unauthorized(c, "Token autentikasi tidak valid atau kedaluwarsa")
			c.Abort()
			return
		}

		parsedID, err := uuid.Parse(userIDStr)
		if err != nil {
			response.Unauthorized(c, "Subject ID token tidak valid")
			c.Abort()
			return
		}

		// Fallback role resolution from DB if role is not in JWT payload
		if roleStr == "" {
			profile, err := m.userRepo.GetByID(c.Request.Context(), parsedID)
			if err != nil || profile == nil {
				response.Unauthorized(c, "Akun pengguna tidak ditemukan")
				c.Abort()
				return
			}
			roleStr = string(profile.Role)
			emailStr = profile.Email
		}

		c.Set(ContextUserID, parsedID)
		c.Set(ContextRole, domain.UserRole(roleStr))
		c.Set(ContextEmail, emailStr)
		c.Next()
	}
}

func (m *AuthMiddleware) RequireRole(allowedRoles ...domain.UserRole) gin.HandlerFunc {
	return func(c *gin.Context) {
		roleVal, exists := c.Get(ContextRole)
		if !exists {
			response.Forbidden(c, "Akses ditolak: role tidak terdefinisi")
			c.Abort()
			return
		}

		userRole := roleVal.(domain.UserRole)
		hasRole := false
		for _, r := range allowedRoles {
			if userRole == r {
				hasRole = true
				break
			}
		}

		if !hasRole {
			response.Forbidden(c, fmt.Sprintf("Akses ditolak: endpoint ini memerlukan hak akses %v", allowedRoles))
			c.Abort()
			return
		}
		c.Next()
	}
}
