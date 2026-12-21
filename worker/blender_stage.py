"""Stage a storyboard inside Blender and render EEVEE PNG frames.

Invoked as:
  blender -b set.blend --python blender_stage.py -- --job job_config.json --out frames/
"""

from __future__ import annotations

import json
import math
import os
import sys
from pathlib import Path

import bpy
from mathutils import Vector


MOUTH_KEYS = [f"mouth_{letter}" for letter in "ABCDEFGHX"]
EMOTION_KEYS = {
    "neutral": "emo_neutral",
    "happy": "emo_happy",
    "angry": "emo_angry",
    "surprised": "emo_surprised",
    "annoyed": "emo_annoyed",
}


def argv_after_dash() -> list[str]:
    if "--" not in sys.argv:
        raise SystemExit("blender_stage.py expects arguments after --")
    return sys.argv[sys.argv.index("--") + 1 :]


def parse_args() -> tuple[Path, Path, Path | None]:
    args = argv_after_dash()
    job = Path(args[args.index("--job") + 1])
    out = Path(args[args.index("--out") + 1])
    blend = None
    if "--blend" in args:
        blend = Path(args[args.index("--blend") + 1])
    return job, out, blend


def assert_gpu_context(allow_software: bool) -> str:
    import gpu

    if hasattr(gpu, "init"):
        try:
            gpu.init()
        except Exception:
            pass
    renderer = gpu.platform.renderer_get()
    vendor = gpu.platform.vendor_get()
    print(f"GPU_RENDERER={renderer}")
    print(f"GPU_VENDOR={vendor}")
    software = any(token in renderer.lower() for token in ("llvmpipe", "softpipe", "swrast"))
    nvidia = "nvidia" in vendor.lower() or "nvidia" in renderer.lower()
    if software and not allow_software:
        raise SystemExit(
            f"EEVEE fell back to a software renderer ({renderer} / {vendor}); refusing to continue"
        )
    if not allow_software and not nvidia:
        raise SystemExit(
            f"EEVEE is not using an NVIDIA EGL context ({renderer} / {vendor})"
        )
    return renderer


def append_collection(blend_path: Path, collection_name: str) -> bpy.types.Collection:
    before = set(bpy.data.collections)
    directory = str(blend_path) + "/Collection/"
    bpy.ops.wm.append(
        directory=directory,
        filename=collection_name,
        link=False,
        autoselect=False,
    )
    created = [coll for coll in bpy.data.collections if coll not in before]
    for coll in created:
        if coll.name.startswith(collection_name):
            return coll
    existing = bpy.data.collections.get(collection_name)
    if existing:
        return existing
    raise RuntimeError(f"failed to append {collection_name} from {blend_path}")


def append_actions(blend_path: Path) -> None:
    with bpy.data.libraries.load(str(blend_path), link=False) as (src, dst):
        dst.actions = list(src.actions)


def world_head(arm) -> Vector:
    bone = arm.pose.bones.get("head")
    if bone is None:
        return arm.matrix_world.translation + Vector((0, 0, 1.5))
    return arm.matrix_world @ bone.head


def find_armature(collection: bpy.types.Collection):
    for obj in collection.all_objects:
        if obj.type == "ARMATURE":
            return obj
    raise RuntimeError(f"no armature in {collection.name}")


def face_meshes(collection: bpy.types.Collection):
    meshes = []
    for obj in collection.all_objects:
        if obj.type == "MESH" and obj.data.shape_keys:
            names = {kb.name for kb in obj.data.shape_keys.key_blocks}
            if "mouth_A" in names:
                meshes.append(obj)
    if not meshes:
        raise RuntimeError(f"no lip-sync meshes in {collection.name}")
    return meshes


def iter_fcurves(action):
    if action is None:
        return
    if hasattr(action, "fcurves"):
        yield from action.fcurves
        return
    for layer in getattr(action, "layers", []):
        for strip in layer.strips:
            for bag in getattr(strip, "channelbags", []):
                yield from bag.fcurves


def set_shape(mesh, name: str, value: float, frame: int, interpolation: str = "LINEAR") -> None:
    keys = mesh.data.shape_keys
    block = keys.key_blocks.get(name)
    if block is None:
        return
    block.value = value
    block.keyframe_insert("value", frame=frame)
    action = keys.animation_data.action if keys.animation_data else None
    target = f'key_blocks["{name}"].value'
    for curve in iter_fcurves(action):
        if curve.data_path == target:
            for point in curve.keyframe_points:
                if int(round(point.co.x)) == frame:
                    point.interpolation = interpolation


def clear_mouth(meshes, frame: int) -> None:
    for mesh in meshes:
        for name in MOUTH_KEYS:
            set_shape(mesh, name, 0.0, frame, "CONSTANT")


def apply_lipsync(meshes, cues: list[dict], shot_start: int, fps: int, shot_end: int) -> None:
    clear_mouth(meshes, shot_start)
    for cue in cues:
        letter = str(cue.get("value", "X")).upper()
        if letter not in "ABCDEFGHX":
            letter = "X"
        frame = shot_start + int(round(float(cue["start"]) * fps))
        frame = max(shot_start, min(frame, shot_end))
        clear_mouth(meshes, frame)
        for mesh in meshes:
            set_shape(mesh, f"mouth_{letter}", 1.0, frame, "CONSTANT")
    clear_mouth(meshes, shot_end)
    for mesh in meshes:
        set_shape(mesh, "mouth_X", 1.0, shot_end, "CONSTANT")


def apply_emotion(meshes, emotion: str, start: int, end: int) -> None:
    key = EMOTION_KEYS.get(emotion, "emo_neutral")
    ease = 4
    for mesh in meshes:
        for name in EMOTION_KEYS.values():
            set_shape(mesh, name, 0.0, start, "BEZIER")
        set_shape(mesh, key, 0.0, start, "BEZIER")
        set_shape(mesh, key, 1.0, min(start + ease, end), "BEZIER")
        set_shape(mesh, key, 1.0, max(end - ease, start), "BEZIER")
        set_shape(mesh, key, 0.0, end, "BEZIER")


def push_clip(arm, clip: str, start: int, end: int) -> None:
    action = bpy.data.actions.get(clip)
    if action is None:
        action = bpy.data.actions.get("idle_neutral")
    if action is None:
        raise RuntimeError(f"missing action clip {clip}")
    if arm.animation_data is None:
        arm.animation_data_create()
    arm.animation_data.action = None
    track = arm.animation_data.nla_tracks.new()
    track.name = f"{clip}_{start}"
    strip = track.strips.new(clip, start, action)
    strip.frame_end = end
    strip.extrapolation = "HOLD"
    length = max(1.0, action.frame_range[1] - action.frame_range[0])
    strip.repeat = max(1.0, (end - start) / length)
    strip.blend_type = "REPLACE"


def look_at_character(anchor, arm, target_arm, frame: int) -> None:
    if anchor is None or target_arm is None:
        return
    src = world_head(arm)
    dst = world_head(target_arm)
    direction = dst - src
    if direction.length < 1e-4:
        return
    # Turn the whole character toward the other speaker. Head-bone axes made
    # direct head rotation tip the face sideways.
    yaw = math.atan2(direction.x, -direction.y)
    # Keep most of the face toward camera; a full turn would hide the mouth.
    anchor.rotation_euler = (0.0, 0.0, max(-0.22, min(0.22, yaw)))
    anchor.keyframe_insert("rotation_euler", frame=frame)


def configure_render(scene, job: dict, out_dir: Path) -> None:
    width, height = job["storyboard"]["resolution"]
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = int(width)
    scene.render.resolution_y = int(height)
    scene.render.resolution_percentage = 100
    scene.render.fps = int(job["storyboard"]["fps"])
    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = str(out_dir / "frame_")
    scene.render.use_file_extension = True
    scene.frame_start = int(job["frame_start"])
    scene.frame_end = int(job["frame_end"])
    samples = int(os.environ.get("EEVEE_SAMPLES", job.get("eevee_samples", 8)))
    scene.eevee.taa_render_samples = samples
    scene.eevee.use_raytracing = False
    scene.eevee.use_fast_gi = False
    scene.eevee.use_shadows = True


def stage(job: dict) -> None:
    storyboard = job["storyboard"]
    assets = Path(job["assets_dir"])
    cast_runtime = {}

    for member in storyboard["cast"]:
        blend = assets / "characters" / f"{member['rig_asset']}.blend"
        if not blend.is_file():
            raise RuntimeError(f"missing character asset {blend}")
        append_actions(blend)
        collection = append_collection(blend, "CHARACTER_ROOT")
        collection.name = f"CHAR_{member['character_id']}"
        if collection.name not in bpy.context.scene.collection.children:
            bpy.context.scene.collection.children.link(collection)
        anchor = None
        for obj in collection.all_objects:
            if obj.name.startswith("CHARACTER_ROOT") and obj.type == "EMPTY":
                anchor = obj
                break
        marker = bpy.data.objects.get(member["spawn_marker"])
        if marker is None or anchor is None:
            raise RuntimeError(f"missing marker or root for {member['character_id']}")
        anchor.location = marker.location.copy()
        # Rest pose faces the camera so dialogue and lip sync stay readable.
        anchor.rotation_euler = (0, 0, 0)
        arm = find_armature(collection)
        cast_runtime[member["character_id"]] = {
            "collection": collection,
            "armature": arm,
            "meshes": face_meshes(collection),
            "anchor": anchor,
        }

    scene = bpy.context.scene
    shots_by_id = {shot["shot_id"]: shot for shot in storyboard["shots"]}
    for timed in job["shots"]:
        shot = shots_by_id[timed["shot_id"]]
        start = int(timed["start_frame"])
        end = int(timed["end_frame"])
        cam_name = f"CAM_{shot['camera_preset']}"
        camera = bpy.data.objects.get(cam_name)
        if camera is None:
            focus = cast_runtime[shot["focus_character"]]["armature"]
            camera = scene.camera
            if camera:
                head = world_head(focus)
                camera.location = head + Vector((0, -1.4, 0.05))
                camera.rotation_euler = (head - camera.location).to_track_quat("-Z", "Y").to_euler()
        marker = scene.timeline_markers.new(f"SHOT_{shot['shot_id']}", frame=start)
        marker.camera = camera
        if start == job["frame_start"]:
            scene.camera = camera

        actions = {action["character_id"]: action for action in shot.get("actions", [])}
        speaker = shot["dialogue"]["speaker_id"] if shot.get("dialogue") else None
        cues = []
        lipsync_path = timed.get("lipsync_path")
        if lipsync_path and Path(lipsync_path).is_file():
            cues = json.loads(Path(lipsync_path).read_text(encoding="utf-8")).get("mouthCues", [])

        for character_id, runtime in cast_runtime.items():
            action = actions.get(character_id, {
                "animation_clip": "idle_neutral",
                "emotion": "neutral",
                "look_at": None,
            })
            push_clip(runtime["armature"], action.get("animation_clip", "idle_neutral"), start, end)
            apply_emotion(runtime["meshes"], action.get("emotion", "neutral"), start, end)
            target_id = action.get("look_at")
            target_arm = cast_runtime[target_id]["armature"] if target_id in cast_runtime else None
            look_at_character(runtime["anchor"], runtime["armature"], target_arm, start)
            look_at_character(runtime["anchor"], runtime["armature"], target_arm, end)
            if character_id == speaker and cues:
                apply_lipsync(runtime["meshes"], cues, start, storyboard["fps"], end)
            else:
                apply_lipsync(runtime["meshes"], [{"start": 0, "value": "X"}], start, storyboard["fps"], end)


def main() -> None:
    job_path, out_dir, blend_out = parse_args()
    job = json.loads(job_path.read_text(encoding="utf-8"))
    out_dir.mkdir(parents=True, exist_ok=True)
    allow_software = bool(job.get("allow_software_gl")) or os.environ.get("ALLOW_SOFTWARE_GL") == "1"
    assert_gpu_context(allow_software)
    configure_render(bpy.context.scene, job, out_dir)
    stage(job)
    bpy.ops.render.render(animation=True)
    if blend_out:
        blend_out.parent.mkdir(parents=True, exist_ok=True)
        bpy.ops.wm.save_as_mainfile(filepath=str(blend_out), copy=True)
    print("STAGE_OK")


if __name__ == "__main__":
    main()
