import os
from functools import lru_cache
from typing import Any

import boto3
from botocore.config import Config

CLIENT_CONFIG = {
    "connect_timeout": 5,
    "read_timeout": 15,
    "retries": {"mode": "standard", "total_max_attempts": 2},
}


@lru_cache
def bedrock_runtime_client() -> Any:
    return boto3.client(
        "bedrock-runtime",
        region_name=os.getenv("AWS_REGION"),
        config=Config(**CLIENT_CONFIG),
    )
