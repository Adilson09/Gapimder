"""Port Rigacar v7.1 (Blender 3.x API) to Blender 4.x/5.x: bone groups and the 32 armature
layers were replaced by bone collections + per-bone colours in Blender 4.0.
Usage: python tools/patch_rigacar.py <path/to/rigacar/car_rig.py>"""
import sys, re
p = sys.argv[1]
s = open(p).read()
if "B4_PORT" in s and "modifiers.new('GENERATOR')" in s:
    sys.exit(0)
s = s.replace('''def create_bone_group(pose, group_name, color_set, bone_names):
    group = pose.bone_groups.new(name=group_name)
    group.color_set = color_set
    for bone_name in bone_names:
        bone = pose.bones.get(bone_name)
        if bone is not None:
            bone.bone_group = group
''', '''def create_bone_group(pose, group_name, color_set, bone_names):  # B4_PORT
    arm = pose.id_data.data
    group = arm.collections.get(group_name) or arm.collections.new(group_name)
    for bone_name in bone_names:
        bone = pose.bones.get(bone_name)
        if bone is not None:
            bone.color.palette = color_set
            bone.bone.color.palette = color_set
            group.assign(bone.bone)
''')
start = s.index("def dispatch_bones_to_armature_layers(ob):")
end = s.index("class NameSuffix(object):")
s = s[:start] + '''def dispatch_bones_to_armature_layers(ob):  # B4_PORT: bone collections
    re_mch_bone = re.compile(r'^MCH-Wheel(Brake)?\\.(Ft|Bk)\\.[LR](\\.\\d+)?$')
    arm = ob.data
    def coll(name, visible):
        c = arm.collections.get(name) or arm.collections.new(name)
        c.is_visible = visible
        return c
    deform, mch, mch_ext, shp = coll('DEF', False), coll('MCH', False), coll('MCH-Extension', False), coll('Custom Shapes', False)
    for b in arm.bones:
        if b.name.startswith('DEF-'):
            deform.assign(b)
        elif b.name.startswith('MCH-'):
            mch.assign(b)
            if b.name in ('MCH-Body', 'MCH-Steering') or re_mch_bone.match(b.name):
                mch_ext.assign(b)
    for b in ob.pose.bones:
        if b.custom_shape:
            if b.custom_shape_transform:
                ob.pose.bones[b.custom_shape_transform.name].custom_shape = b.custom_shape
                t = arm.bones[b.custom_shape_transform.name]
                for c in list(t.collections):
                    c.unassign(t)
                shp.assign(t)
            else:
                shp.assign(arm.bones[b.name])


''' + s[end:]
s = s.replace('''    wheel_brake_pose_bone.bone_group = wheel_pose_bone.bone_group
    wheel_brake_pose_bone.bone.layers = wheel_pose_bone.bone.layers''', '''    wheel_brake_pose_bone.color.palette = wheel_pose_bone.color.palette  # B4_PORT
    for c in wheel_pose_bone.bone.collections:
        c.assign(wheel_brake_pose_bone.bone)''')
# Newer Blender no longer adds a default Generator modifier to driver F-curves
s = s.replace("""        fmod = fcurve.modifiers[0]
        fmod.mode = 'POLYNOMIAL'""", """        fmod = fcurve.modifiers[0] if len(fcurve.modifiers) else fcurve.modifiers.new('GENERATOR')
        fmod.mode = 'POLYNOMIAL'""")
s = s.replace("fcurve.modifiers[0]\n", "fcurve.modifiers[0] if len(fcurve.modifiers) else fcurve.modifiers.new('GENERATOR')\n")
open(p, "w").write(s)
print("rigacar ported to Blender 4+/5 bone collections:", p)
