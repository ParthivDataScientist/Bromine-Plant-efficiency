"""
Custom domain and operational exceptions for the Bromine Plant Efficiency platform.
"""

class BromineEfficiencyException(Exception):
    """Base exception for all domain errors."""
    def __init__(self, message: str, details: dict = None):
        super().__init__(message)
        self.message = message
        self.details = details or {}

class DatabaseConnectionError(BromineEfficiencyException):
    """Raised when the primary database is unreachable and no valid fallback exists."""
    pass

class DataValidationError(BromineEfficiencyException):
    """Raised when an incoming dataset or payload violates schema or plant boundary checks."""
    pass

class SafetyLimitViolationError(BromineEfficiencyException):
    """Raised when an optimization setpoint violates hard physical engineering limits."""
    pass

class ModelNotApprovedError(BromineEfficiencyException):
    """Raised when requesting inference on an unversioned or unapproved model candidate."""
    pass

class ActuationForbiddenError(BromineEfficiencyException):
    """Strictly raised if any routine attempts direct automated actuation of plant DCS/PLC."""
    pass
