"""Modal serverless GPU worker for the screenplay render pipeline."""

from __future__ import annotations

import os
import traceback
from pathlib import Path

import modal

APP_NAME = "screenplay-3d-worker"
BLENDER_VERSION = "5.2.6"
BLENDER_SHA256 = "cb46b4a3f2cb033e4a1813d024ca5b184bd8738194e5aca8e6d313cd8a4cde4e"
RHUBARB_VERSION = "1.14.0"

app = modal.App(APP_NAME)
assets_vol = modal.Volume.from_name("screenplay-3d-assets", create_if_missing=True)

image = (
    modal.Image.from_registry(
        "nvidia/cuda:12.4.1-runtime-ubuntu22.04",
        add_python="3.12",
    )
    .apt_install(
        "ffmpeg",
        "curl",
        "ca-certificates",
        "xz-utils",
        "unzip",
        "libegl1",
        "libgl1",
        "libglvnd0",
        "libglx0",
        "libopengl0",
        "libxrender1",
        "libxi6",
        "libxkbcommon0",
        "libxxf86vm1",
        "libxfixes3",
        "libsm6",
        "libglib2.0-0",
    )
    .run_commands(
        "mkdir -p /usr/share/glvnd/egl_vendor.d",
        """python3 - <<'PY'
from pathlib import Path
Path("/usr/share/glvnd/egl_vendor.d/10_nvidia.json").write_text(
    '{"file_format_version":"1.0.0","ICD":{"library_path":"libEGL_nvidia.so.0"}}\\n'
)
PY""",
        (
            "curl -fsSL -o /tmp/blender.tar.xz "
            f"https://mirror.blender.org/release/Blender5.2/blender-{BLENDER_VERSION}-linux-x64.tar.xz"
        ),
        f"echo '{BLENDER_SHA256}  /tmp/blender.tar.xz' | sha256sum -c -",
        "mkdir -p /opt/blender && tar -xJf /tmp/blender.tar.xz -C /opt/blender --strip-components=1",
        "ln -sf /opt/blender/blender /usr/local/bin/blender",
        (
            "curl -fsSL -o /tmp/rhubarb.zip "
            f"https://github.com/DanielSWolf/rhubarb-lip-sync/releases/download/v{RHUBARB_VERSION}/Rhubarb-Lip-Sync-{RHUBARB_VERSION}-Linux.zip"
        ),
        "unzip -q /tmp/rhubarb.zip -d /opt",
        f"ln -sf /opt/Rhubarb-Lip-Sync-{RHUBARB_VERSION}-Linux/rhubarb /usr/local/bin/rhubarb",
        "rm -f /tmp/blender.tar.xz /tmp/rhubarb.zip",
    )
    .pip_install(
        "pydantic>=2.10",
        "fastapi>=0.115",
        "boto3>=1.35",
        "httpx>=0.27",
        "piper-tts==1.9.2",
    )
    .env(
        {
            "BLENDER_BIN": "/usr/local/bin/blender",
            "RHUBARB_BIN": "/usr/local/bin/rhubarb",
            "ASSETS_DIR": "/assets",
            "NVIDIA_DRIVER_CAPABILITIES": "all",
            "PIPER_PYTHON": "python",
        }
    )
    .add_local_dir(str(Path(__file__).resolve().parent), remote_path="/root/worker")
)


def _authorized(header: str | None) -> bool:
    secret = os.environ.get("WORKER_AUTH_SECRET", "")
    if not secret or not header:
        return False
    return header == f"Bearer {secret}"


def _callback(url: str, payload: dict) -> None:
    import httpx

    secret = os.environ["WORKER_AUTH_SECRET"]
    response = httpx.post(
        url,
        json=payload,
        headers={"Authorization": f"Bearer {secret}"},
        timeout=30,
    )
    response.raise_for_status()


@app.function(
    image=image,
    gpu="L4",
    timeout=600,
    volumes={"/assets": assets_vol},
    secrets=[modal.Secret.from_name("screenplay-3d-worker")],
)
@modal.fastapi_endpoint(method="POST")
def render(payload: dict, request: Request):  # noqa: F821 - Request imported below at runtime
    from fastapi import HTTPException, Request as FastAPIRequest

    if not isinstance(request, FastAPIRequest):
        raise HTTPException(status_code=500, detail="missing request")
    if not _authorized(request.headers.get("authorization")):
        raise HTTPException(status_code=401, detail="unauthorized")

    job_id = payload.get("job_id")
    storyboard = payload.get("storyboard_json")
    callback_url = payload.get("callback_url")
    if not job_id or not storyboard or not callback_url:
        raise HTTPException(status_code=400, detail="job_id, storyboard_json, and callback_url are required")

    # Imported lazily so the Modal client can load this module without worker deps.
    import sys

    sys.path.insert(0, "/root/worker")
    from pipeline import run_pipeline
    from r2 import r2_configured, upload_file
    from schemas import Storyboard

    work = Path(f"/tmp/jobs/{job_id}")
    work.mkdir(parents=True, exist_ok=True)
    storyboard_path = work / "storyboard.json"
    try:
        parsed = Storyboard.model_validate(storyboard)
        storyboard_path.write_text(parsed.model_dump_json(), encoding="utf-8")
        _callback(
            callback_url,
            {"job_id": job_id, "status": "rendering", "progress": 40},
        )
        result = run_pipeline(storyboard_path, work / "output")
        if not r2_configured():
            raise RuntimeError("R2 environment is not configured")
        video_url = upload_file(Path(result["video"]), f"jobs/{job_id}/output.mp4", "video/mp4")
        blend_url = upload_file(
            Path(result["blend"]),
            f"jobs/{job_id}/output.blend",
            "application/octet-stream",
        )
        done = {
            "job_id": job_id,
            "status": "completed",
            "progress": 100,
            "video_url": video_url,
            "blend_url": blend_url,
            "render_seconds": result["render_seconds"],
        }
        _callback(callback_url, done)
        return done
    except Exception as exc:
        failed = {
            "job_id": job_id,
            "status": "failed",
            "progress": 100,
            "error_message": str(exc)[:1000],
        }
        try:
            _callback(callback_url, failed)
        except Exception:
            traceback.print_exc()
        raise HTTPException(status_code=500, detail=failed["error_message"]) from exc


# FastAPI Request is referenced in the endpoint signature for Modal's injector.
try:
    from fastapi import Request
except ImportError:  # modal deploy imports this module before the image exists
    Request = object  # type: ignore
