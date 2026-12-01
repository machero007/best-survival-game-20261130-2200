// Gathering and building: the survival loop. Chop trees for wood and
// fiber, crack rocks for stone, pick berries to eat; spend them on a
// campfire (keeps wolves away) and a shelter (heals you nearby).
window.Ember = window.Ember || {};

Ember.COSTS = {
  campfire: { wood: 5, stone: 3, fiber: 0, label: 'Campfire' },
  shelter: { wood: 8, stone: 0, fiber: 2, label: 'Shelter' },
};
Ember.MAX_BUILT = { campfire: 3, shelter: 2 };

Ember.createActions = function (world, player, audio, hud) {
  const A = {
    inv: { wood: 0, stone: 0, berries: 0, fiber: 0 },
    gathered: 0,      // total resource units gathered (for the score)
    built: 0,         // structures placed
    target: null,     // resource currently in reach
    progress: 0,      // 0..1 of the current chop
    hitsOnTarget: 0,
    freezeProgress: false, // staged screenshots hold a mid-chop pose
  };

  function nearestResource() {
    let best = null;
    let bestD = 2.5;
    for (const res of world.resources) {
      if (!res.alive) continue;
      const d = Math.hypot(res.x - player.x, res.z - player.z);
      if (d < bestD) { bestD = d; best = res; }
    }
    return best;
  }

  function give(kind, n) {
    A.inv[kind] += n;
    A.gathered += n;
  }

  function yieldOf(res) {
    if (res.kind === 'tree') return { wood: 3, fiber: 1 };
    if (res.kind === 'rock') return { stone: 2 };
    return { berries: 3 };
  }

  function nameOf(res) {
    return res.kind === 'tree' ? 'tree' : res.kind === 'rock' ? 'rock' : 'berry bush';
  }

  A.update = function (dt, keys) {
    const target = nearestResource();
    if (target !== A.target) {
      A.target = target;
      if (!A.freezeProgress) {
        A.progress = 0;
        A.hitsOnTarget = 0;
      }
    }
    world.targetRing.visible = !!A.target;
    if (A.target) {
      world.targetRing.position.set(A.target.x, 0.08, A.target.z);
    }
    if (!A.target || !keys.e) {
      if (A.freezeProgress && A.target) {
        // Staged shot: hold the mid-chop pose and the progress bar.
        player.chopT = 0.45;
      } else {
        A.progress = 0;
      }
      return;
    }
    A.progress += dt / 1.05;
    player.chopT = 0.45;
    if (A.progress >= 1) {
      A.progress = 0;
      A.hitsOnTarget++;
      const res = A.target;
      world.shakeResource(res);
      audio.chop();
      res.hp -= 1;
      if (res.hp <= 0) {
        const y = yieldOf(res);
        Object.keys(y).forEach(function (k) { give(k, y[k]); });
        if (res.kind === 'bush') world.hideBerries(res);
        world.fellResource(res);
        audio.treeFall();
        audio.pickup();
        const parts = Object.keys(y).map(function (k) { return '+' + y[k] + ' ' + k; }).join(', ');
        hud.toast(nameOf(res) + ' cleared: ' + parts);
        A.target = null;
      }
    }
  };

  A.eat = function () {
    if (A.inv.berries <= 0) {
      hud.toast('No berries — pick some from a bush (E)');
      audio.deny();
      return false;
    }
    A.inv.berries -= 1;
    audio.eat();
    return true;
  };

  A.canAfford = function (kind) {
    const c = Ember.COSTS[kind];
    return A.inv.wood >= c.wood && A.inv.stone >= c.stone && A.inv.fiber >= c.fiber;
  };

  A.costText = function (kind) {
    const c = Ember.COSTS[kind];
    const bits = [];
    if (c.wood) bits.push(c.wood + ' wood');
    if (c.stone) bits.push(c.stone + ' stone');
    if (c.fiber) bits.push(c.fiber + ' fiber');
    return bits.join(' + ');
  };

  A.tryBuild = function (kind) {
    const c = Ember.COSTS[kind];
    const count = kind === 'campfire' ? world.campfires.length : world.shelters.length;
    if (count >= Ember.MAX_BUILT[kind]) {
      hud.toast('You already have enough ' + c.label.toLowerCase() + 's');
      audio.deny();
      return false;
    }
    if (!A.canAfford(kind)) {
      hud.toast(c.label + ' needs ' + A.costText(kind) + ' — keep gathering');
      audio.deny();
      return false;
    }
    A.inv.wood -= c.wood;
    A.inv.stone -= c.stone;
    A.inv.fiber -= c.fiber;
    // Place it just in front of the player.
    const fx = player.x + Math.sin(player.facing) * 2.4;
    const fz = player.z + Math.cos(player.facing) * 2.4;
    if (kind === 'campfire') world.buildCampfire(fx, fz);
    else world.buildShelter(fx, fz, player.facing);
    A.built++;
    audio.build();
    hud.toast(c.label + ' built! ' + (kind === 'campfire' ? 'Its light keeps wolves away.' : 'Stand near it to heal.'));
    return true;
  };

  A.reset = function () {
    A.inv = { wood: 0, stone: 0, berries: 0, fiber: 0 };
    A.gathered = 0;
    A.built = 0;
    A.target = null;
    A.progress = 0;
    A.hitsOnTarget = 0;
  };

  return A;
};
