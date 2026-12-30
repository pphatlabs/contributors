"""The podium in public/preview.png, as a 3D scene. To render scripts/podium.webp again, with Blender 4.5:

blender --background --python podium.py -- podium.webp
"""
import math
import os
import random
import sys

import bpy
from mathutils import Vector

out, *rest = sys.argv[sys.argv.index("--") + 1:]
scale = int(rest[0]) if rest else 100
samples = int(rest[1]) if len(rest) > 1 else 256

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
random.seed(7)

STEP, WIDE, DEEP = 1.1, 3, 3
# Name, rank, color of the metal, rows, middle of the column.
PLACES = [("silver", 2, (0.80, 0.84, 0.90), 5, -3.95), ("gold", 1, (1.0, 0.60, 0.16), 7, 0), ("bronze", 3, (0.78, 0.34, 0.15), 4, 3.95)]


def metal(name, color, rough, dark=1.0):
    """Metal with faint wear: a little uneven, as if it had been handled."""
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    nodes, links = material.node_tree.nodes, material.node_tree.links
    shader = nodes["Principled BSDF"]
    shader.inputs["Base Color"].default_value = (*(c * dark for c in color), 1)
    shader.inputs["Metallic"].default_value = 1
    place = nodes.new("ShaderNodeTexCoord")
    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 5
    noise.inputs["Detail"].default_value = 8
    links.new(place.outputs["Object"], noise.inputs["Vector"])
    ramp = nodes.new("ShaderNodeMapRange")
    ramp.inputs["To Min"].default_value = rough * 0.7
    ramp.inputs["To Max"].default_value = rough * 1.5
    links.new(noise.outputs["Fac"], ramp.inputs["Value"])
    links.new(ramp.outputs["Result"], shader.inputs["Roughness"])
    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.025
    links.new(noise.outputs["Fac"], bump.inputs["Height"])
    links.new(bump.outputs["Normal"], shader.inputs["Normal"])
    return material


def box(size, at, material, bevel=0.09):
    bpy.ops.mesh.primitive_cube_add(size=1, location=at)
    thing = bpy.context.object
    thing.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    edge = thing.modifiers.new("edge", "BEVEL")
    edge.width, edge.segments = bevel, 5
    thing.data.materials.append(material)
    bpy.ops.object.shade_smooth()
    return thing


def crown(at, material):
    """A band whose upper edge rises to five points, each with a ball."""
    around, points, radius = 200, 5, 0.92
    verts, faces = [], []
    for i in range(around):
        turn = 2 * math.pi * i / around
        wave = abs(((i * points / around) % 1) - 0.5) * 2
        top = 0.42 + 0.95 * wave ** 1.25
        for r, z in ((radius, 0), (radius * (1 + 0.16 * top), top), (radius * (1 + 0.16 * top) - 0.09, top), (radius - 0.09, 0)):
            verts.append((r * math.cos(turn), r * math.sin(turn), z))
    for i in range(around):
        a, b = i * 4, ((i + 1) % around) * 4
        faces += [(a + j, b + j, b + (j + 1) % 4, a + (j + 1) % 4) for j in range(4)]
    mesh = bpy.data.meshes.new("crown")
    mesh.from_pydata(verts, [], faces)
    thing = bpy.data.objects.new("crown", mesh)
    scene.collection.objects.link(thing)
    mesh.materials.append(material)
    thing.location = at
    turned = math.radians(-90)
    thing.rotation_euler = (0, 0, turned)
    edge = thing.modifiers.new("edge", "BEVEL")
    edge.width, edge.segments, edge.limit_method = 0.02, 3, "ANGLE"
    for i in range(points):
        turn = 2 * math.pi * i / points + turned
        r = radius * (1 + 0.16 * 1.37) - 0.04
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.15, segments=48, ring_count=24, location=(at[0] + r * math.cos(turn), at[1] + r * math.sin(turn), at[2] + 1.45))
        bpy.context.object.data.materials.append(material)
        bpy.ops.object.shade_smooth()
    for z in (0.06, 0.32):
        bpy.ops.mesh.primitive_torus_add(major_radius=radius + 0.02, minor_radius=0.055, major_segments=160, minor_segments=20, location=(at[0], at[1], at[2] + z))
        bpy.context.object.data.materials.append(material)
        bpy.ops.object.shade_smooth()


ink = bpy.data.materials.new("ink")
ink.use_nodes = True
ink.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.012, 0.01, 0.008, 1)
ink.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.7
ink.node_tree.nodes["Principled BSDF"].inputs["Specular IOR Level"].default_value = 0.15
inter = bpy.data.fonts.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../public/fonts/inter-latin-wght-normal.woff2"))

for name, rank, color, rows, middle in PLACES:
    # As in GitHub's calendar, some squares are brighter than others.
    levels = [metal(f"{name}{i}", color, rough, dark) for i, (rough, dark) in enumerate([(0.2, 1), (0.26, 0.5), (0.34, 0.2), (0.42, 0.06)])]
    satin = metal(f"{name}-satin", color, 0.38)
    for x in range(WIDE):
        for y in range(DEEP):
            for z in range(rows):
                level = random.choices(range(4), (5, 3, 2, 1.4))[0]
                box((1, 1, 1), (middle + (x - 1) * STEP, (y - 1) * STEP + random.uniform(-0.035, 0.035), 0.5 + z * STEP), levels[level])
    top = rows * STEP - 0.1
    plate = 1.75
    box((plate, 0.62, plate), (middle, -0.55, top + plate / 2), satin, 0.3)
    # Bold, from copies that overlap, as Blender only takes the font's normal weight.
    for right, up in [(x * 0.045, z * 0.03) for x in (-1, 0, 1) for z in (-1, 0, 1)]:
        bpy.ops.object.text_add(location=(middle + right, -0.55 - 0.33 - 0.002 * (right + up), top + plate / 2 + up), rotation=(math.pi / 2, 0, 0))
        label = bpy.context.object
        label.data.body, label.data.font = str(rank), inter
        label.data.align_x, label.data.align_y = "CENTER", "CENTER"
        label.data.size, label.data.extrude = 1.65, 0.05
        label.data.materials.append(ink)
    if rank == 1:
        crown((middle, -0.55, top + plate + 0.02), levels[0])

# A polished dark floor that fades into the dark.
bpy.ops.mesh.primitive_plane_add(size=400)
floor = bpy.data.materials.new("floor")
floor.use_nodes = True
shader = floor.node_tree.nodes["Principled BSDF"]
shader.inputs["Base Color"].default_value = (0.006, 0.0065, 0.008, 1)
shader.inputs["Roughness"].default_value = 0.2
bpy.context.object.data.materials.append(floor)


def light(at, to, size, power, color):
    data = bpy.data.lights.new("light", "AREA")
    data.shape, data.size, data.size_y = "RECTANGLE", *size
    data.energy, data.color = power, color
    thing = bpy.data.objects.new("light", data)
    thing.location = at
    thing.rotation_euler = (Vector(to) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
    thing.visible_camera = False
    scene.collection.objects.link(thing)


light((-9, -15, 13), (0, 0, 5), (9, 10), 4200, (1, 0.96, 0.9))
light((13, -8, 7), (0, 0, 4), (2.5, 12), 900, (0.62, 0.82, 1))
light((-17, -13, 7), (0, 0, 4), (3, 12), 2300, (0.35, 0.72, 1))
light((3, 11, 15), (0, 0, 5), (12, 4), 1500, (0.6, 0.8, 1))
# From beside the camera, so that the fronts with the numbers are bright.
light((4, -26, 11), (0, 0, 7), (16, 7), 2100, (1, 0.98, 0.95))

world = bpy.data.worlds.new("world")
scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.0022, 0.0026, 0.0036, 1)

# To the left of the podium there is room for the text.
eye = bpy.data.cameras.new("eye")
camera = bpy.data.objects.new("eye", eye)
scene.collection.objects.link(camera)
scene.camera = camera
camera.location = (-7.5, -33, 7.6)
camera.rotation_euler = (Vector((0, 0, 5.3)) - camera.location).to_track_quat("-Z", "Y").to_euler()
eye.lens, eye.sensor_width, eye.shift_x = 40, 36, -0.285
eye.dof.use_dof, eye.dof.focus_distance, eye.dof.aperture_fstop = True, 32.5, 0.9

scene.render.engine = "CYCLES"
scene.cycles.samples = samples
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 8
scene.render.resolution_x, scene.render.resolution_y, scene.render.resolution_percentage = 1200, 630, scale
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.render.image_settings.file_format = "WEBP"
scene.render.image_settings.quality = 95
scene.render.filepath = out
bpy.ops.render.render(write_still=True)
