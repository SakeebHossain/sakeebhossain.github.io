"""Generate the deterministic set and character .blend assets.

Run with:
  blender -b --python worker/build_assets.py -- --out assets
"""

from __future__ import annotations

import math
import sys
from pathlib import Path

import bpy
from mathutils import Euler, Vector


MOUTH_KEYS = [f"mouth_{letter}" for letter in "ABCDEFGHX"]
EMOTION_KEYS = [
    "emo_neutral",
    "emo_happy",
    "emo_angry",
    "emo_surprised",
    "emo_annoyed",
]
CLIPS = [
    "idle_neutral",
    "idle_sip_coffee",
    "talk_gesture_01",
    "point_accuse",
    "walk_forward",
]


def argv_after_dash() -> list[str]:
    if "--" in sys.argv:
        return sys.argv[sys.argv.index("--") + 1 :]
    return []


def parse_out() -> Path:
    args = argv_after_dash()
    out = Path("assets")
    if "--out" in args:
        out = Path(args[args.index("--out") + 1])
    return out.resolve()


def reset_scene() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = 1920
    scene.render.resolution_y = 1080
    scene.render.fps = 24
    scene.eevee.taa_render_samples = 8
    scene.eevee.use_raytracing = False
    scene.eevee.use_fast_gi = False
    if scene.world is None:
        scene.world = bpy.data.worlds.new("World")
    scene.world.use_nodes = True


def material(name: str, color: tuple[float, float, float], roughness: float = 0.55):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    return mat


def link_object(obj, collection) -> None:
    collection.objects.link(obj)
    if obj.name not in bpy.context.scene.collection.objects and collection != bpy.context.scene.collection:
        # Objects live in their collection; the scene collection links child collections.
        pass


def add_mesh(name: str, collection, mat) -> bpy.types.Object:
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    collection.objects.link(obj)
    if mat:
        obj.data.materials.append(mat)
    return obj


def cube(name, collection, mat, location, scale) -> bpy.types.Object:
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=location)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    # Move from the scene collection into the target collection.
    for coll in list(obj.users_collection):
        coll.objects.unlink(obj)
    collection.objects.link(obj)
    if mat and obj.data.materials:
        obj.data.materials[0] = mat
    elif mat:
        obj.data.materials.append(mat)
    return obj


def uv_sphere(name, collection, mat, location, radius, segments=16, rings=10):
    bpy.ops.mesh.primitive_uv_sphere_add(
        segments=segments, ring_count=rings, radius=radius, location=location
    )
    obj = bpy.context.active_object
    obj.name = name
    for coll in list(obj.users_collection):
        coll.objects.unlink(obj)
    collection.objects.link(obj)
    if mat:
        obj.data.materials.append(mat)
    return obj


def empty(name, collection, location, size=0.25) -> bpy.types.Object:
    obj = bpy.data.objects.new(name, None)
    obj.empty_display_type = "PLAIN_AXES"
    obj.empty_display_size = size
    obj.location = location
    collection.objects.link(obj)
    return obj


def camera(name, collection, location, look_at) -> bpy.types.Object:
    data = bpy.data.cameras.new(name)
    data.lens = 35
    obj = bpy.data.objects.new(name, data)
    obj.location = location
    direction = Vector(look_at) - Vector(location)
    obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    collection.objects.link(obj)
    return obj


def area_light(name, collection, location, energy, size=2.0):
    data = bpy.data.lights.new(name, type="AREA")
    data.energy = energy
    data.size = size
    obj = bpy.data.objects.new(name, data)
    obj.location = location
    obj.rotation_euler = Euler((math.radians(25), 0, 0))
    collection.objects.link(obj)
    return obj


def build_set(path: Path) -> None:
    reset_scene()
    scene = bpy.context.scene
    root = bpy.data.collections.new("SET_ROOT")
    scene.collection.children.link(root)

    floor_mat = material("Floor", (0.42, 0.36, 0.30), 0.7)
    wall_mat = material("Wall", (0.78, 0.74, 0.68), 0.85)
    wood_mat = material("Wood", (0.36, 0.22, 0.12), 0.5)
    metal_mat = material("Metal", (0.55, 0.57, 0.60), 0.3)
    dark_mat = material("Dark", (0.08, 0.08, 0.09), 0.4)
    accent_mat = material("Accent", (0.18, 0.42, 0.55), 0.45)

    cube("Floor", root, floor_mat, (0, 0, -0.05), (8, 6, 0.1))
    cube("WallBack", root, wall_mat, (0, 2.6, 1.6), (8, 0.12, 3.2))
    cube("WallLeft", root, wall_mat, (-3.9, 0, 1.6), (0.12, 5.2, 3.2))
    cube("WallRight", root, wall_mat, (3.9, 0, 1.6), (0.12, 5.2, 3.2))
    cube("Counter", root, wood_mat, (0, 2.15, 0.5), (2.4, 0.7, 1.0))
    cube("CoffeeMachine", root, metal_mat, (-0.55, 2.15, 1.2), (0.35, 0.32, 0.4))
    cube("Pot", root, dark_mat, (-0.55, 2.05, 1.05), (0.16, 0.16, 0.18))
    cube("Table", root, wood_mat, (0, 0.15, 0.38), (1.4, 0.8, 0.08))
    cube("TableLeg", root, wood_mat, (0, 0.15, 0.18), (0.12, 0.12, 0.36))
    cube("Window", root, accent_mat, (2.4, 2.52, 1.8), (1.4, 0.04, 1.0))

    empty("MARKER_A", root, (-0.85, -0.15, 0.0))
    empty("MARKER_B", root, (0.85, -0.15, 0.0))
    empty("MARKER_C", root, (0.0, -1.3, 0.0))

    camera("CAM_WIDE_ESTABLISHING", root, (0.0, -3.6, 1.55), (0.0, 0.1, 1.05))
    camera("CAM_CLOSEUP_A", root, (-0.85, -1.7, 1.56), (-0.85, -0.15, 1.54))
    camera("CAM_CLOSEUP_B", root, (0.85, -1.7, 1.56), (0.85, -0.15, 1.54))
    camera("CAM_OVER_SHOULDER_A", root, (-1.45, -1.45, 1.55), (0.65, -0.1, 1.42))

    area_light("KeyLight", root, (1.6, -2.2, 3.2), 450, 2.4)
    area_light("FillLight", root, (-2.2, -1.4, 2.6), 180, 2.8)
    area_light("RimLight", root, (0.0, 2.0, 3.0), 220, 1.8)

    world = scene.world
    bg = world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (0.62, 0.70, 0.78, 1.0)
    bg.inputs["Strength"].default_value = 0.35

    scene.camera = bpy.data.objects["CAM_WIDE_ESTABLISHING"]
    path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(path))


def ensure_shape_keys(obj) -> None:
    if obj.data.shape_keys is None:
        obj.shape_key_add(name="Basis", from_mix=False)
    existing = {kb.name for kb in obj.data.shape_keys.key_blocks}
    for name in MOUTH_KEYS + EMOTION_KEYS:
        if name not in existing:
            obj.shape_key_add(name=name, from_mix=False)


def deform_mouth(obj, key_name: str, delta_fn) -> None:
    key = obj.data.shape_keys.key_blocks[key_name]
    basis = obj.data.shape_keys.key_blocks["Basis"]
    for index, point in enumerate(basis.data):
        key.data[index].co = delta_fn(point.co.copy())


def build_face(collection, skin, lip) -> bpy.types.Object:
    head = uv_sphere("FACE", collection, skin, (0, 0, 1.52), 0.16, segments=20, rings=12)
    # Flatten slightly and mark mouth vertices by moving a front patch in shape keys later.
    ensure_shape_keys(head)

    def mouth_band(co: Vector) -> bool:
        return co.y < -0.08 and -0.06 < co.z < 0.05 and abs(co.x) < 0.09

    def apply(name, fn):
        def wrapped(co: Vector) -> Vector:
            if mouth_band(co) or (name.startswith("emo_") and co.z > 0.04):
                return fn(co)
            return co

        deform_mouth(head, name, wrapped)

    apply("mouth_X", lambda co: co)
    apply("mouth_A", lambda co: Vector((co.x * 0.92, co.y + 0.012, co.z)))
    apply(
        "mouth_B",
        lambda co: Vector((co.x * 1.02, co.y - 0.004, co.z - (0.012 if co.z < 0 else -0.004))),
    )
    apply(
        "mouth_C",
        lambda co: Vector((co.x * 1.08, co.y - 0.01, co.z + (-0.028 if co.z < 0.0 else 0.012))),
    )
    apply(
        "mouth_D",
        lambda co: Vector((co.x * 1.12, co.y - 0.016, co.z + (-0.045 if co.z < 0.0 else 0.02))),
    )
    apply(
        "mouth_E",
        lambda co: Vector((co.x * 0.78, co.y - 0.02, co.z + (-0.02 if co.z < 0 else 0.01))),
    )
    apply(
        "mouth_F",
        lambda co: Vector((co.x * 0.62, co.y - 0.03, co.z * 0.7)),
    )
    apply(
        "mouth_G",
        lambda co: Vector((co.x, co.y - 0.006, co.z + (-0.01 if co.z < 0 else 0.008))),
    )
    apply(
        "mouth_H",
        lambda co: Vector((co.x * 1.04, co.y - 0.012, co.z - 0.008)),
    )

    def happy(co: Vector) -> Vector:
        if mouth_band(co):
            return Vector((co.x * 1.15, co.y, co.z + abs(co.x) * 0.25))
        return co

    def angry(co: Vector) -> Vector:
        if co.z > 0.06 and co.y < -0.04:
            return Vector((co.x, co.y, co.z - 0.02))
        if mouth_band(co):
            return Vector((co.x * 0.9, co.y, co.z - 0.01))
        return co

    def surprised(co: Vector) -> Vector:
        if mouth_band(co):
            return Vector((co.x * 0.7, co.y - 0.02, co.z + (-0.04 if co.z < 0 else 0.025)))
        if co.z > 0.05:
            return Vector((co.x, co.y, co.z + 0.015))
        return co

    def annoyed(co: Vector) -> Vector:
        if mouth_band(co):
            side = 0.012 if co.x > 0 else -0.004
            return Vector((co.x, co.y, co.z + side))
        if co.z > 0.06 and co.x > 0.02:
            return Vector((co.x, co.y, co.z - 0.018))
        return co

    apply("emo_neutral", lambda co: co)
    apply("emo_happy", happy)
    apply("emo_angry", angry)
    apply("emo_surprised", surprised)
    apply("emo_annoyed", annoyed)

    # Eyes and a visible mouth plate so lip shapes read on camera.
    eye_mat = material("Eye", (0.05, 0.05, 0.06), 0.3)
    uv_sphere("Eye_L", collection, eye_mat, (-0.055, -0.175, 1.565), 0.028, 10, 8)
    uv_sphere("Eye_R", collection, eye_mat, (0.055, -0.175, 1.565), 0.028, 10, 8)
    # Sit just in front of the head sphere so visemes stay visible to camera.
    mouth = cube("MouthPlate", collection, lip, (0, -0.175, 1.455), (0.09, 0.025, 0.028))
    ensure_shape_keys(mouth)

    def plate(name, scale_x, scale_z, shift_z=0.0, shift_y=0.0):
        key = mouth.data.shape_keys.key_blocks[name]
        basis = mouth.data.shape_keys.key_blocks["Basis"]
        for index, point in enumerate(basis.data):
            co = point.co.copy()
            co.x *= scale_x
            co.z = co.z * scale_z + shift_z
            co.y += shift_y
            key.data[index].co = co

    plate("mouth_X", 1.0, 0.35)
    plate("mouth_A", 0.95, 0.15)
    plate("mouth_B", 1.05, 0.55)
    plate("mouth_C", 1.2, 1.8)
    plate("mouth_D", 1.35, 3.2)
    plate("mouth_E", 0.75, 1.4)
    plate("mouth_F", 0.55, 1.1, shift_y=-0.01)
    plate("mouth_G", 1.05, 0.7, shift_z=-0.006)
    plate("mouth_H", 1.0, 1.0, shift_z=-0.01)
    plate("emo_neutral", 1.0, 1.0)
    plate("emo_happy", 1.25, 0.7, shift_z=0.008)
    plate("emo_angry", 0.9, 0.45, shift_z=-0.006)
    plate("emo_surprised", 0.7, 1.8)
    plate("emo_annoyed", 1.05, 0.5, shift_z=-0.004)
    return head


def add_bone(arm, name, head, tail, parent=None):
    bone = arm.edit_bones.new(name)
    bone.head = head
    bone.tail = tail
    if parent:
        bone.parent = arm.edit_bones[parent]
    return bone


def build_armature(collection) -> bpy.types.Object:
    arm_data = bpy.data.armatures.new("RIG")
    arm = bpy.data.objects.new("RIG", arm_data)
    collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="EDIT")
    add_bone(arm_data, "root", (0, 0, 0), (0, 0, 0.15))
    add_bone(arm_data, "spine", (0, 0, 0.9), (0, 0, 1.25), "root")
    add_bone(arm_data, "neck", (0, 0, 1.25), (0, 0, 1.38), "spine")
    add_bone(arm_data, "head", (0, 0, 1.38), (0, 0, 1.62), "neck")
    add_bone(arm_data, "upper_arm.L", (0.18, 0, 1.28), (0.38, 0, 1.05), "spine")
    add_bone(arm_data, "forearm.L", (0.38, 0, 1.05), (0.48, -0.05, 0.85), "upper_arm.L")
    add_bone(arm_data, "upper_arm.R", (-0.18, 0, 1.28), (-0.38, 0, 1.05), "spine")
    add_bone(arm_data, "forearm.R", (-0.38, 0, 1.05), (-0.48, -0.05, 0.85), "upper_arm.R")
    add_bone(arm_data, "thigh.L", (0.09, 0, 0.9), (0.1, 0, 0.48), "root")
    add_bone(arm_data, "shin.L", (0.1, 0, 0.48), (0.1, 0, 0.08), "thigh.L")
    add_bone(arm_data, "thigh.R", (-0.09, 0, 0.9), (-0.1, 0, 0.48), "root")
    add_bone(arm_data, "shin.R", (-0.1, 0, 0.48), (-0.1, 0, 0.08), "thigh.R")
    bpy.ops.object.mode_set(mode="OBJECT")
    return arm


def parent_to_bone(obj, arm, bone_name: str) -> None:
    # Bone parenting moves the child onto the bone tail. Restore the rest pose afterwards
    # so the mesh stays where it was modeled and still follows the bone.
    world = obj.matrix_world.copy()
    obj.parent = arm
    obj.parent_type = "BONE"
    obj.parent_bone = bone_name
    obj.matrix_world = world


def key_pose(arm, frame, bone, rotation=None, location=None):
    pb = arm.pose.bones[bone]
    pb.rotation_mode = "XYZ"
    if rotation is not None:
        pb.rotation_euler = rotation
        pb.keyframe_insert("rotation_euler", frame=frame)
    if location is not None:
        pb.location = location
        pb.keyframe_insert("location", frame=frame)


def make_action(arm, name: str) -> None:
    action = bpy.data.actions.new(name)
    action.use_fake_user = True
    if arm.animation_data is None:
        arm.animation_data_create()
    arm.animation_data.action = action
    # Clear pose
    for pb in arm.pose.bones:
        pb.rotation_mode = "XYZ"
        pb.rotation_euler = (0, 0, 0)
        pb.location = (0, 0, 0)

    if name == "idle_neutral":
        key_pose(arm, 1, "spine", rotation=(0, 0, 0))
        key_pose(arm, 12, "spine", rotation=(math.radians(2), 0, 0))
        key_pose(arm, 24, "spine", rotation=(0, 0, 0))
    elif name == "idle_sip_coffee":
        key_pose(arm, 1, "upper_arm.R", rotation=(0, 0, 0))
        key_pose(arm, 1, "forearm.R", rotation=(0, 0, 0))
        key_pose(arm, 10, "upper_arm.R", rotation=(math.radians(-70), 0, math.radians(-20)))
        key_pose(arm, 10, "forearm.R", rotation=(math.radians(-50), 0, 0))
        key_pose(arm, 18, "upper_arm.R", rotation=(math.radians(-80), 0, math.radians(-10)))
        key_pose(arm, 26, "upper_arm.R", rotation=(0, 0, 0))
        key_pose(arm, 26, "forearm.R", rotation=(0, 0, 0))
    elif name == "talk_gesture_01":
        key_pose(arm, 1, "upper_arm.L", rotation=(0, 0, 0))
        key_pose(arm, 8, "upper_arm.L", rotation=(math.radians(-35), 0, math.radians(25)))
        key_pose(arm, 16, "upper_arm.L", rotation=(math.radians(-10), 0, math.radians(8)))
        key_pose(arm, 24, "upper_arm.L", rotation=(0, 0, 0))
    elif name == "point_accuse":
        key_pose(arm, 1, "upper_arm.R", rotation=(0, 0, 0))
        key_pose(arm, 8, "upper_arm.R", rotation=(math.radians(-85), 0, math.radians(-15)))
        key_pose(arm, 20, "upper_arm.R", rotation=(math.radians(-85), 0, math.radians(-15)))
        key_pose(arm, 28, "upper_arm.R", rotation=(0, 0, 0))
    elif name == "walk_forward":
        key_pose(arm, 1, "root", location=(0, 0, 0))
        key_pose(arm, 1, "thigh.L", rotation=(math.radians(18), 0, 0))
        key_pose(arm, 1, "thigh.R", rotation=(math.radians(-18), 0, 0))
        key_pose(arm, 12, "root", location=(0, -0.35, 0))
        key_pose(arm, 12, "thigh.L", rotation=(math.radians(-18), 0, 0))
        key_pose(arm, 12, "thigh.R", rotation=(math.radians(18), 0, 0))
        key_pose(arm, 24, "root", location=(0, -0.7, 0))
        key_pose(arm, 24, "thigh.L", rotation=(math.radians(18), 0, 0))
        key_pose(arm, 24, "thigh.R", rotation=(math.radians(-18), 0, 0))

    arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.location = (0, 0, 0)
        pb.rotation_euler = (0, 0, 0)
        pb.scale = (1, 1, 1)


def build_character(path: Path, kind: str) -> None:
    reset_scene()
    scene = bpy.context.scene
    root = bpy.data.collections.new("CHARACTER_ROOT")
    scene.collection.children.link(root)

    if kind == "stylized_female_01":
        skin = material("Skin", (0.76, 0.55, 0.42), 0.6)
        shirt = material("Shirt", (0.15, 0.42, 0.48), 0.55)
        pants = material("Pants", (0.18, 0.18, 0.22), 0.6)
        hair_mat = material("Hair", (0.12, 0.07, 0.05), 0.7)
        lip = material("Lip", (0.55, 0.22, 0.24), 0.45)
        hair_scale = (0.18, 0.17, 0.1)
    else:
        skin = material("Skin", (0.55, 0.38, 0.28), 0.6)
        shirt = material("Shirt", (0.22, 0.28, 0.48), 0.55)
        pants = material("Pants", (0.16, 0.16, 0.18), 0.6)
        hair_mat = material("Hair", (0.08, 0.06, 0.05), 0.7)
        lip = material("Lip", (0.42, 0.2, 0.18), 0.45)
        hair_scale = (0.17, 0.16, 0.06)

    anchor = empty("CHARACTER_ROOT", root, (0, 0, 0), size=0.4)
    arm = build_armature(root)
    arm.parent = anchor

    torso = cube("Torso", root, shirt, (0, 0, 1.08), (0.34, 0.2, 0.42))
    hips = cube("Hips", root, pants, (0, 0, 0.82), (0.32, 0.18, 0.16))
    arm_l = cube("Arm_L", root, shirt, (0.28, 0, 1.08), (0.1, 0.1, 0.42))
    arm_r = cube("Arm_R", root, shirt, (-0.28, 0, 1.08), (0.1, 0.1, 0.42))
    leg_l = cube("Leg_L", root, pants, (0.1, 0, 0.45), (0.12, 0.12, 0.8))
    leg_r = cube("Leg_R", root, pants, (-0.1, 0, 0.45), (0.12, 0.12, 0.8))
    neck = cube("Neck", root, skin, (0, 0, 1.34), (0.1, 0.1, 0.1))
    hair = cube("Hair", root, hair_mat, (0, 0.01, 1.66), hair_scale)

    face = build_face(root, skin, lip)
    # Mouth plate and eyes were created as siblings; parent the whole head group.
    head_bits = [face, bpy.data.objects["Eye_L"], bpy.data.objects["Eye_R"], bpy.data.objects["MouthPlate"], hair, neck]

    parent_to_bone(torso, arm, "spine")
    parent_to_bone(hips, arm, "root")
    parent_to_bone(arm_l, arm, "upper_arm.L")
    parent_to_bone(arm_r, arm, "upper_arm.R")
    parent_to_bone(leg_l, arm, "thigh.L")
    parent_to_bone(leg_r, arm, "thigh.R")
    for bit in head_bits:
        parent_to_bone(bit, arm, "head")

    for clip in CLIPS:
        make_action(arm, clip)
    if arm.animation_data:
        arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.location = (0, 0, 0)
        pb.rotation_mode = "XYZ"
        pb.rotation_euler = (0, 0, 0)
        pb.scale = (1, 1, 1)
    bpy.context.view_layer.update()

    path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(path))


def main() -> None:
    out = parse_out()
    build_set(out / "sets" / "office_breakroom.blend")
    build_character(out / "characters" / "stylized_female_01.blend", "stylized_female_01")
    build_character(out / "characters" / "stylized_male_01.blend", "stylized_male_01")
    print(f"Wrote assets under {out}")


if __name__ == "__main__":
    main()
