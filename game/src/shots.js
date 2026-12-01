// Staged scenes for the four screenshots, driven by ?shot=...&seed=...
// start  — title screen at dawn, wide view of the isle
// gather — morning, player mid-chop at a tree, some wood already gathered
// build  — dusk, campfire just built, shelter beside it
// night  — midnight, campfire blazing, two wolves at the edge of the light
window.Ember = window.Ember || {};

Ember.applyShot = function (game, shot) {
  const world = game.world;
  const player = game.player;
  const actions = game.actions;
  const wolves = game.wolves;
  const cam = game.cameraRig;
  const hud = game.hud;

  function firstOf(kind) {
    for (const r of world.resources) if (r.kind === kind && r.alive) return r;
    return null;
  }

  if (shot === 'start') {
    game.state = 'title';
    game.timeOfDay = 0.02;
    game.day = 1;
    player.teleport(0, 4, Math.PI);
    cam.setFixed(Math.PI * 1.08, 0.32, 15);
    hud.show('title');
    return;
  }

  // The other three shots play the game from a staged state.
  game.state = 'playing';
  hud.show(null);
  game.audio.ensure();

  if (shot === 'gather') {
    game.timeOfDay = 0.2;
    game.day = 1;
    actions.inv.wood = 2;
    actions.inv.fiber = 1;
    actions.inv.berries = 1;
    // Pick a tree whose staging point has no other resource closer than the
    // tree itself, so the staged target is the tree, not a nearby bush.
    let tree = null;
    let stage = null;
    for (const r of world.resources) {
      if (r.kind !== 'tree' || !r.alive) continue;
      const a = Math.atan2(r.z, r.x);
      const sx = r.x - Math.cos(a) * 2.0;
      const sz = r.z - Math.sin(a) * 2.0;
      let clear = true;
      for (const o of world.resources) {
        if (o === r || !o.alive) continue;
        if (Math.hypot(o.x - sx, o.z - sz) < 2.4) { clear = false; break; }
      }
      if (clear) { tree = r; stage = { x: sx, z: sz, a: a }; break; }
    }
    if (!tree) tree = firstOf('tree');
    if (tree) {
      const a = stage ? stage.a : Math.atan2(tree.z, tree.x);
      const px = stage ? stage.x : tree.x - Math.cos(a) * 2.1;
      const pz = stage ? stage.z : tree.z - Math.sin(a) * 2.1;
      player.teleport(px, pz, Math.atan2(Math.cos(a), Math.sin(a)));
      actions.target = tree;
      actions.progress = 0.6;
      actions.freezeProgress = true;
      world.targetRing.visible = true;
      world.targetRing.position.set(tree.x, 0.08, tree.z);
      player.chopT = 0.3;
    }
    cam.setFixed(Math.PI * 0.95, 0.34, 8.5);
    return;
  }

  if (shot === 'build') {
    game.timeOfDay = 0.52;
    game.day = 1;
    game.health = 96;
    game.hunger = 78;
    actions.inv.wood = 3;
    actions.inv.stone = 1;
    actions.inv.berries = 2;
    actions.inv.fiber = 1;
    world.buildCampfire(2.2, -1.5);
    world.buildShelter(-5.5, 3.5, 0.4);
    actions.built = 2;
    player.teleport(0.5, 2.2, Math.PI * 0.9);
    cam.setFixed(Math.PI * 1.02, 0.38, 9.5);
    return;
  }

  if (shot === 'night') {
    game.timeOfDay = 0.76;
    game.day = 2;
    game.nights = 1;
    game.health = 82;
    game.hunger = 64;
    actions.inv.wood = 4;
    actions.inv.stone = 2;
    actions.inv.berries = 3;
    actions.inv.fiber = 2;
    const fire = world.buildCampfire(1.5, -1.0);
    world.buildShelter(-5.5, 3.5, 0.4);
    actions.built = 2;
    player.teleport(0, 2.5, Math.PI);
    const a1 = 1.2;
    const a2 = 2.0;
    wolves.spawn(fire.x + Math.cos(a1) * (fire.radius + 0.7), fire.z + Math.sin(a1) * (fire.radius + 0.7));
    wolves.spawn(fire.x + Math.cos(a2) * (fire.radius + 0.7), fire.z + Math.sin(a2) * (fire.radius + 0.7));
    game.wolvesSpawnedTonight = true;
    cam.setFixed(Math.PI * 1.05, 0.36, 10);
    return;
  }
};
