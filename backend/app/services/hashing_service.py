import hashlib
import hmac
from pathlib import Path
from typing import BinaryIO


CHUNK_SIZE = 65536


def compute_sha256_file(file_path: Path, chunk_size: int = CHUNK_SIZE) -> str:
    """Calculate SHA-256 hex digest from exact file bytes in chunks."""
    sha256 = hashlib.sha256()
    with file_path.open("rb") as f:
        while True:
            chunk = f.read(chunk_size)
            if not chunk:
                break
            sha256.update(chunk)
    return sha256.hexdigest()


def compute_sha256_stream(stream: BinaryIO, chunk_size: int = CHUNK_SIZE) -> str:
    """Calculate SHA-256 hex digest from a binary stream in chunks."""
    sha256 = hashlib.sha256()
    while True:
        chunk = stream.read(chunk_size)
        if not chunk:
            break
        sha256.update(chunk)
    return sha256.hexdigest()


def hashes_match(expected_hash: str, actual_hash: str) -> bool:
    return hmac.compare_digest(expected_hash.lower(), actual_hash.lower())
