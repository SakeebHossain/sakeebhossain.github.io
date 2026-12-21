"""Piper TTS and Rhubarb lip-sync helpers."""

from __future__ import annotations

import json
import os
import shutil
import subprocess
import wave
from pathlib import Path


TARGET_RATE = 44100


class AudioError(RuntimeError):
    pass


def _which(name: str) -> str | None:
    return shutil.which(name)


def piper_command() -> list[str]:
    explicit = os.environ.get("PIPER_BIN")
    if explicit:
        return [explicit]
    found = _which("piper")
    if found:
        return [found]
    python = os.environ.get("PIPER_PYTHON", "python3")
    return [python, "-m", "piper"]


def rhubarb_bin() -> str:
    explicit = os.environ.get("RHUBARB_BIN")
    if explicit:
        return explicit
    found = _which("rhubarb")
    if not found:
        raise AudioError("rhubarb binary not found; set RHUBARB_BIN")
    return found


def voice_model_path(assets_dir: Path, voice_id: str) -> Path:
    model = assets_dir / "voices" / f"{voice_id}.onnx"
    if not model.is_file():
        raise AudioError(f"missing Piper voice model: {model}")
    return model


def synthesize_wav(text: str, model: Path, dest: Path) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    raw = dest.with_suffix(".piper.wav")
    cmd = [
        *piper_command(),
        "-m",
        str(model),
        "-f",
        str(raw),
        "--",
        text,
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True)
    if proc.returncode != 0 or not raw.is_file():
        raise AudioError(
            f"Piper failed for {dest.name}: {proc.stderr.strip() or proc.stdout.strip()}"
        )
    resample = subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-i",
            str(raw),
            "-ar",
            str(TARGET_RATE),
            "-ac",
            "1",
            "-sample_fmt",
            "s16",
            str(dest),
        ],
        capture_output=True,
        text=True,
    )
    raw.unlink(missing_ok=True)
    if resample.returncode != 0 or not dest.is_file():
        raise AudioError(f"ffmpeg resample failed: {resample.stderr[-500:]}")
    _assert_wav(dest)


def _assert_wav(path: Path) -> None:
    with wave.open(str(path), "rb") as handle:
        if handle.getnchannels() != 1 or handle.getsampwidth() != 2:
            raise AudioError(f"{path} is not 16-bit mono PCM")
        if handle.getframerate() != TARGET_RATE:
            raise AudioError(f"{path} is not {TARGET_RATE} Hz")
        if handle.getnframes() <= 0:
            raise AudioError(f"{path} is empty")


def wav_duration_sec(path: Path) -> float:
    with wave.open(str(path), "rb") as handle:
        frames = handle.getnframes()
        rate = handle.getframerate()
    if rate <= 0:
        raise AudioError(f"invalid sample rate in {path}")
    return frames / float(rate)


def run_rhubarb(wav_path: Path, json_path: Path, dialogue: str | None = None) -> dict:
    json_path.parent.mkdir(parents=True, exist_ok=True)
    cmd = [rhubarb_bin(), "-f", "json", str(wav_path), "-o", str(json_path)]
    dialog_file = None
    if dialogue:
        dialog_file = json_path.with_suffix(".txt")
        dialog_file.write_text(dialogue, encoding="utf-8")
        cmd.extend(["--dialogFile", str(dialog_file)])
    proc = subprocess.run(cmd, capture_output=True, text=True)
    if dialog_file:
        dialog_file.unlink(missing_ok=True)
    if proc.returncode != 0 or not json_path.is_file():
        raise AudioError(
            f"Rhubarb failed: {proc.stderr.strip() or proc.stdout.strip()}"
        )
    payload = json.loads(json_path.read_text(encoding="utf-8"))
    if "mouthCues" not in payload:
        raise AudioError(f"Rhubarb JSON missing mouthCues: {json_path}")
    return payload


def generate_shot_audio(
    *,
    text: str,
    voice_id: str,
    assets_dir: Path,
    wav_path: Path,
    lipsync_path: Path,
) -> float:
    model = voice_model_path(assets_dir, voice_id)
    synthesize_wav(text, model, wav_path)
    run_rhubarb(wav_path, lipsync_path, dialogue=text)
    return wav_duration_sec(wav_path)
