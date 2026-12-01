// The survivor: a low-poly islander built from boxes and spheres.
// Moves with WASD relative to the camera, walks with a leg swing,
// and swings an axe while chopping.
window.Ember = window.Ember || {};

Ember.createPlayer = function (scene) {
  const T = THREE;
  const g = new T.Group();

  const skin = new T.MeshLambertMaterial({ color: 0xe8b98a });
  const tunic = new T.MeshLambertMaterial({ color: 0xd97b2f });
  const pants = new T.MeshLambertMaterial({ color: 0x5b4636 });
  const hair = new T.MeshLambertMaterial({ color: 0x3a2a1a });
  const wood = new T.MeshLambertMaterial({ color: 0x7a5230 });
  const steel = new T.MeshLambertMaterial({ color: 0xb9c0c8 });

  const body = new T.Mesh(new T.BoxGeometry(0.62, 0.78, 0.38), tunic);
  body.position.y = 1.05;
  body.castShadow = true;
  g.add(body);

  const head = new T.Mesh(new T.SphereGeometry(0.3, 12, 10), skin);
  head.position.y = 1.72;
  head.castShadow = true;
  g.add(head);

  const hairCap = new T.Mesh(new T.SphereGeometry(0.31, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), hair);
  hairCap.position.y = 1.76;
  g.add(hairCap);

  const legL = new T.Mesh(new T.BoxGeometry(0.22, 0.62, 0.24), pants);
  legL.position.set(-0.16, 0.35, 0);
  legL.castShadow = true;
  g.add(legL);
  const legR = legL.clone();
  legR.position.x = 0.16;
  g.add(legR);

  const armL = new T.Mesh(new T.BoxGeometry(0.18, 0.6, 0.2), tunic);
  armL.position.set(-0.42, 1.1, 0);
  armL.castShadow = true;
  g.add(armL);
  const armR = armL.clone();
  armR.position.x = 0.42;
  g.add(armR);

  // A small axe held in the right hand.
  const axe = new T.Group();
  const handle = new T.Mesh(new T.CylinderGeometry(0.035, 0.035, 0.7, 6), wood);
  axe.add(handle);
  const headAxe = new T.Mesh(new T.BoxGeometry(0.28, 0.18, 0.05), steel);
  headAxe.position.set(0.12, 0.3, 0);
  axe.add(headAxe);
  axe.position.set(0.42, 0.82, 0.12);
  axe.rotation.x = 0.5;
  g.add(axe);

  scene.add(g);

  const player = {
    group: g,
    x: 0,
    z: 2,
    facing: 0,
    walkPhase: 0,
    moving: false,
    sprinting: false,
    chopT: 0, // >0 while the axe swing plays
    speed: 5.6,
  };
  g.position.set(player.x, 0, player.z);

  player.update = function (dt, keys, camYaw, islandR) {
    let mx = 0;
    let mz = 0;
    if (keys.w || keys.arrowup) mz -= 1;
    if (keys.s || keys.arrowdown) mz += 1;
    if (keys.a || keys.arrowleft) mx -= 1;
    if (keys.d || keys.arrowright) mx += 1;
    player.moving = mx !== 0 || mz !== 0;
    player.sprinting = !!keys.shift && player.moving;
    if (player.moving) {
      const len = Math.hypot(mx, mz);
      mx /= len;
      mz /= len;
      // Movement is relative to where the camera looks.
      const sin = Math.sin(camYaw);
      const cos = Math.cos(camYaw);
      const wx = mx * cos - mz * sin;
      const wz = mx * sin + mz * cos;
      const sp = player.speed * (player.sprinting ? 1.45 : 1);
      player.x += wx * sp * dt;
      player.z += wz * sp * dt;
      // Stay on the island.
      const r = Math.hypot(player.x, player.z);
      const maxR = islandR - 1.2;
      if (r > maxR) {
        player.x *= maxR / r;
        player.z *= maxR / r;
      }
      // Face the walking direction.
      const targetFacing = Math.atan2(wx, wz);
      let d = targetFacing - player.facing;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      player.facing += d * Math.min(1, dt * 12);
      player.walkPhase += dt * (player.sprinting ? 13 : 9);
    }
    g.position.set(player.x, 0, player.z);
    g.rotation.y = player.facing;
    const swing = player.moving ? Math.sin(player.walkPhase) * 0.55 : 0;
    legL.rotation.x = swing;
    legR.rotation.x = -swing;
    armL.rotation.x = -swing * 0.7;
    if (player.chopT > 0) {
      player.chopT -= dt;
      const k = 1 - Math.max(0, player.chopT) / 0.45;
      armR.rotation.x = -2.1 * Math.sin(k * Math.PI);
      axe.rotation.x = 0.5 - 1.6 * Math.sin(k * Math.PI);
    } else {
      armR.rotation.x = swing * 0.7;
      axe.rotation.x = 0.5;
    }
  };

  player.teleport = function (x, z, facing) {
    player.x = x;
    player.z = z;
    if (facing !== undefined) player.facing = facing;
    g.position.set(x, 0, z);
    g.rotation.y = player.facing;
  };

  return player;
};
