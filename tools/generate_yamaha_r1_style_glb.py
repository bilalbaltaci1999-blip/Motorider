"""
MOTOR WORLD — procedural R1-style sportbike starter asset.
Run with Blender 4.x:
  blender -b -P tools/generate_yamaha_r1_style_glb.py
Output: assets/motorcycles/yamaha_r1_style.glb

This is an original R1-inspired game asset, not an official Yamaha CAD model.
All parts are generated from Blender primitives; refine against licensed references
before shipping. Blender is free: https://www.blender.org/
"""
import bpy, math, os
from mathutils import Vector

# Reset scene
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
for datablocks in (bpy.data.meshes, bpy.data.curves, bpy.data.materials, bpy.data.cameras, bpy.data.lights):
    pass

OUT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', 'assets', 'motorcycles', 'yamaha_r1_style.glb'))
os.makedirs(os.path.dirname(OUT), exist_ok=True)

def mat(name, color, metallic=0.0, roughness=0.35):
    m=bpy.data.materials.new(name); m.diffuse_color=(*color,1)
    m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=(*color,1)
    p.inputs['Metallic'].default_value=metallic
    p.inputs['Roughness'].default_value=roughness
    return m
paint=mat('Deep Racing Blue Paint',(0.015,0.075,0.42),0.55,0.22)
black=mat('Matte Black Polymer',(0.018,0.022,0.028),0.05,0.42)
rubber=mat('Tire Rubber',(0.012,0.013,0.014),0,0.82)
metal=mat('Brushed Titanium',(0.34,0.38,0.42),0.82,0.26)
darkmetal=mat('Dark Metal',(0.055,0.065,0.075),0.8,0.3)
glass=mat('Smoked Windscreen',(0.025,0.09,0.13),0.25,0.15)
lightmat=mat('LED White',(0.82,0.93,1.0),0.1,0.18)
red=mat('Tail Lamp Red',(0.7,0.012,0.018),0.15,0.22)
gold=mat('Fork Gold',(0.65,0.39,0.09),0.7,0.23)

def finish(obj, name, material, bevel=0):
    obj.name=name
    if material: obj.data.materials.append(material)
    if bevel and obj.type=='MESH':
        mod=obj.modifiers.new('Soft machined edges','BEVEL'); mod.width=bevel; mod.segments=2
        obj.modifiers.new('Weighted corner normals','WEIGHTED_NORMAL')
    return obj

def cube(name, loc, scale, material, bevel=0.04, rot=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o=bpy.context.object; o.dimensions=scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if rot: o.rotation_euler=rot
    return finish(o,name,material,bevel)

def uv(name, loc, scale, material):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, location=loc)
    o=bpy.context.object; o.scale=scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return finish(o,name,material)

def cyl(name, loc, radius, depth, material, axis='Y', vertices=32):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth, location=loc)
    o=bpy.context.object
    if axis=='Y': o.rotation_euler[0]=math.pi/2
    elif axis=='X': o.rotation_euler[1]=math.pi/2
    return finish(o,name,material,0.008)

def beam(name, a, b, radius, material, vertices=12):
    mid=(Vector(a)+Vector(b))/2; d=Vector(b)-Vector(a)
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=d.length, location=mid)
    o=bpy.context.object; o.rotation_mode='QUATERNION'; o.rotation_quaternion=d.to_track_quat('Z','Y')
    return finish(o,name,material,0.006)

def torus(name, loc, major, minor, material):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, major_segments=48, minor_segments=10, location=loc, rotation=(math.pi/2,0,0))
    return finish(bpy.context.object,name,material)

# Coordinates: X = bike length (front is -X), Y = width, Z = height.
# Wheels are independent objects with origins at their axles.
front_x, rear_x, axle_z = -1.12, 1.02, 0.48
for label,x,r in [('Front',front_x,0.34),('Rear',rear_x,0.36)]:
    wheel=cyl('Wheel_'+label,(x,0,axle_z),r,0.16,rubber,'Y',48)
    wheel['part']='wheel'; wheel['radius_m']=r
    torus('TireSidewall_'+label,(x,0.088,axle_z),r*0.88,0.035,rubber)
    torus('TireSidewall_'+label,(x,-0.088,axle_z),r*0.88,0.035,rubber)
    for side in [-1,1]:
        y=side*0.095
        cyl('BrakeDisc_'+label,(x,y,axle_z),r*0.63,0.018,metal,'Y',48)
        cyl('Hub_'+label,(x,y*1.12,axle_z),r*0.18,0.045,darkmetal,'Y',24)
        # Rim ring and ten simple spokes
        torus('Rim_'+label,(x,y*1.05,axle_z),r*0.72,0.018,metal)
        for i in range(10):
            a=2*math.pi*i/10
            beam('Spoke_'+label,(x+math.cos(a)*r*.18,y,axle_z+math.sin(a)*r*.18),
                 (x+math.cos(a)*r*.68,y,axle_z+math.sin(a)*r*.68),0.009,metal,8)

# Frame, swingarm and engine
beam('MainFrame_Left',(-0.62,-0.19,0.88),(0.48,-0.19,0.82),0.055,darkmetal)
beam('MainFrame_Right',(-0.62,0.19,0.88),(0.48,0.19,0.82),0.055,darkmetal)
beam('Swingarm_Left',(0.28,-0.16,0.65),(rear_x, -0.12, axle_z),0.045,metal)
beam('Swingarm_Right',(0.28,0.16,0.65),(rear_x, 0.12, axle_z),0.045,metal)
cube('Engine_Block',(0.05,0,0.72),(0.66,0.43,0.48),darkmetal,0.08)
cube('Engine_Cover_Left',(0.05,-0.23,0.72),(0.34,0.035,0.3),metal,0.06)
cube('Engine_Cover_Right',(0.05,0.23,0.72),(0.34,0.035,0.3),metal,0.06)
# Exhaust can and header pipes
beam('Exhaust_Header_1',(0.0,-0.18,0.62),(0.42,-0.18,0.43),0.035,metal)
beam('Exhaust_Header_2',(0.0,0.18,0.62),(0.42,0.18,0.43),0.035,metal)
beam('Exhaust_Can',(0.25,-0.27,0.49),(0.88,-0.27,0.52),0.075,darkmetal)
cyl('Exhaust_Tip',(0.9,-0.27,0.52),0.055,0.08,metal,'X')

# Front fork legs and handlebar
for y in [-0.13,0.13]:
    beam('Fork_Leg_'+str(y),(front_x+0.02,y,0.55),(-0.72,y,1.28),0.038,gold)
    beam('Fork_Upper_'+str(y),(-0.72,y,1.26),(-0.62,y,1.48),0.047,metal)
beam('Handlebar',(-0.67,-0.36,1.45),(-0.67,0.36,1.45),0.025,darkmetal)
for y in [-0.38,0.38]:
    cyl('Grip_'+str(y),(-0.67,y,1.45),0.032,0.13,black,'Y',20)
beam('Rear_Shock',(0.26,0,0.65),(0.55,0,0.94),0.045,gold)

# Sculptural fairings from overlapping tapered forms
cube('Fuel_Tank',(-0.28,0,1.19),(0.78,0.48,0.39),paint,0.16, (0,-0.08,0))
cube('Upper_Front_Fairing',(-0.78,0,1.13),(0.48,0.68,0.35),paint,0.13,(0,-0.2,0))
cube('Left_Side_Fairing',(-0.38,-0.30,0.91),(0.68,0.13,0.38),paint,0.10,(0,-0.2,0))
cube('Right_Side_Fairing',(-0.38,0.30,0.91),(0.68,0.13,0.38),paint,0.10,(0,-0.2,0))
cube('Lower_Belly_Pan',(-0.02,0,0.53),(0.75,0.42,0.16),black,0.06)
cube('Seat',(0.47,0,1.15),(0.55,0.39,0.16),black,0.07,(0,0.05,0))
cube('Tail_Cowl',(0.82,0,1.24),(0.43,0.42,0.23),paint,0.11,(0,0.15,0))
cube('Windscreen',(-0.94,0,1.42),(0.24,0.34,0.28),glass,0.06,(0,-0.28,0))
cube('Front_LED_Left',(-1.00,-0.19,1.17),(0.10,0.12,0.055),lightmat,0.025,(0,-0.18,0))
cube('Front_LED_Right',(-1.00,0.19,1.17),(0.10,0.12,0.055),lightmat,0.025,(0,-0.18,0))
cube('Tail_Light',(1.04,0,1.26),(0.08,0.18,0.06),red,0.02)
# Foot pegs and mirrors
for side in [-1,1]:
    y=side*0.30
    beam('Footpeg_'+str(side),(0.28,y,0.67),(0.28,side*0.42,0.67),0.025,metal)
    beam('Mirror_Stem_'+str(side),(-0.70,side*0.22,1.40),(-0.77,side*0.34,1.58),0.012,darkmetal)
    uv('Mirror_'+str(side),(-0.77,side*0.36,1.60),(0.10,0.055,0.035),black)
# Small details
for side in [-1,1]:
    cube('Side_Vent_'+str(side),(-0.53,side*0.37,0.92),(0.20,0.025,0.055),black,0.018,(0,-0.2,0))
cube('License_Plate',(1.12,0,0.91),(0.035,0.22,0.13),black,0.012,(0,-0.2,0))

# Add named root; parent all parts while preserving transforms.
bpy.ops.object.empty_add(type='PLAIN_AXES', location=(0,0,0))
root=bpy.context.object; root.name='Yamaha_R1_Style_Root'; root.empty_display_size=0.2
for obj in list(bpy.context.scene.objects):
    if obj != root and obj.parent is None:
        obj.parent=root

# Simple looping wheel rotation animation (separate action per wheel).
scene=bpy.context.scene
scene.render.fps=30
scene.frame_start=1; scene.frame_end=31
for wheel_name in ['Wheel_Front','Wheel_Rear']:
    wheel=bpy.data.objects.get(wheel_name)
    if not wheel: continue
    wheel.rotation_mode='XYZ'
    wheel.rotation_euler[1]=0
    wheel.keyframe_insert(data_path='rotation_euler', index=1, frame=1, group='Wheel Spin')
    wheel.rotation_euler[1]=math.tau
    wheel.keyframe_insert(data_path='rotation_euler', index=1, frame=31, group='Wheel Spin')
    if wheel.animation_data and wheel.animation_data.action:
        for fc in wheel.animation_data.action.fcurves:
            for kp in fc.keyframe_points:
                kp.interpolation='LINEAR'
# Export selected scene objects, GLB with materials and animation.
bpy.ops.object.select_all(action='SELECT')
bpy.context.view_layer.objects.active=root
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=False,
                          export_apply=True, export_animations=True, export_frame_range=True)
print('EXPORTED:', OUT)
