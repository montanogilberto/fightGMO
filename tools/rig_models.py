"""Turns a bare .3mf statue into a fighter of the game: colours, skeleton and skin.
blender -b -P rig_models.py -- <trol|chaman> <in.3mf> <out.glb> <portrait.png> [preview prefix]"""
import bpy, sys, re, zipfile, math
from mathutils import Vector, Matrix
V = Vector
who, src, out, portrait, *rest = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
s = zipfile.ZipFile(src).read('3D/3DModel.model').decode()
verts = [V(float(x) / 100 for x in m) for m in re.findall(r'<vertex x="([^"]+)" y="([^"]+)" z="([^"]+)"', s)]
faces = [tuple(map(int, m)) for m in re.findall(r'<triangle v1="(\d+)" v2="(\d+)" v3="(\d+)"', s)]
par = list(range(len(verts)))
def find(a):
    while par[a] != a: par[a] = par[par[a]]; a = par[a]
    return a
for a, b, c in faces: par[find(a)] = find(b); par[find(b)] = find(c)
groups = {}
for i, f in enumerate(faces): groups.setdefault(find(f[0]), []).append(i)
order = sorted(groups.values(), key=len, reverse=True)
comp = [0] * len(faces)
for k, g in enumerate(order):
    for i in g: comp[i] = k
mid = [(verts[a] + verts[b] + verts[c]) / 3 for a, b, c in faces]

def seg(p, a, b):
    ab = b - a; t = max(0, min(1, (p - a).dot(ab) / ab.length_squared)); return (p - a - ab * t).length, t
TEAM = 'team'
BONE, GOLD, IRON, LEATHER, DARK = '#d9cfae', '#d6a53a', '#6d737c', '#6b4526', '#33271f'

if who == 'trol':
    SCALE = 1.4
    J = dict(Hips=(0, .02, .64), Spine=(0, .03, .72), Head=(.03, .0, 1.06),
      RightArm=(-.2, .05, .98), RightForeArm=(-.28, None, .78), RightHand=(-.31, None, .56), LeftArm=(.2, .06, .98), LeftForeArm=(.34, .09, .79), LeftHand=(.39, -.10, .92),
      RightUpLeg=(-.09, .02, .6), RightLeg=(-.1, None, .34), RightFoot=(-.14, .06, .1), LeftUpLeg=(.1, .02, .6), LeftLeg=(.14, None, .34), LeftFoot=(.19, .04, .1))
    R = dict(Hips=.2, Spine=.21, Head=.17, Arm=.1, ForeArm=.08, Hand=.08, UpLeg=.11, Leg=.09, Foot=.1)
    TIPS = dict(Head=(0, -.05, 1.35), RightHand=(-.31, None, .42), LeftHand=(.42, -.17, .98), RightFoot=(-.2, -.1, .04), LeftFoot=(.25, -.12, .04))
    A, B = V((.56, -.185, .915)), V((-.43, .2, 1.34))
    for _ in range(12): # Settles the line on the middle of the handle.
        near = [(mid[i], *seg(mid[i], A, B)) for i in range(len(faces)) if comp[i] == 0]
        near = [(p, t) for p, d, t in near if d < .045 and .3 < t < .62]
        n = len(near); m = sum((p for p, _ in near), V()) / n; tm = sum(t for _, t in near) / n
        k = sum(((p - m) * (t - tm) for p, t in near), V()) / sum((t - tm) ** 2 for _, t in near)
        A, B = m - k * tm, m + k * (1 - tm)
    print('AXIS', A, B)
    def axe(i):
        p = mid[i]; d, t = seg(p, A, B)
        if comp[i] in (11, 12, 13, 14): return True
        if comp[i]: return False
        if p.x < -.12 and p.z > 1.06 and p.y > .07: return True
        if p.x < -.2 and p.z > 1.03 and p.y > .1 or p.x < -.06 and p.z > 1.24 and p.y > .11: return True
        return d < (.055 if t > .42 or t < .1 else .042)
    AXE = [axe(i) for i in range(len(faces))]
    # Crumbs that the cut leaves loose go with the axe.
    up = list(range(len(verts)))
    def root(a):
        while up[a] != a: up[a] = up[up[a]]; a = up[a]
        return a
    body = [i for i in order[0] if not AXE[i]]
    for i in body: a, b, c = faces[i]; up[root(a)] = root(b); up[root(b)] = root(c)
    isles = {}; DROP = set()
    for i in body: isles.setdefault(root(faces[i][0]), []).append(i)
    big = max(isles.values(), key=len)
    for g in isles.values():
        q = sum((mid[i] for i in g), V()) / len(g)
        if g is not big: print('ISLE', len(g), tuple(round(x, 2) for x in q))
        if g is not big and len(g) < 400 and seg(q, A, B)[0] < .3:
            for i in g: AXE[i] = True
            if len(g) < 5: DROP |= set(g)
    def paint(i):
        p, c = mid[i], comp[i]
        if AXE[i]: return '#5fd8ff' if c else ('#aab3bd' if seg(p, A, B)[0] > .055 else LEATHER)
        if c in (6, 9): return TEAM
        if c == 1: return DARK if p.z < .1 else IRON if p.z < .37 else '#4a3a2c'
        if c == 2: return '#efe6c4'
        if c == 4: return LEATHER
        if c in (5, 7, 8, 10): return GOLD
        if c: return BONE
        if p.z > 1.255 and abs(p.x) < (.14 if p.z > 1.3 else .09) or p.z > 1.17 and p.y > .06 and abs(p.x) < .08 or p.z > 1.225 and abs(p.x) < .025: return '#d1431f'
        if abs(p.x) < .27 and p.z < .73 and p.x > -.24 and not (p.x < -.12 and seg(p, J3['RightForeArm'], J3['RightHand'] + V((.03, 0, -.12)))[0] < .1):
            if .03 < p.x < .19 and p.y < -.13 and p.z > .55: return BONE
            return LEATHER if p.z > .615 else IRON
        if p.x < -.2 and .575 < p.z < .79: return IRON
        if p.x > .25:
            d, t = seg(p, J3['LeftForeArm'], J3['LeftHand'])
            if d < .13 and .3 < t < .98: return IRON
        if p.x > .13 and p.y > .03 and .9 < p.z < 1.17 or .14 < p.x < .3 and .935 < p.z < 1.17 and (p.y > -.09 or p.z < 1.02) or .125 < p.x < .3 and .95 < p.z < 1.02: return TEAM
        if seg(V((p.x, 0, p.z)), V((-.2, 0, .73)), V((.065, 0, .838)))[0] < .031 and p.y < 0 or seg(V((p.x, 0, p.z)), V((.09, 0, 1.0)), V((-.14, 0, .79)))[0] < .028 and p.y > .1: return LEATHER
        return '#6f9a3c'
else:
    SCALE = 1.22
    J = dict(Hips=(0, .02, .84), Spine=(0, .03, .93), Head=(0, .0, 1.22),
      RightArm=(-.13, None, 1.13), RightForeArm=(-.21, None, .93), RightHand=(-.28, None, .75), LeftArm=(.14, None, 1.13), LeftForeArm=(.23, None, .93), LeftHand=(.275, None, .77),
      RightUpLeg=(-.07, .02, .8), RightLeg=(-.15, None, .4), RightFoot=(-.2, None, .1), LeftUpLeg=(.07, .02, .8), LeftLeg=(.17, None, .4), LeftFoot=(.22, None, .1))
    R = dict(Hips=.14, Spine=.13, Head=.13, Arm=.055, ForeArm=.05, Hand=.05, UpLeg=.09, Leg=.07, Foot=.08)
    TIPS = dict(Head=(0, 0, 1.45), RightHand=(-.29, None, .68), LeftHand=(.28, None, .68), RightFoot=(-.27, -.1, .03), LeftFoot=(.28, -.1, .03))
    AXE = [False] * len(faces); DROP = set()
    def paint(i):
        p, c = mid[i], comp[i]
        if c == 1: return TEAM
        if c == 2: return BONE
        if c == 3: return DARK if p.z < .115 else '#7f9a95' if p.z < .335 else '#4a3f5c'
        if c == 4: return '#8a5a2c'
        if c in (5, 7, 10, 13, 17, 20, 22, 23, 24, 26, 32, 33): return GOLD
        if c: return BONE
        if p.z > 1.3 or p.z > 1.215 and p.y < -.035: return BONE if p.y < .045 or abs(p.x) > .08 else '#8f2f2a'
        if p.z > 1.255: return '#8f2f2a'
        if abs(p.x) < .115 and p.z > 1.135: return TEAM
        return '#7f9a95'

def centre(q):
    if q[1] is not None: return V(q)
    ys = [v.y for v in verts if abs(v.x - q[0]) < .05 and abs(v.z - q[2]) < .035]
    return V((q[0], (min(ys) + max(ys)) / 2, q[2]))
J3 = {k: centre(q) for k, q in J.items()}
PARENT = dict(Spine='Hips', Head='Spine')
for d in ('Left', 'Right'): PARENT |= {d + 'Arm': 'Spine', d + 'ForeArm': d + 'Arm', d + 'Hand': d + 'ForeArm', d + 'UpLeg': 'Hips', d + 'Leg': d + 'UpLeg', d + 'Foot': d + 'Leg'}
NEXT = dict(Hips=J3['Spine'], Spine=J3['Head'] - V((0, 0, .04)))
for d in ('Left', 'Right'): NEXT |= {d + 'Arm': J3[d + 'ForeArm'], d + 'ForeArm': J3[d + 'Hand'], d + 'UpLeg': J3[d + 'Leg'], d + 'Leg': J3[d + 'Foot']}
for k, q in TIPS.items(): NEXT[k] = centre(q)
print('JOINTS', {k: tuple(round(x, 2) for x in q) for k, q in J3.items()})

smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(max(0, min(1, (x - a) / (b - a))))
def cloth(p, top, low):
    leg = .6 * (1 - smooth(low, top, p.z)); l = smooth(-.09, .09, p.x)
    return {'Hips': 1 - leg, 'LeftUpLeg': leg * l, 'RightUpLeg': leg * (1 - l)}
def skin(p, only=None):
    w = {}
    for b in (only or J3):
        d, _ = seg(p, J3[b], NEXT[b]); w[b] = (max(d, .004) / R[re.sub('Left|Right', '', b)]) ** -5
    # An arm never pulls from the other side, nor a leg.
    for b in w:
        if b.startswith('Left') and p.x < -.02 or b.startswith('Right') and p.x > .02: w[b] = 0
    top = sorted(w.items(), key=lambda x: -x[1])[:4]; total = sum(x for _, x in top)
    return {b: x / total for b, x in top if x / total > .03}
LEGS = ('Hips', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot')
UPPER = tuple(b for b in J3 if b not in LEGS) + ('Hips',)
rigid = {}
def weights(c, p, isaxe):
    if isaxe: return {'Spine': 1}
    if who == 'trol':
        if c in (6, 9): return cloth(p, .58, .34)
        if c == 1: return skin(p, LEGS)
        if c == 0: return skin(p, UPPER)
    else:
        if c == 1: return cloth(p, .85, .4)
        if c == 3: return skin(p, LEGS)
        if c == 0: return skin(p, UPPER if p.z < 1.24 else ('Head',))
        if c in (2, 16, 18, 19): return {'LeftArm': 1}
        if c in (4, 5, 6, 7, 8, 9, 10, 12, 13, 14, 15, 17, 24, 26, 32, 33): return {'Hips': 1}
        if c in (25, 27): return {'RightArm': 1}
        return {'Head': 1}
    if c in rigid: return rigid[c]
    q = sum((mid[i] for i in order[c]), V()) / len(order[c])
    if who == 'trol' and c in (3,): rigid[c] = {'Hips': 1}
    elif who == 'trol' and c in (4, 5): rigid[c] = {'Spine': 1}
    elif c in (2, 7, 8, 10): rigid[c] = {'Head': 1}
    else: rigid[c] = skin(q); rigid[c] = {max(rigid[c], key=rigid[c].get): 1}
    return rigid[c]

# The axe goes to the back, crossed, with the blades over the right shoulder.
move = Matrix()
if who == 'trol':
    d = (B - A).normalized(); to = V((-.55, .06, .83)).normalized()
    turn = d.rotation_difference(to).to_matrix().to_4x4()
    pivot = A.lerp(B, .5)
    blades = [mid[i] for i in range(len(faces)) if AXE[i] and seg(mid[i], A, B)[0] > .1]
    # Turned on itself until the blades lie flat against the back.
    def flat(a):
        m = Matrix.Rotation(a, 4, to) @ turn; return sum(abs((m @ (b - pivot)).y - ((m @ (b - pivot)).dot(to) * to).y) for b in blades)
    best = min((math.radians(a) for a in range(0, 360, 3)), key=flat)
    move = Matrix.Translation(V((-.06, .27, .93))) @ Matrix.Rotation(best, 4, to) @ turn @ Matrix.Translation(-pivot)

TURN = Matrix.Rotation(math.pi / 2, 4, 'Z') @ Matrix.Scale(SCALE, 4)  # They look to +X.
index, points, info, tris = {}, [], [], []
kept = [i for i in range(len(faces)) if i not in DROP]
for i in kept:
    f = faces[i]; t = []
    for v in f:
        k = (v, AXE[i])
        if k not in index:
            index[k] = len(points); points.append(TURN @ ((move @ verts[v]) if AXE[i] else verts[v])); info.append((comp[i], verts[v], AXE[i]))
        t.append(index[k])
    tris.append(t)
me = bpy.data.meshes.new(who); me.from_pydata(points, [], tris); me.update()
ob = bpy.data.objects.new(who, me); bpy.context.collection.objects.link(ob)
mats = [bpy.data.materials.new(n) for n in ('Body', 'Team')]
for m in mats: me.materials.append(m)
col = me.color_attributes.new('Color', 'BYTE_COLOR', 'CORNER')
lin = lambda c: c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4
TEAM_SHADE = '#f2f2f2'
for i, p in zip(kept, me.polygons):
    c = paint(i); p.material_index = int(c == TEAM); h = TEAM_SHADE if c == TEAM else c
    wear = 1 + .16 * (((i * 2654435761) % 1000) / 1000 - .5) # So that big flat areas don't look like plastic.
    rgb = [lin(int(h[k:k + 2], 16) / 255) * wear for k in (1, 3, 5)]
    for l in p.loop_indices: col.data[l].color = (*rgb, 1)
arm = bpy.data.armatures.new('Rig'); rig = bpy.data.objects.new('Rig', arm); bpy.context.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode='EDIT')
for b in ('Hips', *PARENT):
    e = arm.edit_bones.new(b); e.head = TURN @ J3[b]; e.tail = TURN @ NEXT[b]
    if b in PARENT: e.parent = arm.edit_bones[PARENT[b]]
bpy.ops.object.mode_set(mode='OBJECT')
vg = {b: ob.vertex_groups.new(name=b) for b in J3}
for n, (c, p, a) in enumerate(info):
    w = weights(c, p, a)
    for b, x in w.items():
        if x > 0: vg[b].add([n], x, 'REPLACE')
ob.parent = rig; ob.modifiers.new('Armature', 'ARMATURE').object = rig
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_animations=False, export_vertex_color='ACTIVE', export_yup=True, export_normals=False)

# Pictures
sc = bpy.context.scene; sc.render.engine = 'BLENDER_WORKBENCH'; sc.display.shading.show_cavity = True; sc.display.shading.color_type = 'VERTEX'; sc.display.render_aa = '16'
sc.view_settings.view_transform = 'Standard'; sc.render.film_transparent = True
# The portrait shows the cloth in a neutral colour.
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); bpy.context.collection.objects.link(cam); sc.camera = cam; cam.data.type = 'ORTHO'
def shoot(path, angle, target, size, w, h):
    r = math.radians(angle); d = V((math.cos(r), math.sin(r), 0)); cam.location = d * 6 + V(target); cam.rotation_euler = (math.pi / 2, 0, r + math.pi / 2)
    cam.data.ortho_scale = size; sc.render.resolution_x = w; sc.render.resolution_y = h; sc.render.filepath = path; bpy.ops.render.render(write_still=True)
for l in (l for p in me.polygons if p.material_index == 1 for l in p.loop_indices): col.data[l].color = (.23, .13, .3, 1) if who == 'chaman' else (.35, .05, .03, 1)
shoot(portrait, 18, (0, 0, 1.52 if who == 'trol' else 1.42), 1.42 if who == 'trol' else 1.0, 512, 512)
if rest:
    shoot(rest[0] + '_h.png', 10, (0, .35, 1.25), 1.1, 700, 700)
    for n, a in enumerate((0, 90, 180, 270)): shoot(f'{rest[0]}_{n}.png', a, (0, 0, 1.1), 2.5, 600, 700)
