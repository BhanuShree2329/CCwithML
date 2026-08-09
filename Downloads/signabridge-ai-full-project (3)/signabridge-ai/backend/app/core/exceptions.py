class AppException(Exception):
    """Base class for all application-level exceptions."""

    status_code: int = 500
    error_code: str = "internal_error"

    def __init__(self, detail: str = "Internal server error", error_code: str | None = None):
        self.detail = detail
        if error_code:
            self.error_code = error_code
        super().__init__(detail)


class NotFoundError(AppException):
    status_code = 404
    error_code = "not_found"


class AlreadyExistsError(AppException):
    status_code = 409
    error_code = "already_exists"


class InvalidCredentialsError(AppException):
    status_code = 401
    error_code = "invalid_credentials"


class UnauthorizedError(AppException):
    status_code = 401
    error_code = "unauthorized"


class ForbiddenError(AppException):
    status_code = 403
    error_code = "forbidden"


class ValidationAppError(AppException):
    status_code = 422
    error_code = "validation_error"


class RateLimitExceededError(AppException):
    status_code = 429
    error_code = "rate_limit_exceeded"


class TokenExpiredError(AppException):
    status_code = 401
    error_code = "token_expired"
