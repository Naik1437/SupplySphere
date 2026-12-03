import hmac
import os
from typing import Annotated

from fastapi import Header, HTTPException
from pydantic import BaseModel, ConfigDict


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)

def internal(x_service_token: Annotated[str, Header()] = ""):
    key = os.environ.get("SERVICE_TOKEN", "")
    if len(key) < 32 or not hmac.compare_digest(key.encode(), x_service_token.encode()):
        raise HTTPException(status_code=401, detail="Internal service credential required")
