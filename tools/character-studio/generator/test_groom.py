import math, unittest
from groom import hairline, beard_distance, face_delta, follicle_density, lock_profile, scalp_taper, scalp_volume, short_root_coverage, beard_growth
class GroomTests(unittest.TestCase):
    def test_hairline_periodic(self): self.assertAlmostEqual(hairline(math.pi),hairline(-math.pi))
    def test_hairline_shape(self):
        self.assertGreater(hairline(.76),hairline(0));self.assertLess(hairline(math.pi),hairline(0))
    def test_beard_keeps_lips_clear(self): self.assertLess(beard_distance(0,.045,-.040),0)
    def test_chin_and_corner(self):
        self.assertGreater(beard_distance(0,.040,-.055),0);self.assertGreater(beard_distance(.020,.040,-.035),0)
    def test_beard_excludes_back_and_eyes(self):
        self.assertLess(beard_distance(.015,-.040,-.050),0);self.assertLess(beard_distance(.020,.04,0),0)
    def test_moustache(self): self.assertGreater(beard_distance(.008,.045,-.028),0)
    def test_face_symmetric(self):
        a=face_delta(.036,.035,-.049);b=face_delta(-.036,.035,-.049)
        self.assertAlmostEqual(a[0],-b[0]);self.assertEqual(a[1:],b[1:]);self.assertGreater(a[0],.001)
    def test_face_local(self):
        self.assertLess(max(map(abs,face_delta(.1,.04,-.2))),1e-8)
        self.assertLess(max(map(abs,face_delta(.023,.045,0))),.0005)
    def test_density(self):
        self.assertEqual(follicle_density(-.01),0);self.assertEqual(follicle_density(.01),1);self.assertAlmostEqual(follicle_density(.0035),.5)
    def test_lock_profile(self):
        self.assertEqual(lock_profile(0),0);self.assertEqual(lock_profile(1),0);self.assertGreater(lock_profile(.35),.6)
    def test_shorter_sides(self):
        self.assertLess(scalp_taper(1.5,.008),scalp_taper(0,.008))
        self.assertGreater(scalp_taper(1.5,.025),scalp_taper(1.5,.008))
    def test_root_volume_is_flush(self):
        self.assertAlmostEqual(scalp_volume(0,0,.07),.00012)
        self.assertLess(scalp_volume(1.6,.012,.035),scalp_volume(0,.028,.070))
    def test_volume_is_bounded(self):
        for theta in (0,.8,1.6,math.pi):
            for depth in (0,.005,.015,.05):
                self.assertTrue(0<scalp_volume(theta,depth,.08)<.012)
    def test_taper_continuous(self):
        self.assertLess(abs(scalp_taper(1.2,.015)-scalp_taper(1.20001,.015)),.001)
    def test_frontal_volume(self):
        self.assertGreater(scalp_volume(0,.026,.067),scalp_volume(1.5,.026,.067)*1.5)
    def test_side_fade_not_forehead(self):
        self.assertEqual(short_root_coverage(0,-.005),0)
        self.assertEqual(short_root_coverage(1.6,-.032),0)
        self.assertGreater(short_root_coverage(1.6,-.005),.6)
    def test_moustache_density(self):
        x,y,z=.008,.045,-.030
        d=beard_distance(x,y,z)
        density,moustache,_=beard_growth(x,y,z,d)
        self.assertGreater(moustache,.65);self.assertGreater(density,.8)
    def test_no_growth_outside_field(self):
        self.assertEqual(beard_growth(0,.045,-.040,-.001)[0],0)
    def test_connected_moustache(self):
        for x,z in ((.015,-.034),(.020,-.038),(.024,-.042)):
            self.assertGreater(beard_distance(x,.043,z),0)
    def test_sideburn_narrow_at_temple(self):
        from groom import sideburn_distance
        for theta in (1.0,1.55):
            self.assertLess(sideburn_distance(.048,.048/math.tan(theta),.01),0)
        self.assertGreater(sideburn_distance(.048,.048/math.tan(1.27),.01),0)
    def test_sideburn_continuity(self):
        from groom import sideburn_distance
        for z in (-.035,-.025,-.015,-.005,.005,.015,.020):
            self.assertGreater(sideburn_distance(.048,.048/math.tan(1.30),z),0)
    def test_sideburn_density_tapers(self):
        y=.048/math.tan(1.3)
        d0=beard_distance(.048,y,-.025);d1=beard_distance(.048,y,.018)
        self.assertLess(beard_growth(.048,y,.018,d1)[0],beard_growth(.048,y,-.025,d0)[0]*.6)
    def test_fibre_palette(self):
        from groom import FIBRE_PALETTE,FIBRE_WEIGHTS,FIBRE_ROUGHNESS,FIBRE_SPECULAR
        self.assertEqual(len(FIBRE_PALETTE),len(FIBRE_WEIGHTS))
        self.assertTrue(all(0<b<g<r<.06 for r,g,b in FIBRE_PALETTE))
        self.assertGreaterEqual(FIBRE_ROUGHNESS,.8)
        self.assertLess(FIBRE_SPECULAR,.3)
    def test_sweep_ends(self):
        from groom import guide_sweep
        for theta in (0,1.5,3):
            self.assertAlmostEqual(guide_sweep(theta,2,0),0)
            self.assertAlmostEqual(guide_sweep(theta,2,1),0)
    def test_sweep_asymmetric(self):
        from groom import guide_sweep
        self.assertNotAlmostEqual(guide_sweep(.7,1,.5),guide_sweep(-.7,1,.5))
    def test_undercut_is_higher_than_front(self):
        self.assertGreater(hairline(1.55),hairline(0)+.006)
    def test_lower_face_preserved(self):
        from groom import face_delta_v13
        self.assertLess(max(abs(a-b) for a,b in zip(face_delta(.045,.015,-.055),face_delta_v13(.045,.015,-.055))),1e-6)
if __name__=='__main__': unittest.main()
