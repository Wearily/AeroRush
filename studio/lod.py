import bpy,os
bpy.ops.wm.open_mainfile(filepath=os.path.abspath('studio/motors.blend'))
for name in ['Cirrus','Pelago']:
 ob=bpy.data.objects[name]
 ob.select_set(True);bpy.context.view_layer.objects.active=ob
 mod=ob.modifiers.new('Road distance','DECIMATE');mod.ratio=.107
 bpy.ops.object.modifier_apply(modifier=mod.name)
 ob.name=name+'Lite'
for name in ['Left','Right']:bpy.data.objects.remove(bpy.data.objects[name],do_unlink=True)
bpy.ops.export_scene.gltf(filepath=os.path.abspath('game/data/traffic.glb'),export_format='GLB')
