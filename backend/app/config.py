import os
from typing import Annotated, Literal

from fastapi import Path
from pydantic import BaseModel, ConfigDict, Field

PROM = os.getenv("PROMETHEUS", "http://127.0.0.1:9090")
DEMO = os.getenv("DEMO", "http://127.0.0.1:8001")
LOCAL = os.getenv("LOCAL_DEMO") == "true"
MODEL = os.getenv("GEMINI_MODEL", "gemini-3.1-flash-lite")
Window = Literal["5m", "15m", "1h"]
Target = Literal[99, 99.5, 99.9, 99.99]
RecordId = Annotated[int, Path(gt=0, le=2**63 - 1)]


class Settings(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True, allow_inf_nan=False)
    slo: Target = 99.9
    error_threshold: float = Field(5, gt=0, le=100)
    latency_threshold: float = Field(400, gt=0, le=5000)
    burn_threshold: float = Field(14, gt=0, le=10000)
    evaluation_window: Literal[20, 30, 60] = 20
