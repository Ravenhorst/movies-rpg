"""Equipment grouping for the editable Blender study; no game integration.
All garments share one armature. One selected item per slot; paired shoes are
one item. The associated body mask is enabled only while that item is worn.
"""
import json
from collections import defaultdict

STARTER = {
    'chest': ('civilian_black_tshirt', ('chest',), ()),
    'legs': ('civilian_charcoal_cargo', ('legs',), ('Equip | hide skin inside shorts',)),
    'feet': ('civilian_black_sneakers', ('feet_L','feet_R'), ('Equip | hide feet inside sneakers',)),
    'hair': ('brown_ponytail', ('hair',), ()),
    'beard': ('brown_short_full_beard', ('beard',), ()),
    'eyes': ('blue_eyes', ('eyes',), ()),
    'brows': ('brown_brows', ('brows',), ()),
}

class EquipmentRegistry:
    def __init__(self, body, rig):
        self.body=body
        self.rig=rig
        self.items={}
        self.active={}

    def register(self, slot, item_id, objects, masks=()):
        if item_id in self.items: raise ValueError('Duplicate item: '+item_id)
        objects=tuple(objects); masks=tuple(masks)
        if not objects: raise ValueError('Empty equipment item: '+item_id)
        if any(o.name in {p.name for data in self.items.values() for p in data['objects']} for o in objects):
            raise ValueError('An equipment mesh cannot belong to multiple items')
        for name in masks:
            if self.body.modifiers.get(name) is None: raise ValueError('Missing body mask: '+name)
        for obj in objects:
            if not any(m.type=='ARMATURE' and m.object==self.rig for m in obj.modifiers):
                raise ValueError('Equipment must use the shared rig: '+obj.name)
            obj['equipment_item']=item_id
            obj['equipment_slot']=slot
        self.items[item_id]={'slot':slot,'objects':objects,'masks':masks}
        self.active.setdefault(slot,None)

    def select(self, slot, item_id):
        if slot not in self.active: raise ValueError('Unknown slot: '+slot)
        if item_id is not None and (item_id not in self.items or self.items[item_id]['slot']!=slot):
            raise ValueError('Item does not belong to slot '+slot)
        self.active[slot]=item_id
        enabled_masks=set()
        all_masks=set()
        for key,data in self.items.items():
            enabled=self.active[data['slot']]==key
            for obj in data['objects']:
                obj.hide_viewport=not enabled
                obj.hide_render=not enabled
            all_masks.update(data['masks'])
            if enabled: enabled_masks.update(data['masks'])
        for name in all_masks:
            mod=self.body.modifiers.get(name)
            mod.show_viewport=name in enabled_masks
            mod.show_render=name in enabled_masks
        self.rig['equipment_active']=json.dumps(self.active,ensure_ascii=False,sort_keys=True)

    def manifest(self):
        return {'schema':1,'rig':self.rig.name,'body':self.body.name,'active':dict(self.active),
                'items':{key:{'slot':data['slot'],'objects':[o.name for o in data['objects']],
                              'body_masks':list(data['masks'])} for key,data in self.items.items()},
                'notes':'Blender authoring registry only. New items need fitting and skin weights. GLB runtime swapping is not yet implemented.'}


def prepare_equipment(bpy,scene,rig,body,parts,out):
    reg=EquipmentRegistry(body,rig)
    root=bpy.data.collections.new('HERO | modular equipment')
    scene.collection.children.link(root)
    by_slot=defaultdict(list)
    for obj in parts: by_slot[obj['equip_slot']].append(obj)
    expected={s for _,slots,_ in STARTER.values() for s in slots}
    unexpected=set(by_slot)-expected
    if unexpected: raise RuntimeError('Unregistered equipment slots: '+str(sorted(unexpected)))
    for slot,(item_id,source_slots,masks) in STARTER.items():
        objects=[o for s in source_slots for o in by_slot[s]]
        reg.register(slot,item_id,objects,masks)
        group=bpy.data.collections.new(slot.upper()+' | '+item_id)
        root.children.link(group)
        for obj in objects:
            group.objects.link(obj)
            for previous in list(obj.users_collection):
                if previous!=group: previous.objects.unlink(obj)
        group['equipment_item']=item_id
        group['equipment_slot']=slot
    for slot,(item_id,_,_) in STARTER.items(): reg.select(slot,item_id)
    # Exercise each toggle and restore BEFORE saving or rendering the dressed hero.
    for slot,(item_id,_,masks) in STARTER.items():
        reg.select(slot,None)
        assert all(o.hide_render and o.hide_viewport for o in reg.items[item_id]['objects'])
        assert all(not body.modifiers.get(n).show_render and not body.modifiers.get(n).show_viewport for n in masks)
        reg.select(slot,item_id)
        assert all(not o.hide_render and not o.hide_viewport for o in reg.items[item_id]['objects'])
        assert all(body.modifiers.get(n).show_render and body.modifiers.get(n).show_viewport for n in masks)
    bpy.context.view_layer.update()
    manifest=reg.manifest()
    rig['equipment_manifest']=json.dumps(manifest,ensure_ascii=False,sort_keys=True)
    (out/'equipment.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print('Equipment toggle checks:',len(STARTER),'slots restored; all starter items on',flush=True)
    return reg
