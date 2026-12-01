// Ember Isle — main loop and game state. States: title, playing, paused,
// over (dead), win (survived 3 nights). A full day lasts 3 minutes.
(function () {
  const params = new URLSearchParams(location.search);
  const seed = parseInt(params.get('seed') || '1', 10) || 1;
  const shot = params.get('shot') || null;

  const rng = Ember.makeRng(seed);
  const audio = Ember.createAudio();

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  document.getElementById('game-container').appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 500);

  const hemi = new THREE.HemisphereLight(0xbfd9ff, 0x3d5a2e, 0.75);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff2d0, 1.6);
  sun.position.set(40, 60, 20);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -45;
  sun.shadow.camera.right = 45;
  sun.shadow.camera.top = 45;
  sun.shadow.camera.bottom = -45;
  sun.shadow.camera.far = 180;
  scene.add(sun);

  const world = Ember.createWorld(scene, rng);
  const player = Ember.createPlayer(scene);
  const cameraRig = Ember.createCameraRig(camera, renderer.domElement);
  const wolves = Ember.createWolves(scene);
  const hud = Ember.createHud();
  const actions = Ember.createActions(world, player, audio, hud);

  const DAY_LENGTH = 180; // seconds per full day
  const HUNGER_DRAIN = 100 / 260; // hunger empties in ~4m20s of play

  const game = {
    state: 'title',
    day: 1,
    nights: 0,            // nights fully survived
    timeOfDay: 0.02,      // 0 = dawn
    health: 100,
    hunger: 100,
    score: 0,
    elapsed: 0,
    wolvesSpawnedTonight: false,
    world: world,
    player: player,
    cameraRig: cameraRig,
    wolves: wolves,
    actions: actions,
    hud: hud,
    audio: audio,
    rng: rng,
  };

  const keys = {};
  const KEYMAP = {
    KeyW: 'w', ArrowUp: 'arrowup',
    KeyS: 's', ArrowDown: 'arrowdown',
    KeyA: 'a', ArrowLeft: 'arrowleft',
    KeyD: 'd', ArrowRight: 'arrowright',
    KeyE: 'e', ShiftLeft: 'shift', ShiftRight: 'shift',
  };

  window.addEventListener('keydown', function (e) {
    if (e.code === 'KeyM') { audio.setMuted(!audio.muted); hud.toast(audio.muted ? 'Sound muted (M to unmute)' : 'Sound on'); return; }
    if (e.code === 'KeyP' || e.code === 'Escape') { togglePause(); return; }
    if (game.state !== 'playing') return;
    const k = KEYMAP[e.code];
    if (k) { keys[k] = true; e.preventDefault(); }
    if (e.code === 'KeyF') eatBerry();
    if (e.code === 'Digit1') actions.tryBuild('campfire');
    if (e.code === 'Digit2') actions.tryBuild('shelter');
  });
  window.addEventListener('keyup', function (e) {
    const k = KEYMAP[e.code];
    if (k) keys[k] = false;
  });

  function eatBerry() {
    if (actions.eat()) {
      game.hunger = Math.min(100, game.hunger + 22);
      hud.toast('Ate a berry (+22 hunger)');
    }
  }

  function togglePause() {
    if (game.state === 'playing') {
      game.state = 'paused';
      hud.show('pause');
    } else if (game.state === 'paused') {
      game.state = 'playing';
      hud.show(null);
    }
  }

  function startGame() {
    audio.ensure();
    audio.startPad();
    audio.click();
    resetGame();
    game.state = 'playing';
    hud.show(null);
    hud.toast('Gather wood and stone — build a campfire before night!');
  }

  function resetGame() {
    // Fresh world state without rebuilding the meshes: remove structures and
    // wolves, revive resources, reset the clock and the player.
    for (const f of world.campfires) scene.remove(f.group);
    for (const s of world.shelters) scene.remove(s.group);
    world.campfires.length = 0;
    world.shelters.length = 0;
    wolves.clear();
    for (const res of world.resources) {
      if (!res.alive) {
        // Fallen resources were removed from the scene; put them back.
        scene.add(res.group);
        res.group.rotation.z = 0;
        res.group.position.y = 0;
        res.alive = true;
      }
      res.hp = res.maxHp;
      if (res.kind === 'bush') {
        res.group.children.forEach(function (c) { c.visible = true; });
      }
    }
    world.falling.length = 0;
    actions.reset();
    player.teleport(0, 2, 0);
    cameraRig.setFixed(Math.PI, 0.42, 10);
    game.day = 1;
    game.nights = 0;
    game.timeOfDay = 0.02;
    game.health = 100;
    game.hunger = 100;
    game.score = 0;
    game.wolvesSpawnedTonight = false;
  }

  function computeScore() {
    return game.nights * 200 + (game.day - 1) * 50 + actions.gathered * 5 + actions.built * 25;
  }

  function gameOver() {
    game.state = 'over';
    game.score = computeScore();
    audio.lose();
    hud.overStats.textContent = 'You survived ' + (game.day - 1) + ' day' + (game.day - 1 === 1 ? '' : 's') +
      ' and ' + game.nights + ' night' + (game.nights === 1 ? '' : 's') +
      ' · gathered ' + actions.gathered + ' resources · score ' + game.score;
    hud.show('over');
  }

  function victory() {
    game.state = 'win';
    game.score = computeScore();
    audio.win();
    hud.winStats.textContent = 'Three nights survived on Ember Isle! Gathered ' + actions.gathered +
      ' resources, built ' + actions.built + ' structures · score ' + game.score;
    hud.show('win');
  }

  document.getElementById('btn-start').addEventListener('click', startGame);
  document.getElementById('btn-resume').addEventListener('click', togglePause);
  document.getElementById('btn-restart-over').addEventListener('click', startGame);
  document.getElementById('btn-restart-win').addEventListener('click', startGame);
  document.getElementById('btn-mute').addEventListener('click', function () {
    audio.ensure();
    audio.setMuted(!audio.muted);
    document.getElementById('btn-mute').textContent = audio.muted ? '🔇 Sound: off' : '🔊 Sound: on';
  });

  window.addEventListener('resize', function () {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // --- day / night ---------------------------------------------------------
  function advanceTime(dt) {
    const prev = game.timeOfDay;
    game.timeOfDay += dt / DAY_LENGTH;
    if (game.timeOfDay >= 1) {
      game.timeOfDay -= 1;
      game.day += 1;
      game.nights += 1;
      game.wolvesSpawnedTonight = false;
      wolves.clear();
      hud.toast('Dawn of Day ' + game.day + ' — night ' + game.nights + ' survived!');
      if (game.nights >= 3) { victory(); return; }
    }
    // Dusk: the wolves come out.
    if (!game.wolvesSpawnedTonight && prev < 0.55 && game.timeOfDay >= 0.55) {
      game.wolvesSpawnedTonight = true;
      const count = 2 + game.nights; // night 1: 2 wolves, night 2: 3, night 3: 4
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + rng.range(0, 1);
        wolves.spawn(Math.cos(a) * 33, Math.sin(a) * 33);
      }
      hud.toast('Dusk — wolves are coming! Stay near the firelight.');
      audio.growl();
    }
  }

  // --- main loop ------------------------------------------------------------
  const clock = new THREE.Clock();
  let crackleAcc = 0;

  function frame() {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, clock.getDelta());
    game.elapsed += dt;

    if (game.state === 'playing') {
      advanceTime(dt);
      if (game.state !== 'playing') { render(dt); return; } // victory may have fired

      player.update(dt, keys, cameraRig.yaw, world.islandR);
      actions.update(dt, keys);

      // Hunger drains; sprinting drains it faster.
      let drain = HUNGER_DRAIN;
      if (player.sprinting && player.moving) drain *= 2;
      game.hunger = Math.max(0, game.hunger - drain * dt);
      if (game.hunger <= 0) {
        game.health -= 2.5 * dt;
        if (Math.floor(game.elapsed * 2) !== Math.floor((game.elapsed - dt) * 2)) hud.toast('Starving! Eat berries (F)!');
      }
      // Shelter heals you when you stand close.
      let nearShelter = false;
      for (const s of world.shelters) {
        if (Math.hypot(s.x - player.x, s.z - player.z) < 4.5) { nearShelter = true; break; }
      }
      if (nearShelter && game.health > 0) game.health = Math.min(100, game.health + 1.5 * dt);

      // Wolves hunt.
      wolves.update(dt, player.x, player.z, world.campfires, function (dmg) {
        game.health -= dmg;
        audio.hurt();
        hud.damageFlash();
        hud.toast('A wolf bit you! (-' + dmg + ' health)');
      }, function () { audio.growl(); });

      // Fire crackle when close to a campfire.
      crackleAcc += dt;
      let nearFire = false;
      for (const f of world.campfires) {
        if (Math.hypot(f.x - player.x, f.z - player.z) < 10) { nearFire = true; break; }
      }
      if (nearFire && crackleAcc > 0.12) {
        crackleAcc = 0;
        if (Math.random() < 0.6) audio.crackle();
      }

      // Sun follows the time of day; night is lit by the moon.
      const dayF = world.daylight(game.timeOfDay);
      sun.intensity = 0.25 + dayF * 1.5;
      sun.position.set(Math.cos(game.timeOfDay * Math.PI * 2) * 60, Math.max(12, Math.sin(game.timeOfDay * Math.PI * 2) * 70), 25);
      hemi.intensity = 0.25 + dayF * 0.55;

      if (game.health <= 0) {
        game.health = 0;
        gameOver();
      }
    }

    render(dt);
  }

  function render(dt) {
    world.update(dt, game.timeOfDay, game.elapsed);
    cameraRig.update(dt, { x: player.x, y: 0, z: player.z });
    hud.update({
      health: game.health,
      hunger: game.hunger,
      inv: actions.inv,
      day: game.day,
      timeOfDay: game.timeOfDay,
      nights: game.nights,
      target: actions.target,
      progress: actions.progress,
      campfires: world.campfires.length,
      shelters: world.shelters.length,
      state: game.state,
    });
    renderer.render(scene, camera);
  }

  // --- boot -----------------------------------------------------------------
  if (shot) {
    Ember.applyShot(game, shot);
  } else {
    hud.show('title');
  }
  hud.update({
    health: game.health, hunger: game.hunger, inv: actions.inv, day: game.day,
    timeOfDay: game.timeOfDay, nights: game.nights, target: null, progress: 0,
    campfires: 0, shelters: 0, state: game.state,
  });
  frame();

  // Hooks for the automated play-test (not part of the game UI).
  window.EmberGame = {
    game: game,
    renderer: renderer,
    keys: keys,
    start: startGame,
    reset: resetGame,
    eat: eatBerry,
    build: function (kind) { return actions.tryBuild(kind); },
    setTime: function (t) { game.timeOfDay = t; },
    give: function (kind, n) { actions.inv[kind] += n; },
    spawnWolves: function (n) {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        wolves.spawn(Math.cos(a) * 20, Math.sin(a) * 20);
      }
    },
    teleport: function (x, z) { player.teleport(x, z); },
    firstResource: function (kind) {
      for (const r of world.resources) if (r.kind === kind && r.alive) return { x: r.x, z: r.z };
      return null;
    },
  };
})();
