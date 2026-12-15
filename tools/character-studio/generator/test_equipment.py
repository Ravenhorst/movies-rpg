import unittest
from types import SimpleNamespace
from equipment import EquipmentRegistry

class Item(dict):
    def __init__(self,name,rig):
        super().__init__();self.name=name
        self.modifiers=[SimpleNamespace(type='ARMATURE',object=rig)]
        self.hide_render=False;self.hide_viewport=False

class Rig(dict):
    name='rig'

class Tests(unittest.TestCase):
    def setUp(self):
        self.rig=Rig()
        self.body=SimpleNamespace(name='body',modifiers={n:SimpleNamespace(show_viewport=True,show_render=True) for n in ('legs_mask','boots_mask','shared')})
        self.r=EquipmentRegistry(self.body,self.rig)
        self.a=Item('shorts',self.rig);self.b=Item('pants',self.rig);self.c=Item('bootsL',self.rig);self.d=Item('bootsR',self.rig)
        self.r.register('legs','shorts',[self.a],['legs_mask','shared'])
        self.r.register('legs','pants',[self.b],['shared'])
        self.r.register('feet','boots',[self.c,self.d],['boots_mask'])
        self.r.select('legs','shorts');self.r.select('feet','boots')
    def test_select_alternative(self):
        self.r.select('legs','pants')
        self.assertTrue(self.a.hide_render and self.a.hide_viewport)
        self.assertFalse(self.b.hide_render or self.b.hide_viewport)
        self.assertFalse(self.body.modifiers['legs_mask'].show_render)
        self.assertTrue(self.body.modifiers['shared'].show_render)
        self.assertFalse(self.c.hide_render or self.d.hide_render)
    def test_remove_restore(self):
        self.r.select('feet',None)
        self.assertTrue(self.c.hide_render and self.d.hide_viewport)
        self.assertFalse(self.body.modifiers['boots_mask'].show_viewport)
        self.assertTrue(self.body.modifiers['legs_mask'].show_viewport)
        self.r.select('feet','boots')
        self.assertFalse(self.c.hide_render or self.d.hide_viewport)
        self.assertTrue(self.body.modifiers['boots_mask'].show_viewport)
    def test_wrong_slot(self):
        with self.assertRaises(ValueError): self.r.select('feet','shorts')
        self.assertEqual(self.r.active['feet'],'boots')
    def test_foreign_rig(self):
        with self.assertRaises(ValueError): self.r.register('chest','foreign',[Item('bad',Rig())])
    def test_manifest(self):
        m=self.r.manifest()
        self.assertEqual(m['active']['legs'],'shorts')
        self.assertEqual(m['items']['boots']['objects'],['bootsL','bootsR'])
        self.assertEqual(m['items']['shorts']['body_masks'],['legs_mask','shared'])
    def test_missing_mask(self):
        with self.assertRaises(ValueError): self.r.register('chest','bad',[Item('shirt',self.rig)],['missing'])

if __name__=='__main__': unittest.main()
