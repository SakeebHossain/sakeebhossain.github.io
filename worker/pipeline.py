"""Chain TTS, lip-sync, Blender EEVEE, and FFmpeg into an MP4."""

from __future__ import annotations

import argparse
import json
import math
import os
import shutil
import subprocess
import sys
import time
from pathlib import Path

from schemas import Storyboard, load_storyboard
from tts_lipsync import generate_shot_audio, wav_duration_sec

ROOT = Path(__file__).resolve().parent
REPO = ROOT.parent


def blender_bin() -> str:
    explicit = os.environ.get("BLENDER_BIN")
    if explicit:
        return explicit
    found = shutil.which("blender")
    if not found:
        raise RuntimeError("blender not found; set BLENDER_BIN")
    return found


def assets_dir() -> Path:
    return Path(os.environ.get("ASSETS_DIR", REPO / "assets")).resolve()


def shot_duration(shot, audio_duration: float | None) -> float:
    if shot.dialogue is None:
        return float(shot.duration_sec or 1.5)
    pause = shot.dialogue.pause_after_sec
    return float(audio_duration or 0) + pause


def build_timeline(storyboard: Storyboard, work: Path, assets: Path) -> dict:
    shots_meta = []
    frame_cursor = 1
    for shot in storyboard.shots:
        audio_duration = None
        wav_path = None
        lipsync_path = None
        if shot.dialogue:
            speaker = next(m for m in storyboard.cast if m.character_id == shot.dialogue.speaker_id)
            wav_path = work / f"shot_{shot.shot_id}.wav"
            lipsync_path = work / f"shot_{shot.shot_id}_lipsync.json"
            audio_duration = generate_shot_audio(
                text=shot.dialogue.text,
                voice_id=speaker.voice_id,
                assets_dir=assets,
                wav_path=wav_path,
                lipsync_path=lipsync_path,
            )
        duration = shot_duration(shot, audio_duration)
        frames = max(1, math.ceil(duration * storyboard.fps))
        start = frame_cursor
        end = frame_cursor + frames - 1
        shots_meta.append(
            {
                "shot_id": shot.shot_id,
                "start_frame": start,
                "end_frame": end,
                "start_sec": (start - 1) / storyboard.fps,
                "duration_sec": duration,
                "audio_duration_sec": audio_duration,
                "wav_path": str(wav_path) if wav_path else None,
                "lipsync_path": str(lipsync_path) if lipsync_path else None,
            }
        )
        frame_cursor = end + 1
    return {
        "storyboard": json.loads(storyboard.model_dump_json()),
        "assets_dir": str(assets),
        "shots": shots_meta,
        "frame_start": 1,
        "frame_end": frame_cursor - 1,
        "allow_software_gl": os.environ.get("ALLOW_SOFTWARE_GL") == "1",
        "eevee_samples": int(os.environ.get("EEVEE_SAMPLES", "8")),
    }


def render_blender(job: dict, work: Path, frames: Path, blend_out: Path) -> None:
    set_path = Path(job["assets_dir"]) / "sets" / f"{job['storyboard']['set_id']}.blend"
    if not set_path.is_file():
        raise RuntimeError(f"missing set asset {set_path}")
    job_path = work / "job_config.json"
    job_path.write_text(json.dumps(job, indent=2), encoding="utf-8")
    cmd = [
        blender_bin(),
        "-b",
        str(set_path),
        "--python",
        str(ROOT / "blender_stage.py"),
        "--",
        "--job",
        str(job_path),
        "--out",
        str(frames),
        "--blend",
        str(blend_out),
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True)
    log = work / "blender.log"
    log.write_text(proc.stdout + "\n" + proc.stderr, encoding="utf-8")
    if proc.returncode != 0 or "STAGE_OK" not in proc.stdout:
        raise RuntimeError(f"Blender failed; see {log}\n{proc.stdout[-1500:]}\n{proc.stderr[-1500:]}")
    if "llvmpipe" in proc.stdout and os.environ.get("ALLOW_SOFTWARE_GL") != "1":
        raise RuntimeError("Blender rendered with llvmpipe")


def assemble_mp4(job: dict, frames: Path, output: Path) -> None:
    fps = job["storyboard"]["fps"]
    total_sec = job["frame_end"] / fps
    inputs = ["-y", "-framerate", str(fps), "-i", str(frames / "frame_%04d.png")]
    filters = []
    labels = []
    audio_index = 1
    for shot in job["shots"]:
        if not shot["wav_path"]:
            continue
        inputs.extend(["-i", shot["wav_path"]])
        delay_ms = int(round(shot["start_sec"] * 1000))
        label = f"a{audio_index}"
        filters.append(f"[{audio_index}:a]adelay={delay_ms}|{delay_ms},apad[ {label}]".replace(" ", ""))
        labels.append(f"[{label}]")
        audio_index += 1
    if labels:
        filters.append(
            f"{''.join(labels)}amix=inputs={len(labels)}:dropout_transition=0:normalize=0,atrim=0:{total_sec:.3f}[aout]"
        )
    else:
        inputs.extend(["-f", "lavfi", "-i", f"anullsrc=r=44100:cl=mono"])
        filters.append(f"[1:a]atrim=0:{total_sec:.3f}[aout]")
    cmd = [
        "ffmpeg",
        *inputs,
        "-filter_complex",
        ";".join(filters),
        "-map",
        "0:v",
        "-map",
        "[aout]",
        "-c:v",
        "libx264",
        "-pix_fmt",
        "yuv420p",
        "-crf",
        "20",
        "-c:a",
        "aac",
        "-shortest",
        str(output),
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True)
    if proc.returncode != 0 or not output.is_file():
        raise RuntimeError(f"ffmpeg failed:\n{proc.stderr[-2000:]}")


def run_pipeline(storyboard_path: Path, output_dir: Path) -> dict:
    started = time.time()
    output_dir.mkdir(parents=True, exist_ok=True)
    work = output_dir / "work"
    frames = output_dir / "frames"
    if work.exists():
        shutil.rmtree(work)
    if frames.exists():
        shutil.rmtree(frames)
    work.mkdir()
    frames.mkdir()

    storyboard = load_storyboard(str(storyboard_path))
    assets = assets_dir()
    job = build_timeline(storyboard, work, assets)
    blend_out = output_dir / "output.blend"
    render_blender(job, work, frames, blend_out)
    mp4 = output_dir / "output.mp4"
    assemble_mp4(job, frames, mp4)
    elapsed = time.time() - started
    result = {
        "status": "completed",
        "video": str(mp4),
        "blend": str(blend_out),
        "render_seconds": round(elapsed, 3),
        "frames": job["frame_end"],
        "fps": storyboard.fps,
    }
    (output_dir / "result.json").write_text(json.dumps(result, indent=2), encoding="utf-8")
    return result


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", required=True)
    parser.add_argument("--output-dir", default=str(REPO / "output"))
    args = parser.parse_args()
    result = run_pipeline(Path(args.input), Path(args.output_dir))
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"PIPELINE_FAILED: {exc}", file=sys.stderr)
        sys.exit(1)
