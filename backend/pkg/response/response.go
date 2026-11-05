package response

import (
	"net/http"

	"github.com/gin-gonic/gin"
)

type APIResponse struct {
	Success bool        `json:"success"`
	Message string      `json:"message"`
	Data    interface{} `json:"data,omitempty"`
	Error   interface{} `json:"error,omitempty"`
}

func Success(c *gin.Context, httpStatus int, message string, data interface{}) {
	c.JSON(httpStatus, APIResponse{
		Success: true,
		Message: message,
		Data:    data,
	})
}

func Error(c *gin.Context, httpStatus int, message string, errDetail interface{}) {
	c.JSON(httpStatus, APIResponse{
		Success: false,
		Message: message,
		Error:   errDetail,
	})
}

func BadRequest(c *gin.Context, message string, errDetail interface{}) {
	Error(c, http.StatusBadRequest, message, errDetail)
}

func Unauthorized(c *gin.Context, message string) {
	Error(c, http.StatusUnauthorized, message, nil)
}

func Forbidden(c *gin.Context, message string) {
	Error(c, http.StatusForbidden, message, nil)
}

func NotFound(c *gin.Context, message string) {
	Error(c, http.StatusNotFound, message, nil)
}

func UnprocessableEntity(c *gin.Context, message string, errDetail interface{}) {
	Error(c, http.StatusUnprocessableEntity, message, errDetail)
}

func InternalServerError(c *gin.Context, message string, errDetail interface{}) {
	Error(c, http.StatusInternalServerError, message, errDetail)
}
