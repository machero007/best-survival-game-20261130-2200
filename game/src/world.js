// The island of Ember Isle: terrain, pond, trees, rocks, berry bushes,
// sky, sun, moon and stars, plus the campfire and shelter the player builds.
// Everything is placed with a seeded RNG so seed 1 always builds the same isle.
window.Ember = window.Ember || {};

Ember.createWorld = function (scene, rng) {
  const T = THREE;
  const world = {
    resources: [],      // { kind, group, x, z, hp, maxHp, alive, baseY }
    campfires: [],      // { group, x, z, light, flame, flame2, radius }
    shelters: [],       // { group, x, z }
    falling: [],        // resources animating their fall
    pond: { x: 15, z: -11, r: 6.5 },
    islandR: 38,
  };

  // --- materials (shared, cheap Lambert) -------------------------------
  const M = {
    grass: new T.MeshLambertMaterial({ color: 0x5da244 }),
    sand: new T.MeshLambertMaterial({ color: 0xd9c078 }),
    sea: new T.MeshLambertMaterial({ color: 0x2e6f9e }),
    pond: new T.MeshLambertMaterial({ color: 0x4fa8c9 }),
    trunk: new T.MeshLambertMaterial({ color: 0x6b4a2a }),
    pine: new T.MeshLambertMaterial({ color: 0x2e6b34 }),
    leaf: new T.MeshLambertMaterial({ color: 0x4c8a3d }),
    leaf2: new T.MeshLambertMaterial({ color: 0x6aa84f }),
    rock: new T.MeshLambertMaterial({ color: 0x8a8d94 }),
    rockDark: new T.MeshLambertMaterial({ color: 0x6e7178 }),
    berryLeaf: new T.MeshLambertMaterial({ color: 0x3d7a33 }),
    berry: new T.MeshLambertMaterial({ color: 0xd23b4e }),
    log: new T.MeshLambertMaterial({ color: 0x7a5230 }),
    fire: new T.MeshBasicMaterial({ color: 0xff8c1a }),
    fireCore: new T.MeshBasicMaterial({ color: 0xffd23e }),
    shelter: new T.MeshLambertMaterial({ color: 0x9c6b3f }),
    shelterRoof: new T.MeshLambertMaterial({ color: 0x7d5a34 }),
  };

  // --- ground, shore, sea, pond ----------------------------------------
  const grass = new T.Mesh(new T.CircleGeometry(world.islandR, 48), M.grass);
  grass.rotation.x = -Math.PI / 2;
  grass.receiveShadow = true;
  scene.add(grass);

  const shore = new T.Mesh(new T.RingGeometry(world.islandR - 1.5, world.islandR + 7, 48), M.sand);
  shore.rotation.x = -Math.PI / 2;
  shore.position.y = -0.05;
  shore.receiveShadow = true;
  scene.add(shore);

  const sea = new T.Mesh(new T.CircleGeometry(260, 48), M.sea);
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = -0.35;
  scene.add(sea);

  const pondMesh = new T.Mesh(new T.CircleGeometry(world.pond.r, 32), M.pond);
  pondMesh.rotation.x = -Math.PI / 2;
  pondMesh.position.set(world.pond.x, 0.06, world.pond.z);
  scene.add(pondMesh);

  // --- placement helper -------------------------------------------------
  function scatterPos(minR, maxR) {
    for (let tries = 0; tries < 60; tries++) {
      const a = rng.range(0, Math.PI * 2);
      const r = rng.range(minR, maxR);
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const dx = x - world.pond.x;
      const dz = z - world.pond.z;
      if (dx * dx + dz * dz < (world.pond.r + 2.5) * (world.pond.r + 2.5)) continue;
      let ok = true;
      for (const res of world.resources) {
        const ox = res.x - x;
        const oz = res.z - z;
        if (ox * ox + oz * oz < 3.2 * 3.2) { ok = false; break; }
      }
      if (ok) return { x: x, z: z };
    }
    return null;
  }

  function shadowed(mesh) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  // --- trees -------------------------------------------------------------
  function makeTree(x, z) {
    const g = new T.Group();
    const h = rng.range(2.6, 3.6);
    const trunk = shadowed(new T.Mesh(new T.CylinderGeometry(0.22, 0.32, 1.6, 7), M.trunk));
    trunk.position.y = 0.8;
    g.add(trunk);
    if (rng.chance(0.55)) {
      // pine: stacked cones
      for (let i = 0; i < 3; i++) {
        const cone = shadowed(new T.Mesh(new T.ConeGeometry(1.5 - i * 0.38, 1.5, 8), M.pine));
        cone.position.y = 1.6 + i * 0.95;
        g.add(cone);
      }
    } else {
      // leafy tree: blob canopy
      const blobs = [[0, 2.6, 0, 1.35], [0.8, 2.1, 0.3, 0.9], [-0.7, 2.2, -0.2, 0.95]];
      blobs.forEach(function (b, i) {
        const s = shadowed(new T.Mesh(new T.IcosahedronGeometry(b[3], 0), i === 0 ? M.leaf : M.leaf2));
        s.position.set(b[0], b[1], b[2]);
        g.add(s);
      });
    }
    g.position.set(x, 0, z);
    g.scale.setScalar(rng.range(0.9, 1.25));
    scene.add(g);
    world.resources.push({ kind: 'tree', group: g, x: x, z: z, hp: 3, maxHp: 3, alive: true, sway: rng.range(0, 6.28) });
  }

  function makeRock(x, z) {
    const g = new T.Group();
    const rock = shadowed(new T.Mesh(new T.DodecahedronGeometry(rng.range(0.7, 1.15), 0), rng.chance(0.5) ? M.rock : M.rockDark));
    rock.position.y = 0.45;
    rock.scale.y = 0.75;
    rock.rotation.y = rng.range(0, 6.28);
    g.add(rock);
    const pebble = shadowed(new T.Mesh(new T.DodecahedronGeometry(0.35, 0), M.rockDark));
    pebble.position.set(0.7, 0.18, 0.4);
    g.add(pebble);
    g.position.set(x, 0, z);
    scene.add(g);
    world.resources.push({ kind: 'rock', group: g, x: x, z: z, hp: 2, maxHp: 2, alive: true, sway: 0 });
  }

  function makeBush(x, z) {
    const g = new T.Group();
    for (let i = 0; i < 3; i++) {
      const leaf = shadowed(new T.Mesh(new T.IcosahedronGeometry(rng.range(0.55, 0.8), 0), M.berryLeaf));
      leaf.position.set(rng.range(-0.5, 0.5), 0.5, rng.range(-0.5, 0.5));
      g.add(leaf);
    }
    for (let i = 0; i < 6; i++) {
      const b = new T.Mesh(new T.SphereGeometry(0.11, 6, 6), M.berry);
      const a = rng.range(0, Math.PI * 2);
      b.position.set(Math.cos(a) * 0.65, rng.range(0.45, 0.95), Math.sin(a) * 0.65);
      g.add(b);
    }
    g.position.set(x, 0, z);
    scene.add(g);
    world.resources.push({ kind: 'bush', group: g, x: x, z: z, hp: 1, maxHp: 1, alive: true, sway: rng.range(0, 6.28) });
  }

  for (let i = 0; i < 26; i++) { const p = scatterPos(7, 34); if (p) makeTree(p.x, p.z); }
  for (let i = 0; i < 16; i++) { const p = scatterPos(7, 34); if (p) makeRock(p.x, p.z); }
  for (let i = 0; i < 12; i++) { const p = scatterPos(7, 33); if (p) makeBush(p.x, p.z); }

  // A couple of starter trees close to the spawn so the first minutes flow.
  makeTree(3.5, -4.5);
  makeTree(-4.5, 3.5);
  makeRock(5.5, 4.5);
  makeBush(-5.5, -4.0);

  // --- target ring (shows which resource the player is about to gather) --
  const ring = new T.Mesh(
    new T.RingGeometry(0.9, 1.1, 24),
    new T.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.9, side: T.DoubleSide })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.08;
  ring.visible = false;
  scene.add(ring);
  world.targetRing = ring;

  // --- sky, sun, moon, stars ---------------------------------------------
  const sky = {
    day: new T.Color(0x7ec0ee),
    dawn: new T.Color(0xff9a5c),
    night: new T.Color(0x0b1230),
    tmp: new T.Color(),
  };
  scene.background = new T.Color(0x7ec0ee);
  scene.fog = new T.Fog(0x7ec0ee, 45, 140);

  const sunMesh = new T.Mesh(new T.SphereGeometry(3, 16, 16), new T.MeshBasicMaterial({ color: 0xffdf6b }));
  scene.add(sunMesh);
  const moonMesh = new T.Mesh(new T.SphereGeometry(2.2, 16, 16), new T.MeshBasicMaterial({ color: 0xdde6f5 }));
  scene.add(moonMesh);

  const starGeo = new T.BufferGeometry();
  const starPos = [];
  for (let i = 0; i < 420; i++) {
    const a = rng.range(0, Math.PI * 2);
    const e = rng.range(0.12, 1.4);
    const r = 190;
    starPos.push(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r);
  }
  starGeo.setAttribute('position', new T.Float32BufferAttribute(starPos, 3));
  const starMat = new T.PointsMaterial({ color: 0xffffff, size: 3.0, transparent: true, opacity: 0 });
  const stars = new T.Points(starGeo, starMat);
  scene.add(stars);

  // --- campfire & shelter builders ---------------------------------------
  world.buildCampfire = function (x, z) {
    const g = new T.Group();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const stone = shadowed(new T.Mesh(new T.DodecahedronGeometry(0.28, 0), M.rockDark));
      stone.position.set(Math.cos(a) * 0.85, 0.14, Math.sin(a) * 0.85);
      stone.scale.y = 0.6;
      g.add(stone);
    }
    for (let i = 0; i < 3; i++) {
      const log = shadowed(new T.Mesh(new T.CylinderGeometry(0.09, 0.09, 1.1, 6), M.log));
      const a = (i / 3) * Math.PI * 2;
      log.position.set(Math.cos(a) * 0.22, 0.42, Math.sin(a) * 0.22);
      log.rotation.z = Math.cos(a) * 0.6;
      log.rotation.x = -Math.sin(a) * 0.6;
      g.add(log);
    }
    const flame = new T.Mesh(new T.ConeGeometry(0.42, 1.1, 8), M.fire);
    flame.position.y = 0.85;
    g.add(flame);
    const flameCore = new T.Mesh(new T.ConeGeometry(0.22, 0.7, 8), M.fireCore);
    flameCore.position.y = 0.8;
    g.add(flameCore);
    const light = new T.PointLight(0xff8c2a, 22, 26, 1.6);
    light.position.y = 1.6;
    g.add(light);
    g.position.set(x, 0, z);
    scene.add(g);
    const fire = { group: g, x: x, z: z, light: light, flame: flame, flame2: flameCore, radius: 9 };
    world.campfires.push(fire);
    return fire;
  };

  world.buildShelter = function (x, z, rotY) {
    const g = new T.Group();
    const roofL = shadowed(new T.Mesh(new T.BoxGeometry(2.6, 0.12, 2.2), M.shelterRoof));
    roofL.position.set(-0.62, 0.95, 0);
    roofL.rotation.z = 0.62;
    g.add(roofL);
    const roofR = shadowed(new T.Mesh(new T.BoxGeometry(2.6, 0.12, 2.2), M.shelterRoof));
    roofR.position.set(0.62, 0.95, 0);
    roofR.rotation.z = -0.62;
    g.add(roofR);
    const back = shadowed(new T.Mesh(new T.BoxGeometry(0.12, 1.5, 2.2), M.shelter));
    back.position.set(-1.15, 0.75, 0);
    g.add(back);
    const pole = shadowed(new T.Mesh(new T.CylinderGeometry(0.08, 0.08, 2.2, 6), M.log));
    pole.rotation.x = Math.PI / 2;
    pole.position.set(0, 1.75, 0);
    g.add(pole);
    g.position.set(x, 0, z);
    g.rotation.y = rotY || 0;
    scene.add(g);
    const s = { group: g, x: x, z: z };
    world.shelters.push(s);
    return s;
  };

  // --- resource feedback ---------------------------------------------------
  world.shakeResource = function (res) {
    res.shakeT = 0.25;
  };
  world.fellResource = function (res) {
    res.alive = false;
    world.falling.push({ res: res, t: 0 });
  };
  world.hideBerries = function (res) {
    res.group.children.forEach(function (c) {
      if (c.material === M.berry) c.visible = false;
    });
  };

  // --- per-frame update ----------------------------------------------------
  // t: time of day in [0,1). 0 = dawn, 0.25 = noon, 0.5 = dusk, 0.75 = midnight.
  world.update = function (dt, t, elapsed) {
    const sunElev = Math.sin(t * Math.PI * 2); // -1..1, 1 at noon
    const dayF = Math.max(0, Math.min(1, sunElev * 2.2 + 0.25));
    const duskF = Math.max(0, 1 - Math.abs(sunElev) * 4);

    sky.tmp.copy(sky.night).lerp(sky.day, dayF);
    if (duskF > 0) sky.tmp.lerp(sky.dawn, duskF * 0.55);
    scene.background.copy(sky.tmp);
    scene.fog.color.copy(sky.tmp);

    const ang = t * Math.PI * 2;
    sunMesh.position.set(Math.cos(ang) * 120, Math.sin(ang) * 110 + 8, 40);
    moonMesh.position.set(-Math.cos(ang) * 120, -Math.sin(ang) * 110 + 8, -40);
    sunMesh.visible = sunElev > -0.12;
    moonMesh.visible = sunElev < 0.12;
    starMat.opacity = Math.max(0, Math.min(1, -sunElev * 2.2));

    // tree sway + shake
    for (const res of world.resources) {
      if (!res.alive) continue;
      if (res.shakeT > 0) {
        res.shakeT -= dt;
        res.group.rotation.z = Math.sin(elapsed * 40) * 0.06 * (res.shakeT / 0.25);
      } else {
        res.group.rotation.z = Math.sin(elapsed * 0.7 + res.sway) * 0.012;
      }
    }
    // falling trees/rocks tip over and sink
    for (let i = world.falling.length - 1; i >= 0; i--) {
      const f = world.falling[i];
      f.t += dt;
      const k = Math.min(1, f.t / 0.9);
      f.res.group.rotation.z = k * 1.35;
      f.res.group.position.y = -k * 0.4;
      if (f.t > 1.4) {
        scene.remove(f.res.group);
        world.falling.splice(i, 1);
      }
    }
    // campfire flames flicker
    for (const fire of world.campfires) {
      const fl = 0.9 + Math.sin(elapsed * 11 + fire.x) * 0.12 + Math.sin(elapsed * 23 + fire.z) * 0.08;
      fire.flame.scale.set(fl, 0.85 + Math.sin(elapsed * 13 + fire.x * 2) * 0.2, fl);
      fire.flame2.scale.set(fl, 0.9 + Math.sin(elapsed * 17) * 0.15, fl);
      fire.light.intensity = 20 + Math.sin(elapsed * 9 + fire.z) * 3 + Math.sin(elapsed * 15) * 2;
    }
  };

  world.daylight = function (t) {
    return Math.max(0, Math.min(1, Math.sin(t * Math.PI * 2) * 2.2 + 0.25));
  };
  world.isNight = function (t) {
    return t >= 0.58 && t < 0.96;
  };

  return world;
};
