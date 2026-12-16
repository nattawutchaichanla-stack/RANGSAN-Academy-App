/* RANGSAN Academy — the real shop, in 3D.
   One model shared by walk.html (the walk-through) and tour.html (the scroll film).

   The plan is the same drawing the app uses for its room map (FP_ZONES in index.html):
   1 px of that drawing = 1 cm, origin at its top-left wall corner (px 40, 30).
   x runs east (left → right on the drawing), z runs south (top → bottom), y is up. Metres.

     storage            x 0–4.36   z 0–1.66   (closed)
     ห้องที่ 1 (lec)     x 0–4.36   z 1.66–6.70  long table 8 seats, TV, sink counter
     ห้องที่ 2 (bar)     x 0–4.46   z 6.70–9.45  open to the hall on its east side
     hall (café)        x 4.36–8.8 z 0–9.45     tables, product shelf, entrance at the street
     bar counter        x 8.8–12.5 z 0–6.9      staff only
     window seats       x 8.8–12.5 z 6.9–9.45                                         */

export const PX = (px)=> (px - 40) / 100;
export const PZ = (py)=> (py - 30) / 100;
export const H = 3.0; // ceiling

export function createWorld(THREE, { RoundedBoxGeometry, RoomEnvironment, mergeGeometries }, renderer, scene, me = {}){
  const ME = Object.assign({ name: '', room: null, seat: 1, teacher: 'ผู้สอน', course: '', tv: '' }, me);

  /* ---------------- renderer environment ---------------- */
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;
  scene.background = new THREE.Color('#dfe6ea');
  scene.fog = new THREE.Fog('#dfe6ea', 22, 48);

  /* ---------------- procedural textures ---------------- */
  const ANISO = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  function canvasTex(w, h, draw, repeat, srgb = true){
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
    const t = new THREE.CanvasTexture(c); if(srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ANISO;
    if(repeat){ t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
    return t;
  }
  let seed = 11; const rnd = ()=> (seed = (seed * 16807) % 2147483647) / 2147483647;
  const woodTex = (base, dark, planks, streak = 26)=> canvasTex(512, 512, (g, w, h)=>{
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    const pw = w / planks;
    for(let p = 0; p < planks; p++){
      g.fillStyle = `rgba(0,0,0,${0.02 + rnd() * 0.06})`; g.fillRect(p * pw, 0, pw, h);
      for(let i = 0; i < streak; i++){ g.strokeStyle = `rgba(${dark},${0.05 + rnd() * 0.12})`; g.lineWidth = 0.6 + rnd() * 1.6; g.beginPath();
        const x0 = p * pw + rnd() * pw; g.moveTo(x0, 0); for(let y = 0; y <= h; y += 16){ g.lineTo(x0 + Math.sin(y / (30 + rnd() * 20) + i) * 3, y); } g.stroke(); }
      g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(p * pw, 0, 1.5, h);
    }
  });
  // large light-grey stone tiles, 80 cm, soft veins (the floor in the drawing)
  const stone = canvasTex(1024, 1024, (g, w, h)=>{
    g.fillStyle = '#e4e2dd'; g.fillRect(0, 0, w, h);
    for(let i = 0; i < 26000; i++){ const v = 200 + rnd() * 45 | 0; g.fillStyle = `rgba(${v},${v - 2},${v - 6},${0.05 + rnd() * 0.12})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2); }
    for(let i = 0; i < 34; i++){ g.strokeStyle = `rgba(150,145,138,${0.05 + rnd() * 0.09})`; g.lineWidth = 0.8 + rnd() * 2.2; g.beginPath();
      let x = rnd() * w, y = rnd() * h; g.moveTo(x, y); for(let k = 0; k < 9; k++){ x += (rnd() - .4) * 120; y += (rnd() - .5) * 90; g.lineTo(x, y); } g.stroke(); }
    g.strokeStyle = 'rgba(120,115,108,.35)'; g.lineWidth = 2; for(let k = 0; k <= 2; k++){ g.beginPath(); g.moveTo(k * w / 2, 0); g.lineTo(k * w / 2, h); g.stroke(); g.beginPath(); g.moveTo(0, k * h / 2); g.lineTo(w, k * h / 2); g.stroke(); }
  });
  stone.wrapS = stone.wrapT = THREE.RepeatWrapping;
  const plaster = canvasTex(256, 256, (g, w, h)=>{
    g.fillStyle = '#f2efe9'; g.fillRect(0, 0, w, h);
    for(let i = 0; i < 2600; i++){ g.fillStyle = `rgba(${rnd() < .5 ? '255,255,255' : '170,160,145'},${rnd() * 0.045})`; g.fillRect(rnd() * w, rnd() * h, 2, 2); }
  }, [3, 2]);
  const teak = woodTex('#B9692F', '70,30,8', 4); // the orange wood of shelves and counter fronts
  const walnut = woodTex('#4A3020', '20,10,4', 3);
  const slats = canvasTex(256, 256, (g, w, h)=>{ g.fillStyle = '#5b2f12'; g.fillRect(0, 0, w, h); for(let x = 0; x < w; x += 32){ const gr = g.createLinearGradient(x, 0, x + 28, 0); gr.addColorStop(0, '#c4743a'); gr.addColorStop(.5, '#d0834a'); gr.addColorStop(1, '#a95f2a'); g.fillStyle = gr; g.fillRect(x + 2, 0, 26, h); } }, [6, 1]);
  const grill = canvasTex(128, 128, (g, w, h)=>{ g.fillStyle = '#2a2a2a'; g.fillRect(0, 0, w, h); g.fillStyle = '#8d8d8d'; for(let y = 6; y < h; y += 12) g.fillRect(4, y, w - 8, 5); }, [1, 1]);
  const gauge = canvasTex(128, 128, (g)=>{
    g.fillStyle = '#f4f1ea'; g.beginPath(); g.arc(64, 64, 60, 0, 7); g.fill(); g.strokeStyle = '#222'; g.lineWidth = 3;
    for(let a = -220; a <= 40; a += 20){ const r = a * Math.PI / 180; g.beginPath(); g.moveTo(64 + Math.cos(r) * 46, 64 + Math.sin(r) * 46); g.lineTo(64 + Math.cos(r) * 54, 64 + Math.sin(r) * 54); g.stroke(); }
    g.fillStyle = '#2e8b57'; g.beginPath(); g.arc(64, 64, 50, -0.6, -0.1); g.arc(64, 64, 40, -0.1, -0.6, true); g.fill();
    g.strokeStyle = '#c0392b'; g.lineWidth = 4; g.beginPath(); g.moveTo(64, 64); g.lineTo(64 + Math.cos(-0.35) * 44, 64 + Math.sin(-0.35) * 44); g.stroke();
    g.fillStyle = '#111'; g.beginPath(); g.arc(64, 64, 6, 0, 7); g.fill();
  });
  const blob = canvasTex(128, 128, (g, w, h)=>{ const gr = g.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(.55, 'rgba(0,0,0,.22)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }, null, false);
  const leafTex = canvasTex(128, 512, (g, w, h)=>{ // one palm frond, transparent around it
    g.clearRect(0, 0, w, h); g.strokeStyle = '#3f6b2a'; g.lineWidth = 4; g.beginPath(); g.moveTo(w / 2, h); g.lineTo(w / 2, 8); g.stroke();
    for(let y = 20; y < h - 10; y += 14){ const L = (1 - Math.abs(y / h - .45) * 1.5) * w * .48; const c = ['#4f8a39', '#5f9c44', '#3f7a31'][(y / 14 | 0) % 3];
      g.fillStyle = c; [-1, 1].forEach(s=>{ g.beginPath(); g.moveTo(w / 2, y); g.quadraticCurveTo(w / 2 + s * L * .7, y - 10, w / 2 + s * L, y + 18); g.quadraticCurveTo(w / 2 + s * L * .5, y + 6, w / 2, y + 6); g.fill(); }); }
  });
  function textTex(lines, opt){
    opt = opt || {}; const W = opt.w || 1024, Hh = opt.h || 256;
    return canvasTex(W, Hh, (g, w, h)=>{
      if(opt.bg){ g.fillStyle = opt.bg; g.fillRect(0, 0, w, h); }
      if(opt.border){ g.strokeStyle = opt.border; g.lineWidth = 10; g.strokeRect(14, 14, w - 28, h - 28); }
      g.textAlign = 'center'; g.textBaseline = 'middle';
      lines.forEach(L=>{ g.font = L.font; g.fillStyle = L.color || '#fff'; if(L.glow){ g.shadowColor = L.glow; g.shadowBlur = 28; } else g.shadowBlur = 0; g.fillText(L.t, w / 2, L.y * h); });
    });
  }

  /* ---------------- materials ---------------- */
  const std = (o)=> new THREE.MeshStandardMaterial(o);
  const M = {
    floor: std({ map: stone, roughness: .32, metalness: 0, envMapIntensity: .55 }),
    wall: std({ map: plaster, roughness: .92, envMapIntensity: .3 }),
    ceiling: std({ color: '#f4f2ee', roughness: 1, envMapIntensity: .2 }),
    teak: std({ map: teak, roughness: .5, envMapIntensity: .6 }),
    walnut: std({ map: walnut, roughness: .42, envMapIntensity: .7 }),
    chair: std({ color: '#3a2419', roughness: .48, envMapIntensity: .6 }),
    blackChair: std({ color: '#1d1c1b', roughness: .55 }),
    whiteTop: std({ color: '#f4f3ef', roughness: .22, envMapIntensity: .9 }),
    slats: std({ map: slats, roughness: .6 }),
    steel: std({ color: '#d9dadc', metalness: 1, roughness: .18, envMapIntensity: 1.25 }),
    brushed: std({ color: '#b9bbbe', metalness: 1, roughness: .38, envMapIntensity: 1.1 }),
    darkSteel: std({ color: '#5b5d60', metalness: .9, roughness: .35, envMapIntensity: 1 }),
    black: std({ color: '#1c1c1d', roughness: .55, metalness: .2 }),
    blackGloss: std({ color: '#0f0f10', roughness: .15, metalness: .3, envMapIntensity: 1.2 }),
    white: std({ color: '#fbfbf9', roughness: .6 }),
    gold: std({ color: '#C9A04F', metalness: 1, roughness: .28, envMapIntensity: 1.3 }),
    cream: std({ color: '#F3EDE0', roughness: .7 }),
    ceramic: std({ color: '#fbfaf6', roughness: .25, envMapIntensity: .8 }),
    glass: std({ color: '#d7ecef', metalness: .1, roughness: .04, transparent: true, opacity: .14, envMapIntensity: 1.6, depthWrite: false }),
    frame: std({ color: '#151515', roughness: .5, metalness: .4 }),
    pot: std({ color: '#d8d2c6', roughness: .8 }),
    potDark: std({ color: '#4a4744', roughness: .7 }),
    soil: std({ color: '#3a2a1c', roughness: 1 }),
    leaf: std({ map: leafTex, alphaTest: .45, side: THREE.DoubleSide, roughness: .7 }),
    bush: std({ color: '#4c8a3d', roughness: .8 }), bush2: std({ color: '#6aa64f', roughness: .8 }),
    bean: std({ color: '#3a2214', roughness: .6 }),
    skin: std({ color: '#d9a982', roughness: .7 }), hair: std({ color: '#1b1612', roughness: .8 }),
    apron: std({ color: '#0E3B22', roughness: .85 }), shirt: std({ color: '#f2efe8', roughness: .85 }), pants: std({ color: '#2a2b30', roughness: .85 }),
    lamp: std({ color: '#fffaf0', emissive: '#fff1d0', emissiveIntensity: 2.2 }),
    screen: std({ color: '#0b1a12', roughness: .2 }),
    shadow: new THREE.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false, opacity: .8 })
  };

  /* ---------------- helpers ---------------- */
  const W = { solids: [], floors: [], walls: [], labelsAt: [], parts: {} };
  const box = (w, h, d, mat, x, y, z, o = {})=>{
    const geo = o.round ? new RoundedBoxGeometry(w, h, d, 3, Math.min(o.round, w / 2, h / 2, d / 2)) : new THREE.BoxGeometry(w, h, d);
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = o.cast !== false; m.receiveShadow = true; (o.parent || scene).add(m); return m;
  };
  const cyl = (rt, rb, h, mat, x, y, z, o = {})=>{
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, o.seg || 28, 1, !!o.open), mat); m.position.set(x, y, z); m.castShadow = o.cast !== false; m.receiveShadow = true; (o.parent || scene).add(m); return m;
  };
  const solid = (x0, z0, x1, z1, tag)=> W.solids.push({ x0: Math.min(x0, x1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), z1: Math.max(z0, z1), tag });
  const shadowBlob = (x, z, w, d, op = .8)=>{ const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), M.shadow.clone()); m.material.opacity = op; m.rotation.x = -Math.PI / 2; m.position.set(x, .006, z); m.renderOrder = 1; scene.add(m); return m; };
  const T = .14;
  function wallX(z, x0, x1, gaps = [], o = {}){ // wall along x at z, door gaps [from,to]
    let cur = x0; const cuts = gaps.slice().sort((a, b)=> a[0] - b[0]).concat([[x1, x1]]);
    cuts.forEach(([g0, g1])=>{ if(g0 > cur + .01){ W.walls.push(box(g0 - cur, H, o.t || T, M.wall, (cur + g0) / 2, H / 2, z)); box(g0 - cur, .1, (o.t || T) + .02, M.white, (cur + g0) / 2, .05, z, { cast: false }); solid(cur, z - (o.t || T) / 2, g0, z + (o.t || T) / 2, 'wall'); }
      if(g1 > g0 && g1 < x1){ box(g1 - g0, H - 2.2, o.t || T, M.wall, (g0 + g1) / 2, 2.2 + (H - 2.2) / 2, z, { cast: false }); } cur = Math.max(cur, g1); });
  }
  function wallZ(x, z0, z1, gaps = [], o = {}){
    let cur = z0; const cuts = gaps.slice().sort((a, b)=> a[0] - b[0]).concat([[z1, z1]]);
    cuts.forEach(([g0, g1])=>{ if(g0 > cur + .01){ W.walls.push(box(o.t || T, H, g0 - cur, M.wall, x, H / 2, (cur + g0) / 2)); box((o.t || T) + .02, .1, g0 - cur, M.white, x, .05, (cur + g0) / 2, { cast: false }); solid(x - (o.t || T) / 2, cur, x + (o.t || T) / 2, g0, 'wall'); }
      if(g1 > g0 && g1 < z1){ box(o.t || T, H - 2.2, g1 - g0, M.wall, x, 2.2 + (H - 2.2) / 2, (g0 + g1) / 2, { cast: false }); } cur = Math.max(cur, g1); });
  }
  function doorLeaf(x, z, ry, w = .86){ // a closed white panel door on a wall face
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
    box(w + .1, 2.18, .03, M.white, 0, 1.09, 0, { parent: g, cast: false });
    box(w - .04, 2.08, .04, std({ color: '#f7f6f2', roughness: .5 }), 0, 1.06, .01, { parent: g, cast: false });
    [[.62, .7], [1.5, .7]].forEach(([y, hh])=> box(w - .24, hh, .045, std({ color: '#efeee9', roughness: .5 }), 0, y, .015, { parent: g, cast: false }));
    box(.12, .02, .03, M.darkSteel, w / 2 - .14, 1.02, .05, { parent: g, cast: false });
    return g;
  }
  function aircon(x, y, z, ry){
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; scene.add(g);
    box(1.0, .3, .22, M.white, 0, 0, 0, { parent: g, round: .05 });
    box(.9, .03, .02, std({ color: '#d9d9d5' }), 0, -.1, .11, { parent: g, cast: false });
    return g;
  }
  function cup(x, y, z, parent, s = 1){
    const pts = [[0, 0], [.028, 0], [.032, .004], [.036, .05], [.039, .062], [.036, .062], [.033, .052], [0, .052]].map(p=> new THREE.Vector2(p[0] * s, p[1] * s));
    const m = new THREE.Mesh(new THREE.LatheGeometry(pts, 20), M.ceramic); m.position.set(x, y, z); m.castShadow = true; (parent || scene).add(m); return m;
  }
  function pitcher(x, y, z, parent){
    const pts = [[0, 0], [.035, 0], [.04, .01], [.038, .07], [.042, .1], [0, .1]].map(p=> new THREE.Vector2(p[0], p[1]));
    const m = new THREE.Mesh(new THREE.LatheGeometry(pts, 20), M.steel); m.position.set(x, y, z); m.castShadow = true; (parent || scene).add(m); return m;
  }
  const bagMats = ['#2E1A10', '#7A1E23', '#0E3B22', '#C9A04F', '#5A3A22', '#1F2A44', '#E9E1D0'].map(c=> std({ color: c, roughness: .55 }));
  function bag(x, y, z, k, ry = 0){
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; scene.add(g);
    box(.12, .2, .07, bagMats[k % bagMats.length], 0, .1, 0, { parent: g, round: .012 });
    box(.08, .05, .072, M.gold, 0, .13, 0, { parent: g, cast: false });
  }
  function plantPalm(x, z, s = 1){
    cyl(.17 * s, .13 * s, .38 * s, M.pot, x, .19 * s, z); cyl(.16 * s, .16 * s, .02, M.soil, x, .38 * s, z, { cast: false });
    const n = 12; for(let i = 0; i < n; i++){
      const a = i / n * Math.PI * 2 + rnd() * .3, tilt = .55 + rnd() * .55, len = (.75 + rnd() * .45) * s;
      const f = new THREE.Mesh(new THREE.PlaneGeometry(.26 * s, len), M.leaf); f.geometry.translate(0, len / 2, 0);
      f.position.set(x, .38 * s, z); f.rotation.set(0, a, 0); f.rotateX(tilt); f.castShadow = true; scene.add(f);
    }
    shadowBlob(x, z, .7 * s, .7 * s, .6);
    solid(x - .2 * s, z - .2 * s, x + .2 * s, z + .2 * s, 'plant');
  }
  function plantBush(x, y, z, s = .5, n = 6){
    for(let i = 0; i < n; i++){ const m = new THREE.Mesh(new THREE.IcosahedronGeometry((.12 + rnd() * .1) * s * 2, 1), i % 2 ? M.bush : M.bush2);
      m.position.set(x + (rnd() - .5) * .3 * s * 2, y + rnd() * .25 * s * 2, z + (rnd() - .5) * .3 * s * 2); m.castShadow = true; scene.add(m); }
  }

  /* ---------------- instanced furniture (chairs and tables, many of each) ---------------- */
  function chairGeo(){ // round-back wooden armchair, as in the drawing
    const parts = [];
    const seat = new RoundedBoxGeometry(.44, .045, .42, 2, .015); seat.translate(0, .45, 0); parts.push(seat);
    [[-.18, -.17], [.18, -.17], [-.18, .17], [.18, .17]].forEach(([a, b])=>{ const l = new THREE.CylinderGeometry(.017, .014, .45, 8); l.translate(a, .225, b); parts.push(l); });
    const ring = new THREE.TorusGeometry(.23, .018, 8, 28, Math.PI * 1.15); ring.rotateX(Math.PI / 2); ring.rotateY(Math.PI * 1.075); ring.translate(0, .72, .02); parts.push(ring);
    [-1, -.5, 0, .5, 1].forEach(k=>{ const t = k * .9; const sp = new THREE.CylinderGeometry(.011, .011, .27, 6); sp.translate(Math.sin(t) * .21, .585, -Math.cos(t) * .21 + .02); parts.push(sp); });
    [-.22, .22].forEach(a=>{ const p = new THREE.CylinderGeometry(.015, .015, .27, 6); p.translate(a, .585, .07); parts.push(p); });
    return mergeGeometries(parts.map(p=> p.index ? p.toNonIndexed() : p));
  }
  function stoolGeo(){
    const parts = [];
    const s = new THREE.CylinderGeometry(.19, .18, .06, 24); s.translate(0, .76, 0); parts.push(s);
    const p = new THREE.CylinderGeometry(.025, .03, .73, 10); p.translate(0, .37, 0); parts.push(p);
    const r = new THREE.TorusGeometry(.16, .012, 6, 24); r.rotateX(Math.PI / 2); r.translate(0, .3, 0); parts.push(r);
    const b = new THREE.CylinderGeometry(.2, .22, .025, 24); b.translate(0, .013, 0); parts.push(b);
    return mergeGeometries(parts.map(p=> p.index ? p.toNonIndexed() : p));
  }
  function tableGeo(w, d, h = .75){
    const parts = [];
    const top = new RoundedBoxGeometry(w, .04, d, 2, .012); top.translate(0, h - .02, 0); parts.push(top);
    const apron = new THREE.BoxGeometry(w - .1, .06, d - .1); apron.translate(0, h - .07, 0); parts.push(apron);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b])=>{ const l = new THREE.BoxGeometry(.045, h - .04, .045); l.translate(a * (w / 2 - .06), (h - .04) / 2, b * (d / 2 - .06)); parts.push(l); });
    return mergeGeometries(parts.map(p=> p.index ? p.toNonIndexed() : p));
  }
  const inst = {};
  function placeInstances(key, geo, mat, list){ // list: [x, z, ry]
    if(!list.length) return;
    const im = new THREE.InstancedMesh(geo, mat, list.length); im.castShadow = true; im.receiveShadow = true;
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
    list.forEach(([x, z, ry], i)=>{ e.set(0, ry || 0, 0); q.setFromEuler(e); m4.compose(new THREE.Vector3(x, 0, z), q, one); im.setMatrixAt(i, m4); });
    scene.add(im); inst[key] = im; return im;
  }

  /* ---------------- espresso machine, grinder, person ---------------- */
  function espressoMachine(x, top, z, ry, id, s = 1){
    const g = new THREE.Group(); g.position.set(x, top, z); g.rotation.y = ry; g.scale.setScalar(s); scene.add(g);
    [[-.34, -.2], [.34, -.2], [-.34, .2], [.34, .2]].forEach(([a, b])=> cyl(.025, .03, .04, M.black, a, .02, b, { parent: g, seg: 12 }));
    box(.06, .46, .56, M.steel, -.37, .27, 0, { parent: g, round: .025 });
    box(.06, .46, .56, M.steel, .37, .27, 0, { parent: g, round: .025 });
    box(.7, .24, .04, M.brushed, 0, .16, -.25, { parent: g });
    box(.8, .22, .56, M.steel, 0, .4, 0, { parent: g, round: .04 });
    box(.82, .025, .58, M.black, 0, .52, 0, { parent: g, round: .01 });
    box(.66, .15, .01, M.blackGloss, 0, .41, .282, { parent: g, round: .004 });
    const nm = textTex([{ t: 'RANGSAN', y: .55, font: '700 120px "IBM Plex Sans Thai", sans-serif', color: '#D9B25F' }], { w: 1024, h: 200 });
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(.3, .06), new THREE.MeshBasicMaterial({ map: nm, transparent: true })); plate.position.set(0, .42, .289); g.add(plate);
    box(.8, .012, .012, M.gold, 0, .305, .282, { parent: g, cast: false });
    [-.23, .23].forEach(gx=>{ const gm = new THREE.Mesh(new THREE.CircleGeometry(.045, 32), std({ map: gauge, roughness: .3 })); gm.position.set(gx, .41, .29); g.add(gm);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(.047, .006, 8, 32), M.steel); rim.position.set(gx, .41, .29); g.add(rim); });
    [-.17, .17].forEach((gx, i)=>{
      cyl(.06, .066, .06, M.steel, gx, .26, .14, { parent: g }); cyl(.052, .048, .035, M.brushed, gx, .215, .14, { parent: g }); cyl(.05, .042, .05, M.steel, gx, .175, .14, { parent: g });
      const hd = cyl(.015, .02, .2, M.black, gx, .18, .28, { parent: g, seg: 12 }); hd.rotation.x = Math.PI / 2 - .18;
      cyl(.012, .012, .03, M.steel, gx, .14, .14, { parent: g, seg: 10 });
      if(i === 1) W.parts[id + ':group'] = [gx, .27, .2, g]; else W.parts[id + ':pf'] = [gx, .16, .38, g];
    });
    box(.7, .04, .3, M.steel, 0, .06, .12, { parent: g, round: .01 });
    const gr = new THREE.Mesh(new THREE.PlaneGeometry(.66, .26), std({ map: grill, metalness: .8, roughness: .3 })); gr.rotation.x = -Math.PI / 2; gr.position.set(0, .082, .12); g.add(gr);
    cup(-.17, .083, .14, g); cup(.17, .083, .14, g);
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(.4, .36, .16), new THREE.Vector3(.45, .36, .2), new THREE.Vector3(.47, .22, .24), new THREE.Vector3(.47, .08, .26)]);
    const wand = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, .008, 8, false), M.steel); wand.castShadow = true; g.add(wand);
    box(.04, .05, .04, M.black, .41, .38, .17, { parent: g, round: .01 });
    W.parts[id + ':wand'] = [.47, .14, .26, g]; W.parts[id + ':gauge'] = [-.23, .41, .29, g];
    for(let i = 0; i < 6; i++) cup(-.3 + i * .12, .53, -.12 + (i % 2) * .1, g, 1.1);
    return g;
  }
  function grinder(x, top, z, ry, s = 1){
    const g = new THREE.Group(); g.position.set(x, top, z); g.rotation.y = ry; g.scale.setScalar(s); scene.add(g);
    box(.2, .06, .26, M.black, 0, .03, 0, { parent: g, round: .02 });
    box(.18, .36, .2, M.blackGloss, 0, .26, -.02, { parent: g, round: .03 });
    cyl(.06, .05, .08, M.brushed, 0, .48, -.02, { parent: g });
    const hop = new THREE.Mesh(new THREE.CylinderGeometry(.1, .05, .22, 24, 1, true), M.glass); hop.position.set(0, .62, -.02); g.add(hop);
    cyl(.085, .05, .12, M.bean, 0, .58, -.02, { parent: g });
    box(.06, .04, .07, M.steel, 0, .2, .1, { parent: g });
    return g;
  }
  function person(x, z, ry, tagName, opt = {}){
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
    [-.09, .09].forEach(lx=>{ const leg = new THREE.Mesh(new THREE.CapsuleGeometry(.065, .7, 6, 12), M.pants); leg.position.set(lx, .43, 0); leg.castShadow = true; g.add(leg); });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(.17, .45, 8, 16), opt.shirt || M.shirt); body.position.y = 1.12; body.scale.set(1, 1, .72); body.castShadow = true; g.add(body);
    box(.3, .62, .02, M.apron, 0, 1.0, .125, { parent: g, round: .008 });
    if(tagName){ const tag = textTex([{ t: tagName, y: .55, font: '700 110px "IBM Plex Sans Thai", sans-serif', color: '#0B2A15' }], { w: 512, h: 180, bg: '#F3D78E' });
      const tg = new THREE.Mesh(new THREE.PlaneGeometry(.12, .042), new THREE.MeshBasicMaterial({ map: tag })); tg.position.set(.07, 1.24, .14); g.add(tg); }
    const head = new THREE.Mesh(new THREE.SphereGeometry(.12, 24, 18), M.skin); head.position.y = 1.62; head.castShadow = true; g.add(head);
    const hair = new THREE.Mesh(new THREE.SphereGeometry(.125, 24, 18, 0, Math.PI * 2, 0, Math.PI / 2.1), M.hair); hair.position.y = 1.635; hair.rotation.x = -.25; g.add(hair);
    [-.045, .045].forEach(ex=>{ const e = new THREE.Mesh(new THREE.SphereGeometry(.012, 8, 6), M.hair); e.position.set(ex, 1.64, .11); g.add(e); });
    const smile = new THREE.Mesh(new THREE.TorusGeometry(.03, .006, 6, 16, Math.PI), M.hair); smile.rotation.z = Math.PI; smile.position.set(0, 1.585, .113); g.add(smile);
    const arms = [];
    [-1, 1].forEach(sd=>{ const sh = new THREE.Group(); sh.position.set(.22 * sd, 1.4, 0); g.add(sh);
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(.05, .5, 6, 12), opt.shirt || M.shirt); arm.position.y = -.3; arm.castShadow = true; sh.add(arm);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(.05, 12, 10), M.skin); hand.position.y = -.6; sh.add(hand);
      sh.rotation.z = sd * .08; arms.push(sh); });
    shadowBlob(x, z, .7, .7, .55);
    return { g, head, arms, body, baseYaw: ry };
  }

  /* ================= the building ================= */
  const XE = 12.5, ZS = 9.45; // east wall, street façade
  function buildShell(){
    // floor: one stone floor for the whole shop, 80 cm tiles
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(XE, ZS), M.floor); fl.rotation.x = -Math.PI / 2; fl.position.set(XE / 2, 0, ZS / 2); fl.receiveShadow = true; scene.add(fl); W.floors.push(fl);
    stone.repeat.set(XE / 1.6, ZS / 1.6);
    const ce = new THREE.Mesh(new THREE.PlaneGeometry(XE, ZS), M.ceiling); ce.rotation.x = Math.PI / 2; ce.position.set(XE / 2, H, ZS / 2); scene.add(ce);
    // outer walls
    wallX(0, 0, XE);                 // north
    wallZ(0, 0, ZS);                 // west
    wallZ(XE, 0, ZS);                // east
    // inner walls
    wallX(1.66, 0, 4.36);            // storage | room 1
    wallZ(4.36, 0, 6.7, [[5.06, 6.0]]); // room 1 | hall, with the room's door
    wallX(6.7, 0, 4.46);             // room 1 | room 2
    box(.68, H, T, M.wall, .34, H / 2, 3.3); solid(0, 3.23, .68, 3.37, 'wall'); // the short pier by the TV
    // the two piers either side of the entrance, and the glass street front
    [[4.46, 4.76], [7.8, 8.2]].forEach(([a, b])=>{ W.walls.push(box(b - a, H, 1.25, M.wall, (a + b) / 2, H / 2, 8.9)); solid(a, 8.28, b, 9.52, 'wall'); });
    const glassRun = (x0, x1, z, sill = .0)=>{
      const g = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, H - sill), M.glass); g.position.set((x0 + x1) / 2, sill + (H - sill) / 2, z); scene.add(g);
      for(let x = x0; x <= x1 + .01; x += (x1 - x0) / Math.max(1, Math.round((x1 - x0) / 1.4))) box(.06, H, .08, M.frame, x, H / 2, z, { cast: false });
      box(x1 - x0, .06, .08, M.frame, (x0 + x1) / 2, 2.35, z, { cast: false }); box(x1 - x0, .08, .1, M.frame, (x0 + x1) / 2, .04, z, { cast: false });
      solid(x0, z - .06, x1, z + .06, 'glass');
    };
    glassRun(0, 4.46, ZS); glassRun(8.2, XE, ZS);
    glassRun(4.76, 7.8, ZS);
    // entrance: two glass doors with long brass handles
    [[5.6, 6.27], [6.33, 7.0]].forEach(([a, b])=>{ box(.04, 2.2, .05, M.frame, a, 1.1, ZS - .05, { cast: false }); box(.04, 2.2, .05, M.frame, b, 1.1, ZS - .05, { cast: false }); });
    [6.22, 6.38].forEach(x=> box(.03, .9, .03, M.gold, x, 1.1, ZS - .1, { cast: false }));
    const mat = box(1.6, .012, .9, std({ color: '#2c2b28', roughness: 1 }), 6.3, .006, 8.95, { cast: false });
    // closed doors: storage (from the hall) and the back door on the north wall
    doorLeaf(4.36 + T / 2 + .016, .78, Math.PI / 2, .82);
    doorLeaf(8.0, T / 2 + .016, 0, .86);
    // air-conditioners
    aircon(5.85, 2.55, T / 2 + .12, 0); aircon(10.2, 2.55, T / 2 + .12, 0); aircon(T / 2 + .12, 2.35, 5.2, Math.PI / 2);
    // ceiling track lights over the café
    [1.5, 2.75, 4.05, 5.35].forEach(z=>{ [[4.75, 8.6], [9.7, 11.3]].forEach(([a, b])=>{
      box(b - a, .03, .04, M.white, (a + b) / 2, H - .03, z, { cast: false });
      for(let x = a + .35; x < b - .2; x += .9){ const s = cyl(.03, .04, .1, M.white, x, H - .1, z, { cast: false, seg: 12 }); s.rotation.x = .5;
        const l = new THREE.Mesh(new THREE.CircleGeometry(.028, 12), M.lamp); l.position.set(x, H - .15, z + .03); l.rotation.x = Math.PI / 2 + .5; scene.add(l); }
    }); });
    // downlights in the two classrooms
    [[1.3, 2.9], [3.2, 2.9], [1.3, 4.9], [3.2, 4.9], [1.3, 7.6], [3.3, 7.6], [1.3, 8.8], [3.3, 8.8]].forEach(([x, z])=>{
      const d = new THREE.Mesh(new THREE.CircleGeometry(.08, 24), M.lamp); d.rotation.x = Math.PI / 2; d.position.set(x, H - .005, z); scene.add(d); });
  }
  function buildOutside(){
    const walk = new THREE.Mesh(new THREE.PlaneGeometry(30, 3), std({ color: '#c9c4ba', roughness: .9 })); walk.rotation.x = -Math.PI / 2; walk.position.set(6, -.01, ZS + 1.5); walk.receiveShadow = true; scene.add(walk);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(40, 10), std({ color: '#55585b', roughness: .95 })); road.rotation.x = -Math.PI / 2; road.position.set(6, -.02, ZS + 8); scene.add(road);
    for(let x = -12; x < 26; x += 3){ const l = new THREE.Mesh(new THREE.PlaneGeometry(1.6, .12), std({ color: '#e8e4d8' })); l.rotation.x = -Math.PI / 2; l.position.set(x, -.01, ZS + 8); scene.add(l); }
    const back = new THREE.Mesh(new THREE.PlaneGeometry(46, 14), new THREE.MeshBasicMaterial({ fog: false, map: canvasTex(1600, 500, (g, w, h)=>{
      const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#a8cbe0'); sky.addColorStop(.7, '#e6eef0'); sky.addColorStop(1, '#d9d6cb'); g.fillStyle = sky; g.fillRect(0, 0, w, h);
      for(let i = 0; i < 14; i++){ const bw = 70 + rnd() * 140, bh = 120 + rnd() * 220, bx = rnd() * w; g.fillStyle = ['#e9e3d6', '#d8d2c4', '#cfc9bd', '#efe9de'][i % 4]; g.fillRect(bx, h - bh, bw, bh);
        g.fillStyle = 'rgba(80,90,100,.25)'; for(let yy = h - bh + 16; yy < h - 20; yy += 26) for(let xx = bx + 10; xx < bx + bw - 14; xx += 22) g.fillRect(xx, yy, 12, 14); }
      for(let i = 0; i < 26; i++){ const x = rnd() * w, r = 26 + rnd() * 40; g.fillStyle = ['#5b8a4a', '#4c7a3f', '#6d9a56'][i % 3]; g.beginPath(); g.arc(x, h - 90 - rnd() * 40, r, 0, 7); g.fill(); g.fillStyle = '#5a4530'; g.fillRect(x - 3, h - 90, 6, 90); }
    }) }));
    back.position.set(6, 6, ZS + 14); back.rotation.y = Math.PI; scene.add(back);
  }

  /* ---------- storage + ห้องที่ 1 (theory) ---------- */
  const SEATS = { lec: [], bar: [] };
  const chairs = [], blackChairs = [], tables = {}, stools = [];
  function buildLec(){
    // sink counter on the north wall
    box(2.7, .88, .62, M.white, 2.7, .44, 1.66 + T / 2 + .31); box(2.74, .04, .66, M.whiteTop, 2.7, .9, 1.66 + T / 2 + .33);
    box(.5, .02, .4, M.brushed, 1.65, .915, 2.06, { cast: false }); cyl(.012, .012, .25, M.steel, 1.65, 1.03, 1.86, { cast: false });
    box(.95, .32, .5, M.darkSteel, 3.25, 1.08, 2.04, { round: .02 }); // dish rack / dispenser
    for(let i = 0; i < 5; i++) cup(2.9 + i * .16, 1.24, 2.0, null, 1.2);
    solid(1.33, 1.66, 4.06, 2.42, 'counter'); shadowBlob(2.7, 2.1, 3.1, 1.0, .5);
    box(2.7, .6, .34, M.white, 2.7, 2.15, 1.66 + T / 2 + .17, { round: .01 }); // wall cabinets
    // TV on a floor stand, angled to the table
    const tv = new THREE.Group(); tv.position.set(.75, 0, 4.25); tv.rotation.y = Math.PI / 2 + .35; scene.add(tv);
    cyl(.025, .025, 1.2, M.black, 0, .6, -.05, { parent: tv, seg: 12 }); box(.5, .03, .4, M.black, 0, .015, 0, { parent: tv });
    box(1.34, .78, .05, M.blackGloss, 0, 1.4, 0, { parent: tv, round: .01 });
    const tvt = textTex([{ t: 'RANGSAN ACADEMY', y: .22, font: '600 52px "IBM Plex Sans Thai", sans-serif', color: '#D9B25F' }, { t: ME.tv || (ME.name ? `ยินดีต้อนรับ คุณ${ME.name}` : 'ห้องเรียนทฤษฎี'), y: .52, font: '700 86px "IBM Plex Sans Thai", sans-serif', color: '#ffffff' }, { t: ME.course || 'Barista Class', y: .8, font: '500 48px "IBM Plex Sans Thai", sans-serif', color: '#cfd8cf' }], { w: 1280, h: 720, bg: '#0B2A15' });
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.27, .72), new THREE.MeshBasicMaterial({ map: tvt })); scr.position.set(0, 1.4, .027); tv.add(scr);
    solid(.45, 3.95, 1.05, 4.55, 'tv'); W.tv = new THREE.Vector3(.75, 1.4, 4.25);
    // the long table, 8 black chairs
    const tx0 = 1.0, tx1 = 3.7, tz0 = 4.78, tz1 = 5.78;
    tables.long = [[ (tx0 + tx1) / 2, (tz0 + tz1) / 2, 0 ]];
    solid(tx0, tz0, tx1, tz1, 'table'); shadowBlob((tx0 + tx1) / 2, (tz0 + tz1) / 2, 3.3, 1.7, .7);
    [1.58, 2.23, 2.88, 3.48].forEach(x=>{ SEATS.lec.push({ x, z: 4.42, r: 0, face: [x, 5.2] }); });
    [1.58, 2.23, 2.88, 3.48].forEach(x=>{ SEATS.lec.push({ x, z: 6.14, r: Math.PI, face: [x, 5.2] }); });
    SEATS.lec.forEach(s=>{ blackChairs.push([s.x, s.z, s.r]);
      const near = s.z < 5 ? tz0 + .2 : tz1 - .2; box(.22, .012, .3, M.cream, s.x, .766, near, { cast: false }); cup(s.x + .2, .76, near, null, 1.1); }); // a notebook and a cup at each place
    plantBush(4.05, .0, 2.75, .45);
    // storage: shelves through its (closed) door — not visible, kept simple
    box(2.5, 1.5, .46, M.teak, 2.65, .75, PZ(155));
  }

  /* ---------- ห้องที่ 2 (bar training) ---------- */
  let machineA, machineB;
  function buildBar(){
    // grinder shelf along the west wall
    box(.92, .9, 2.3, M.teak, .6, .45, 8.0, { round: .01 }); box(.96, .04, 2.34, M.whiteTop, .6, .92, 8.0);
    solid(.07, 6.84, 1.08, 9.17, 'counter'); shadowBlob(.6, 8.0, 1.4, 2.8, .55);
    [7.15, 7.55, 7.95, 8.35, 8.75].forEach(z=> grinder(.6, .94, z, Math.PI / 2, .9));
    // cup cabinet at the window end
    box(.5, 1.15, .8, M.black, .4, .575, 9.0 - .05, { round: .01 });
    // the island: wood front, white top, two espresso machines facing the students' side (north)
    const ix0 = 2.48, ix1 = 4.4, iz0 = 7.3, iz1 = 8.15, top = .92;
    box(ix1 - ix0, top - .04, iz1 - iz0, M.teak, (ix0 + ix1) / 2, (top - .04) / 2, (iz0 + iz1) / 2, { round: .01 });
    box(ix1 - ix0 + .04, .04, iz1 - iz0 + .04, M.whiteTop, (ix0 + ix1) / 2, top - .02, (iz0 + iz1) / 2);
    solid(ix0, iz0, ix1, iz1, 'island'); shadowBlob((ix0 + ix1) / 2, (iz0 + iz1) / 2, 2.4, 1.4, .6);
    grinder(2.68, top, 7.7, Math.PI, .9);
    machineA = espressoMachine(3.22, top, 7.68, Math.PI, 'A', .78);
    machineB = espressoMachine(3.92, top, 7.68, Math.PI, 'B', .78);
    pitcher(2.85, top, 7.42); pitcher(4.28, top, 7.45); pitcher(4.3, top, 7.95);
    // six stools: three on the students' side, three on the window side
    [2.78, 3.38, 3.98].forEach(x=>{ SEATS.bar.push({ x, z: 7.0, r: 0, face: [x, 7.7] }); });
    [2.78, 3.38, 3.98].forEach(x=>{ SEATS.bar.push({ x, z: 8.5, r: Math.PI, face: [x, 7.7] }); });
    SEATS.bar.forEach(s=> stools.push([s.x, s.z, 0]));
  }

  /* ---------- the showcase cabinet (ตู้โชว์) ---------- */
  const CAB = { face: 4.95, back: 4.45, z0: 1.75, z1: 4.37, cols: 6, rows: 4, base: .14, rowH: .4 };
  CAB.cw = (CAB.z1 - CAB.z0) / CAB.cols; CAB.top = CAB.base + CAB.rows * CAB.rowH;
  function buildCabinet(){
    const sx = (CAB.face + CAB.back) / 2, d = CAB.face - CAB.back, zc = (CAB.z0 + CAB.z1) / 2, len = CAB.z1 - CAB.z0;
    box(.03, CAB.top + .06, len, M.teak, CAB.back + .015, (CAB.top + .06) / 2, zc);                // back
    for(let c = 0; c <= CAB.cols; c++) box(d, CAB.top - CAB.base, .03, M.teak, sx, (CAB.top + CAB.base) / 2, CAB.z0 + c * CAB.cw); // uprights
    for(let r = 0; r <= CAB.rows; r++) box(d, .03, len + .03, M.teak, sx, CAB.base + r * CAB.rowH, zc, { cast: r === CAB.rows }); // boards
    box(d + .02, CAB.base, len + .04, M.walnut, sx, CAB.base / 2, zc);                              // plinth
    box(d + .04, .05, len + .08, M.teak, sx + .01, CAB.top + .04, zc);                              // crown
    // on top: three coffee sacks and two plants, as in the shop
    [[zc - .55, '#c9b48a'], [zc, '#b9a273'], [zc + .55, '#c3ad80']].forEach(([z, c])=> box(.36, .26, .42, std({ color: c, roughness: 1 }), sx, CAB.top + .2, z, { round: .08 }));
    plantBush(sx, CAB.top + .1, CAB.z0 + .18, .3, 5); plantBush(sx, CAB.top + .1, CAB.z1 - .18, .3, 5);
    solid(4.43, CAB.z0, CAB.face, CAB.z1, 'shelf'); shadowBlob(sx + .1, zc, .9, 2.9, .55);
    W.labelsAt.push({ p: [sx + .2, CAB.top + .55, zc], t: '🛍 ตู้โชว์สินค้า RANGSAN', tag: true });
    // placeholder packs until the real stock is loaded
    W.cabPlaceholder = new THREE.Group(); scene.add(W.cabPlaceholder);
    W.cubbies = [];
    for(let r = 0; r < CAB.rows; r++) for(let c = 0; c < CAB.cols; c++){
      const zcC = CAB.z1 - (c + .5) * CAB.cw, yb = CAB.top - (r + 1) * CAB.rowH + .015; // column 0 is on the left as you face the case
      W.cubbies.push({ i: r * CAB.cols + c, zc: zcC, yb, w: CAB.cw, h: CAB.rowH });
      [-.06, .06].forEach((dz, k)=>{ const m = box(.07, .2, .12, bagMats[(r * 6 + c + k) % bagMats.length], CAB.face - .14, yb + .1, zcC + dz, { round: .012 }); W.cabPlaceholder.attach(m); });
    }
  }
  // put the real products into the cubbies: cells[i] = { name, price, out, packs:[{ img, skin, label, big }], badge }
  const texLoader = new THREE.TextureLoader();
  const texCache = new Map();
  function packTex(url){ if(texCache.has(url)) return texCache.get(url); const t = texLoader.load(url, tt=>{ tt.needsUpdate = true; if(W.onTex) W.onTex(); }); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ANISO; texCache.set(url, t); return t; }
  const SKIN = { black: ['#1d1c1b', '#d9b25f'], white: ['#f3f1ea', '#2b2b2b'], kraft: ['#c9a36d', '#3a2a1a'], gold: ['#c9a04f', '#2b2210'], red: ['#b3261e', '#fff3e0'], green: ['#2f7d3b', '#f4f1e6'], jar: ['#e9dcc0', '#3a2a1a'] };
  function bagTex(skin, label){ const [bg, fg] = SKIN[skin] || SKIN.white; const key = skin + '|' + label; if(texCache.has(key)) return texCache.get(key);
    const t = canvasTex(160, 240, (g, w, h)=>{ g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(0, 0, w, 18); g.fillStyle = 'rgba(0,0,0,.12)'; for(let x = 4; x < w; x += 8) g.fillRect(x, 0, 2, 14);
      g.fillStyle = fg; g.fillRect(18, 92, w - 36, 70); g.fillStyle = bg; g.font = '700 22px "IBM Plex Sans Thai", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const L = String(label).slice(0, 10); g.fillText(L, w / 2, 127); });
    texCache.set(key, t); return t; }
  function cardTex(name, price, out){ return canvasTex(560, 170, (g, w, h)=>{
    g.fillStyle = '#1f3a5f'; const r = 18; g.beginPath(); g.moveTo(r, 0); g.arcTo(w, 0, w, h, r); g.arcTo(w, h, 0, h, r); g.arcTo(0, h, 0, 0, r); g.arcTo(0, 0, w, 0, r); g.fill();
    g.fillStyle = '#fff'; g.font = '700 50px "IBM Plex Sans Thai", sans-serif'; g.textBaseline = 'middle'; const nm = name.length > 15 ? name.slice(0, 14) + '…' : name; g.fillText(nm, 24, 52);
    g.fillStyle = out ? '#ff8a8a' : '#f3d78e'; g.font = '700 46px "IBM Plex Sans Thai", sans-serif'; g.fillText(out ? 'หมดชั่วคราว' : price, 24, 122); }); }
  function pillTex(text, warn){ return canvasTex(260, 90, (g, w, h)=>{ g.fillStyle = warn ? '#F3D78E' : '#ffffff'; g.beginPath(); g.arc(45, 45, 45, Math.PI / 2, Math.PI * 1.5); g.arc(w - 45, 45, 45, -Math.PI / 2, Math.PI / 2); g.fill();
    g.fillStyle = '#1d1a16'; g.font = '700 46px "IBM Plex Sans Thai", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, 48); }); }
  W.cabHits = [];
  function fillCabinet(cells){
    if(W.cabFill){ scene.remove(W.cabFill); }
    W.cabFill = new THREE.Group(); scene.add(W.cabFill); W.cabPlaceholder.visible = false; W.cabHits = [];
    const rotY = Math.PI / 2, add = (m)=>{ W.cabFill.add(m); return m; };
    W.cubbies.forEach(cb=>{
      const cell = cells[cb.i];
      const hit = new THREE.Mesh(new THREE.BoxGeometry(.5, cb.h - .03, cb.w - .03), new THREE.MeshBasicMaterial({ visible: false }));
      hit.position.set(CAB.face - .22, cb.yb + cb.h / 2, cb.zc); hit.userData.cell = cb.i; hit.userData.empty = !cell; add(hit); W.cabHits.push(hit);
      if(!cell) return;
      const packs = cell.out ? [] : cell.packs.slice(-2);
      if(packs.length === 1) packs.unshift(Object.assign({}, packs[0], { behind: true }));
      packs.forEach((pk, k)=>{
        const hgt = pk.big ? .27 : .21, wid = hgt * .66;
        const mat = new THREE.MeshStandardMaterial({ map: pk.img ? packTex(pk.img) : bagTex(pk.skin, pk.label), alphaTest: .4, roughness: .6, side: THREE.DoubleSide });
        if(pk.gone){ mat.color.setRGB(.42, .42, .42); mat.transparent = true; mat.opacity = .55; } // a sold-out size: dimmed but still on the shelf
        const m = new THREE.Mesh(new THREE.PlaneGeometry(wid, hgt), mat); m.rotation.y = rotY;
        const dz = packs.length > 1 ? (k === 0 ? .055 : -.05) : 0, dx = pk.behind ? -.07 : 0;
        m.position.set(CAB.face - .2 + dx + (k === packs.length - 1 ? .04 : 0), cb.yb + hgt / 2 + .005, cb.zc + dz); add(m);
      });
      const card = new THREE.Mesh(new THREE.PlaneGeometry(.27, .082), new THREE.MeshStandardMaterial({ map: cardTex(cell.name, cell.price, cell.out), roughness: .5 }));
      card.rotation.y = rotY; card.position.set(CAB.face - .015, cb.yb + .06, cb.zc + .055); add(card);
      if(cell.badge && !cell.out){ const pill = new THREE.Mesh(new THREE.PlaneGeometry(.1, .035), new THREE.MeshBasicMaterial({ map: pillTex(cell.badge, cell.low), transparent: true }));
        pill.rotation.y = rotY; pill.position.set(CAB.face - .1, cb.yb + .3, cb.zc - .07); add(pill); }
      if(cell.out){ const st = new THREE.Mesh(new THREE.PlaneGeometry(.26, .08), new THREE.MeshBasicMaterial({ transparent: true, map: canvasTex(400, 120, (g, w, h)=>{ g.translate(w / 2, h / 2); g.rotate(-.12); g.strokeStyle = 'rgba(243,215,142,.85)'; g.setLineDash([14, 9]); g.lineWidth = 5; g.strokeRect(-170, -42, 340, 84); g.fillStyle = 'rgba(243,215,142,.95)'; g.font = '700 52px "IBM Plex Sans Thai", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('หมดชั่วคราว', 0, 4); }) }));
        st.rotation.y = rotY; st.position.set(CAB.face - .2, cb.yb + .22, cb.zc); add(st); }
    });
  }
  W.CAB = CAB;

  /* ---------- the café hall ---------- */
  function buildHall(){
    // the RANGSAN showcase (ตู้โชว์): the same 6-across cubby case as the app's cabinet, against room 1's wall, facing the café
    buildCabinet();
    // dining tables: a two-top by the back door, a column of three, a column of three long tables
    const T2 = [];
    T2.push([PX(689), PZ(150), 0, .58, .76, [[PX(632), PZ(150), Math.PI / 2], [PX(746), PZ(150), -Math.PI / 2]]]);
    [296, 456, 614].forEach(y=>{ const cz = PZ(y + 40); T2.push([PX(637), cz, 0, .64, .8, [[PX(637), cz - .56, 0], [PX(637), cz + .56, Math.PI]]]); });
    [[258, 125], [416, 116], [578, 118]].forEach(([y, h])=>{ const cz = PZ(y + h / 2), d = h / 100; T2.push([PX(791), cz, 0, .62, d,
      [[PX(733), cz - d / 2 + .3, Math.PI / 2], [PX(733), cz + d / 2 - .3, Math.PI / 2], [PX(849), cz - d / 2 + .3, -Math.PI / 2], [PX(849), cz + d / 2 - .3, -Math.PI / 2]]]); });
    // window seats
    [[925, 790], [1085, 790]].forEach(([x, y])=>{ const cx = PX(x + 30), cz = PZ(y + 65); T2.push([cx, cz, 0, .6, 1.3,
      [[cx - .55, cz - .33, Math.PI / 2], [cx - .55, cz + .33, Math.PI / 2], [cx + .55, cz - .33, -Math.PI / 2], [cx + .55, cz + .33, -Math.PI / 2]]]); });
    T2.forEach(([x, z, r, w, d, cs])=>{
      const key = `${w}x${d.toFixed(2)}`; (tables[key] = tables[key] || { w, d, list: [] }).list.push([x, z, r]);
      solid(x - w / 2, z - d / 2, x + w / 2, z + d / 2, 'table'); shadowBlob(x, z, w + .9, d + .9, .65);
      cs.forEach(c=> chairs.push(c));
      const card = box(.07, .1, .02, M.white, x, .8, z, { cast: false }); card.rotation.y = .4;
      cup(x - .12, .75, z - .1); if(d > 1) cup(x + .1, .75, z + .25);
    });
    plantPalm(PX(540), PZ(508), 1.1); plantPalm(PX(916), PZ(690), 1.2); plantPalm(PX(548), PZ(890), .85); plantPalm(PX(826), PZ(890), .85); plantPalm(PX(1132), PZ(736), 1);
  }

  /* ---------- the café bar (behind it is staff only) ---------- */
  function buildCounter(){
    // main bar: wood slats to the café, white top
    const bx0 = 8.84, bx1 = 9.68, bz0 = 2.16, bz1 = 5.82;
    box(.06, 1.0, bz1 - bz0, M.slats, bx0 + .03, .5, (bz0 + bz1) / 2);
    box(bx1 - bx0 - .06, .96, bz1 - bz0, M.white, (bx0 + bx1) / 2 + .03, .48, (bz0 + bz1) / 2);
    box(bx1 - bx0 + .08, .05, bz1 - bz0 + .04, M.whiteTop, (bx0 + bx1) / 2, 1.0, (bz0 + bz1) / 2);
    box(.06, 1.25, 1.1, M.slats, bx0 + .03, .625, PZ(300)); // the taller pillar end
    // the front counter along the window seats, with the till and a cake case
    const fz0 = 5.84, fz1 = 6.56;
    box(XE - .9 - bx0, .06, .06, M.slats, (bx0 + XE - .9) / 2, .5, fz1 + .03);
    box(XE - .9 - bx0, 1.0, .06, M.slats, (bx0 + XE - .9) / 2, .5, fz1 - .03);
    box(XE - .9 - bx0, .96, fz1 - fz0 - .06, M.white, (bx0 + XE - .9) / 2, .48, (fz0 + fz1) / 2 - .03);
    box(XE - .9 - bx0 + .04, .05, fz1 - fz0 + .04, M.whiteTop, (bx0 + XE - .9) / 2, 1.0, (fz0 + fz1) / 2);
    box(.3, .22, .24, M.black, PX(1061), 1.14, PZ(660), { round: .02 }); box(.26, .18, .01, M.screen, PX(1061), 1.18, PZ(660) - .12);
    const cake = box(.58, .42, .42, M.glass, PX(1135), 1.235, PZ(661)); box(.58, .04, .42, M.steel, PX(1135), 1.045, PZ(661));
    solid(bx0, bz0, bx1, fz1, 'bar'); solid(bx0, fz0, XE - .9, fz1, 'bar'); shadowBlob(9.3, 4.2, 1.4, 4.4, .5);
    // the café's own machine and grinders on the main bar (backs to the café)
    espressoMachine(9.36, 1.02, PZ(555), -Math.PI / 2, 'C', .9);
    grinder(9.3, 1.02, PZ(470), -Math.PI / 2, .85); grinder(9.3, 1.02, PZ(430), -Math.PI / 2, .85);
    for(let i = 0; i < 5; i++) cup(9.2 + (i % 2) * .12, 1.03, PZ(640) + i * .08);
    // back counter, kitchen, fridge
    box(.98, .9, 2.24, M.white, PX(1133), .45, PZ(500)); box(1.02, .04, 2.28, M.whiteTop, PX(1133), .92, PZ(500));
    box(.6, .5, .5, M.darkSteel, PX(1134), 1.19, PZ(430), { round: .02 });
    box(.82, .9, 1.66, M.white, PX(1143), .45, PZ(289)); box(.86, .04, 1.7, M.whiteTop, PX(1143), .92, PZ(289));
    box(.5, .3, .4, M.black, PX(1140), 1.09, PZ(244), { round: .02 }); box(.5, .36, .5, M.darkSteel, PX(1143), 1.12, PZ(326), { round: .02 });
    box(1.32, 1.9, 1.28, M.darkSteel, PX(1166), .95, PZ(128), { round: .02 });
    box(.02, 1.6, .02, M.steel, PX(1166) - .2, 1.0, PZ(128) + .65); box(.02, 1.6, .02, M.steel, PX(1166) + .2, 1.0, PZ(128) + .65);
    solid(9.6, 0, XE, 5.9, 'staff');
    W.barista = person(PX(1055), PZ(585), Math.PI, null, { shirt: std({ color: '#222', roughness: .85 }) });
    // slatted planter screens on the east wall, with climbing plants
    [[1.2, 3.15], [3.8, 5.85], [6.8, 9.05]].forEach(([a, b])=>{
      box(.08, 2.2, b - a, M.slats, XE - T / 2 - .05, 1.3, (a + b) / 2);
      box(.4, .35, b - a, M.teak, XE - T / 2 - .25, .175, (a + b) / 2);
      for(let z = a + .2; z < b; z += .45) plantBush(XE - .32, .35 + rnd() * 1.4, z, .35, 3);
    });
    solid(XE - .5, 6.8, XE, 9.05, 'planter');
  }

  /* ---------------- lights ---------------- */
  function buildLights(){
    scene.add(new THREE.HemisphereLight('#fffaf2', '#a89c8a', .72));
    const sun = new THREE.DirectionalLight('#fff0d8', 2.6);
    sun.position.set(12, 11, 22); sun.target.position.set(6, 0, 4.5); scene.add(sun.target);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .025; sun.shadow.radius = 3;
    Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 50 }); scene.add(sun);
    [[6.4, 2.6, 2.4, 1.5], [6.4, 2.6, 6.2, 1.5], [10.4, 2.6, 7.8, 1.2], [2.4, 2.6, 3.6, 1.6], [2.4, 2.6, 7.9, 1.6], [10.2, 2.6, 3.6, 1.0]].forEach(([x, y, z, i])=>{
      const l = new THREE.PointLight('#ffecd2', i * .85, 7.5, 1.4); l.position.set(x, y, z); scene.add(l); });
  }

  /* ---------------- build ---------------- */
  function build(){
    buildShell(); buildOutside(); buildLec(); buildBar(); buildHall(); buildCounter(); buildLights();
    placeInstances('chairs', chairGeo(), M.chair, chairs);
    placeInstances('blackChairs', chairGeo(), M.blackChair, blackChairs);
    placeInstances('stools', stoolGeo(), M.blackChair, stools);
    Object.keys(tables).forEach(k=>{ const t = tables[k]; if(k === 'long') placeInstances('long', tableGeo(2.7, 1.0, .75), M.walnut, t); else placeInstances(k, tableGeo(t.w, t.d), M.walnut, t.list); });
    W.machineA = machineA; W.machineB = machineB; W.seats = SEATS;
    return W;
  }

  /* ---------------- navigation: walkable regions and a small waypoint graph ---------------- */
  const ZONES = { lec: [0, 1.66, 4.36, 6.7], bar: [0, 6.7, 4.46, ZS], hall: [4.36, 0, 8.84, ZS], window: [8.84, 6.56, XE, ZS] };
  const regionOf = (p)=> p.x < 4.4 ? (p.z < 6.7 ? 'lec' : 'bar') : 'hall';
  // nodes chosen in open floor; edges are any pair that can see each other
  const NODES = [
    [6.3, 8.85], [6.3, 7.55], [5.15, 7.45], [5.15, 6.2], [5.05, 5.55], [7.0, 7.4], [8.45, 7.4], [8.45, 4.2], [6.55, 1.95], [5.3, 1.3], [7.6, 1.0], [10.1, 7.2], [10.1, 8.9],
    [4.75, 7.02], [4.05, 7.02], [2.3, 7.02], [1.6, 7.4], [1.6, 8.6], [2.3, 8.65], [4.1, 8.6],
    [4.1, 5.55], [4.08, 4.32], [4.08, 6.38], [2.4, 4.0], [1.2, 3.0], [3.0, 3.1], [2.4, 6.38], [1.0, 6.38]
  ].map(([x, z])=> new THREE.Vector3(x, 0, z));
  let R = .2;
  function blocked(x, z, r = R){ for(const s of W.solids){ if(x > s.x0 - r && x < s.x1 + r && z > s.z0 - r && z < s.z1 + r) return true; } return x < .07 + r || x > XE - .07 - r || z < .07 + r || z > ZS - .07 - r; }
  function clearLine(a, b, r = R * .9){ const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(2, Math.ceil(d / .08)); for(let i = 0; i <= n; i++){ const t = i / n; if(blocked(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t, r)) return false; } return true; }
  let EDGES = null;
  function graph(){ if(EDGES) return EDGES; EDGES = NODES.map(()=> []); for(let i = 0; i < NODES.length; i++) for(let j = i + 1; j < NODES.length; j++) if(clearLine(NODES[i], NODES[j])){ const d = NODES[i].distanceTo(NODES[j]); EDGES[i].push([j, d]); EDGES[j].push([i, d]); } return EDGES; }
  function route(from, to){
    if(clearLine(from, to)) return [from.clone(), to.clone()];
    const E = graph();
    const near = (p)=> NODES.map((n, i)=> [i, n.distanceTo(p)]).filter(([i])=> clearLine(p, NODES[i])).sort((a, b)=> a[1] - b[1]);
    const S = near(from), G = near(to); if(!S.length || !G.length) return [from.clone(), to.clone()];
    const goal = new Map(G.map(([i, d])=> [i, d]));
    const dist = new Array(NODES.length).fill(Infinity), prev = new Array(NODES.length).fill(-1), done = new Array(NODES.length).fill(false);
    S.forEach(([i, d])=>{ dist[i] = Math.min(dist[i], d); });
    let best = Infinity, bestI = -1;
    for(;;){ let u = -1, du = Infinity; for(let i = 0; i < NODES.length; i++) if(!done[i] && dist[i] < du){ du = dist[i]; u = i; } if(u < 0) break; done[u] = true;
      if(goal.has(u) && du + goal.get(u) < best){ best = du + goal.get(u); bestI = u; }
      E[u].forEach(([v, w])=>{ if(du + w < dist[v]){ dist[v] = du + w; prev[v] = u; } }); }
    if(bestI < 0) return [from.clone(), to.clone()];
    const path = []; for(let i = bestI; i >= 0; i = prev[i]) path.unshift(NODES[i].clone());
    return [from.clone(), ...path, to.clone()];
  }

  return { build, fillCabinet, M, W, ZONES, regionOf, route, blocked, clearLine, setRadius: r=> { R = r; EDGES = null; }, person, cup, box, textTex, canvasTex, shadowBlob, rnd,
    START: { pos: new THREE.Vector3(6.3, 0, 8.85), yaw: 0 }, BOUNDS: [0, 0, XE, ZS], XE, ZS, H };
}
