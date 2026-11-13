from pathlib import Path

from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

MIN_SECRET_LENGTH = 32


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="ASSEMBLY_", env_file=".env", extra="ignore")

    data_dir: Path = Path("data")
    # Пусто — файлы лежат в data_dir/files
    files_dir: Path | None = None
    files_url_prefix: str = "/files/assembly"

    secret_key: SecretStr = SecretStr("")
    cookie_secure: bool = True
    session_hours: int = 12
    timezone: str = "Europe/Moscow"

    max_upload_mb: int = 50
    search_rate_limit: int = 30
    search_rate_window_s: int = 60
    login_rate_limit: int = 10
    login_rate_window_s: int = 900
    miss_log_limit: int = 10_000

    @property
    def database_path(self) -> Path:
        return self.data_dir / "assembly.sqlite3"

    @property
    def database_url(self) -> str:
        return f"sqlite:///{self.database_path.as_posix()}"

    @property
    def storage_dir(self) -> Path:
        return self.files_dir or self.data_dir / "files"

    @property
    def max_upload_bytes(self) -> int:
        return self.max_upload_mb * 1024 * 1024

    def ensure_dirs(self) -> None:
        self.data_dir.mkdir(parents=True, exist_ok=True)
        self.storage_dir.mkdir(parents=True, exist_ok=True)
