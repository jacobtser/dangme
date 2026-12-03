"""Write the OpenAPI contract to packages/api-client/openapi.json (source for the TS client).

Run from apps/api:  uv run python -m scripts.export_openapi
"""

import json
import sys
from pathlib import Path

from app.main import app

default = Path(__file__).resolve().parents[3] / "packages" / "api-client" / "openapi.json"
out = Path(sys.argv[1]) if len(sys.argv) > 1 else default
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(json.dumps(app.openapi(), indent=2) + "\n", encoding="utf-8")
print(f"wrote {out}")
