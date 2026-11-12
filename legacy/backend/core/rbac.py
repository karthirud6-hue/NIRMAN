from enum import Enum
from typing import List
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session
from backend.core.database import get_db
from backend.core.security import decode_access_token

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login")

class UserRole(str, Enum):
    OWNER = "owner"
    ENGINEER = "engineer"
    SUPERVISOR = "supervisor"
    ACCOUNTS = "accounts"

ROLE_HIERARCHY = {
    UserRole.OWNER: ["owner", "engineer", "supervisor", "accounts"],
    UserRole.ENGINEER: ["engineer", "supervisor"],
    UserRole.SUPERVISOR: ["supervisor"],
    UserRole.ACCOUNTS: ["accounts"]
}

def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)):
    from backend.models.user import User
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    payload = decode_access_token(token)
    if payload is None:
        raise credentials_exception
    user_id: str = payload.get("sub")
    if user_id is None:
        raise credentials_exception
    user = db.query(User).filter(User.id == int(user_id), User.is_active == True).first()
    if user is None:
        raise credentials_exception
    return user

def require_roles(allowed_roles: List[UserRole]):
    def role_checker(current_user = Depends(get_current_user)):
        user_role = current_user.role
        # Owner has access to everything
        if user_role == UserRole.OWNER.value:
            return current_user
        if user_role not in [role.value for role in allowed_roles]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access denied for role '{user_role}'. Required roles: {[r.value for r in allowed_roles]}"
            )
        return current_user
    return role_checker
