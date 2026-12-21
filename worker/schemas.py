"""Pydantic models for the storyboard.json contract."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field, field_validator, model_validator

CameraPreset = Literal[
    "WIDE_ESTABLISHING",
    "CLOSEUP_A",
    "CLOSEUP_B",
    "OVER_SHOULDER_A",
]

AnimationClip = Literal[
    "idle_neutral",
    "idle_sip_coffee",
    "talk_gesture_01",
    "point_accuse",
    "walk_forward",
]

Emotion = Literal["neutral", "happy", "angry", "surprised", "annoyed"]

ALLOWED_SETS = {"office_breakroom"}
ALLOWED_RIGS = {"stylized_female_01", "stylized_male_01"}
ALLOWED_VOICES = {"en_US-amy-medium", "en_US-ryan-medium"}
ALLOWED_MARKERS = {"MARKER_A", "MARKER_B", "MARKER_C"}


class CastMember(BaseModel):
    character_id: str = Field(min_length=1, max_length=64)
    rig_asset: str
    voice_id: str
    spawn_marker: str

    @field_validator("rig_asset")
    @classmethod
    def rig_known(cls, value: str) -> str:
        if value not in ALLOWED_RIGS:
            raise ValueError(f"unknown rig_asset: {value}")
        return value

    @field_validator("voice_id")
    @classmethod
    def voice_known(cls, value: str) -> str:
        if value not in ALLOWED_VOICES:
            raise ValueError(f"unknown voice_id: {value}")
        return value

    @field_validator("spawn_marker")
    @classmethod
    def marker_known(cls, value: str) -> str:
        if value not in ALLOWED_MARKERS:
            raise ValueError(f"unknown spawn_marker: {value}")
        return value


class Action(BaseModel):
    character_id: str
    animation_clip: AnimationClip
    emotion: Emotion = "neutral"
    look_at: str | None = None


class Dialogue(BaseModel):
    speaker_id: str
    text: str = Field(min_length=1, max_length=500)
    pause_after_sec: float = Field(default=0.3, ge=0, le=3)


class Shot(BaseModel):
    shot_id: int = Field(ge=1)
    camera_preset: CameraPreset
    focus_character: str
    actions: list[Action] = Field(default_factory=list)
    dialogue: Dialogue | None = None
    duration_sec: float | None = Field(default=None, ge=0.4, le=12)


class Storyboard(BaseModel):
    title: str = Field(min_length=1, max_length=120)
    set_id: str
    fps: int = Field(default=24, ge=12, le=30)
    resolution: tuple[int, int] = (1920, 1080)
    cast: list[CastMember] = Field(min_length=1, max_length=3)
    shots: list[Shot] = Field(min_length=1, max_length=24)

    @field_validator("set_id")
    @classmethod
    def set_known(cls, value: str) -> str:
        if value not in ALLOWED_SETS:
            raise ValueError(f"unknown set_id: {value}")
        return value

    @field_validator("resolution")
    @classmethod
    def resolution_1080p(cls, value: tuple[int, int]) -> tuple[int, int]:
        if tuple(value) != (1920, 1080):
            raise ValueError("resolution must be 1920x1080")
        return (1920, 1080)

    @model_validator(mode="after")
    def references_exist(self) -> Storyboard:
        ids = [member.character_id for member in self.cast]
        if len(ids) != len(set(ids)):
            raise ValueError("character_id values must be unique")
        known = set(ids)
        markers = [member.spawn_marker for member in self.cast]
        if len(markers) != len(set(markers)):
            raise ValueError("spawn_marker values must be unique")
        shot_ids = [shot.shot_id for shot in self.shots]
        if len(shot_ids) != len(set(shot_ids)):
            raise ValueError("shot_id values must be unique")
        for shot in self.shots:
            if shot.focus_character not in known:
                raise ValueError(f"shot {shot.shot_id} focus_character is not in the cast")
            for action in shot.actions:
                if action.character_id not in known:
                    raise ValueError(
                        f"shot {shot.shot_id} action character_id is not in the cast"
                    )
                if action.look_at and action.look_at not in known and action.look_at != "camera":
                    raise ValueError(f"shot {shot.shot_id} look_at is not in the cast")
            if shot.dialogue and shot.dialogue.speaker_id not in known:
                raise ValueError(f"shot {shot.shot_id} speaker_id is not in the cast")
            if shot.dialogue is None and shot.duration_sec is None:
                raise ValueError(
                    f"shot {shot.shot_id} needs dialogue or duration_sec"
                )
        return self


def load_storyboard(path: str) -> Storyboard:
    import json
    from pathlib import Path

    payload = json.loads(Path(path).read_text(encoding="utf-8"))
    return Storyboard.model_validate(payload)
