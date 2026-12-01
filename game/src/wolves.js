// Wolves: the night threat. They spawn at dusk at the island edge, run at
// the player, and bite. They will not step inside a campfire's light.
window.Ember = window.Ember || {};

Ember.createWolves = function (scene) {
  const T = THREE;
  const pack = { list: [] };

  const fur = new T.MeshLambertMaterial({ color: 0x4a4a55 });
  const furDark = new T.MeshLambertMaterial({ color: 0x35353f });
  const eye = new T.MeshBasicMaterial({ color: 0xff3b30 });

  function makeWolfMesh() {
    const g = new T.Group();
    const body = new T.Mesh(new T.BoxGeometry(1.15, 0.5, 0.42), fur);
    body.position.y = 0.62;
    body.castShadow = true;
    g.add(body);
    const head = new T.Mesh(new T.BoxGeometry(0.42, 0.38, 0.36), fur);
    head.position.set(0.68, 0.82, 0);
    head.castShadow = true;
    g.add(head);
    const snout = new T.Mesh(new T.BoxGeometry(0.24, 0.16, 0.2), furDark);
    snout.position.set(0.95, 0.74, 0);
    g.add(snout);
    const earL = new T.Mesh(new T.ConeGeometry(0.09, 0.22, 4), furDark);
    earL.position.set(0.6, 1.08, 0.12);
    g.add(earL);
    const earR = earL.clone();
    earR.position.z = -0.12;
    g.add(earR);
    const eyeL = new T.Mesh(new T.SphereGeometry(0.045, 6, 6), eye);
    eyeL.position.set(0.86, 0.88, 0.12);
    g.add(eyeL);
    const eyeR = eyeL.clone();
    eyeR.position.z = -0.12;
    g.add(eyeR);
    const tail = new T.Mesh(new T.BoxGeometry(0.4, 0.12, 0.12), furDark);
    tail.position.set(-0.68, 0.72, 0);
    tail.rotation.z = 0.5;
    g.add(tail);
    const legs = [];
    [[0.4, 0.14], [0.4, -0.14], [-0.4, 0.14], [-0.4, -0.14]].forEach(function (p) {
      const leg = new T.Mesh(new T.BoxGeometry(0.14, 0.5, 0.14), furDark);
      leg.position.set(p[0], 0.28, p[1]);
      g.add(leg);
      legs.push(leg);
    });
    g.userData.legs = legs;
    return g;
  }

  pack.spawn = function (x, z) {
    const mesh = makeWolfMesh();
    mesh.position.set(x, 0, z);
    scene.add(mesh);
    const wolf = {
      mesh: mesh,
      x: x,
      z: z,
      speed: 4.3,
      biteCd: 0,
      phase: Math.random() * 6.28,
      mode: 'chase',
      holdAngle: Math.random() * Math.PI * 2,
      growlCd: 2 + Math.random() * 4,
    };
    pack.list.push(wolf);
    return wolf;
  };

  // onBite(damage) is called when a wolf lands a bite.
  // onGrowl() is called when a wolf growls at the fire's edge.
  pack.update = function (dt, playerX, playerZ, campfires, onBite, onGrowl) {
    for (const w of pack.list) {
      w.biteCd -= dt;
      w.growlCd -= dt;
      // Is the player inside any campfire's light? Then the wolf holds at the
      // edge of the nearest fire instead of charging in.
      let guardFire = null;
      let guardDist = Infinity;
      for (const f of campfires) {
        const d = Math.hypot(playerX - f.x, playerZ - f.z);
        if (d < f.radius && d < guardDist) { guardDist = d; guardFire = f; }
      }
      let tx;
      let tz;
      if (guardFire) {
        w.mode = 'hold';
        const a = Math.atan2(w.z - guardFire.z, w.x - guardFire.x);
        tx = guardFire.x + Math.cos(a) * (guardFire.radius + 0.6);
        tz = guardFire.z + Math.sin(a) * (guardFire.radius + 0.6);
        if (w.growlCd <= 0) {
          w.growlCd = 4 + Math.random() * 4;
          if (onGrowl) onGrowl();
        }
      } else {
        w.mode = 'chase';
        tx = playerX;
        tz = playerZ;
      }
      const dx = tx - w.x;
      const dz = tz - w.z;
      const dist = Math.hypot(dx, dz);
      const step = w.speed * dt;
      if (dist > 0.35) {
        w.x += (dx / dist) * Math.min(step, dist);
        w.z += (dz / dist) * Math.min(step, dist);
        w.phase += dt * 11;
      }
      w.mesh.position.set(w.x, 0, w.z);
      // The mesh faces +X, so rotate it onto the travel direction.
      w.mesh.rotation.y = Math.atan2(-dz, dx);
      // Trot: diagonal legs swing opposite.
      const legs = w.mesh.userData.legs;
      const s = Math.sin(w.phase) * 0.5;
      legs[0].rotation.x = s;
      legs[3].rotation.x = s;
      legs[1].rotation.x = -s;
      legs[2].rotation.x = -s;
      // Bite when close to the player and not held at a fire.
      if (w.mode === 'chase' && dist < 1.5 && w.biteCd <= 0) {
        w.biteCd = 1.4;
        if (onBite) onBite(9);
      }
    }
  };

  pack.clear = function () {
    for (const w of pack.list) scene.remove(w.mesh);
    pack.list.length = 0;
  };

  return pack;
};
