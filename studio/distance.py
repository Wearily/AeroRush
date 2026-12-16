"""Build lightweight versions of small distant reef colonies and rock formations."""
import bpy,os
bpy.ops.wm.open_mainfile(filepath=os.path.abspath('studio/vista.blend'))
bpy.ops.object.select_all(action='DESELECT')
ratios={'Lava':.25, 'Thicket':.39, 'PlateCoral':.34, 'Sponge':.34, 'Fan':.4, 'Kelp':.5, 'Terrace':.35}
for name,ratio in ratios.items():
    obj=bpy.data.objects[name]
    obj.select_set(True)
    bpy.context.view_layer.objects.active=obj
    mod=obj.modifiers.new('Distance','DECIMATE')
    mod.ratio=ratio
    bpy.ops.object.modifier_apply(modifier=mod.name)
    obj.name=name+'Distant'
bpy.ops.export_scene.gltf(filepath=os.path.abspath('game/data/distance.glb'),export_format='GLB',use_selection=True)
