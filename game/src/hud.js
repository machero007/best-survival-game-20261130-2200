// The HUD: health and hunger bars, inventory, day dial, prompts, toasts,
// and the title / pause / game-over / victory overlays. Plain DOM on top of
// the WebGL canvas, in the same warm art as the island.
window.Ember = window.Ember || {};

Ember.createHud = function () {
  const $ = function (id) { return document.getElementById(id); };
  const hud = {
    healthBar: $('health-fill'),
    hungerBar: $('hunger-fill'),
    healthText: $('health-text'),
    hungerText: $('hunger-text'),
    invWood: $('inv-wood'),
    invStone: $('inv-stone'),
    invBerries: $('inv-berries'),
    invFiber: $('inv-fiber'),
    dayLabel: $('day-label'),
    timeLabel: $('time-label'),
    dialDot: $('dial-dot'),
    objective: $('objective'),
    prompt: $('prompt'),
    gatherBar: $('gather-bar'),
    gatherFill: $('gather-fill'),
    toastBox: $('toasts'),
    flash: $('damage-flash'),
    overlays: {
      title: $('screen-title'),
      pause: $('screen-pause'),
      over: $('screen-over'),
      win: $('screen-win'),
    },
    overStats: $('over-stats'),
    winStats: $('win-stats'),
  };

  const TIME_NAMES = [
    [0.05, 'Dawn'], [0.3, 'Morning'], [0.45, 'Midday'], [0.55, 'Afternoon'],
    [0.65, 'Dusk'], [0.9, 'Night'], [1.01, 'Late night'],
  ];
  function timeName(t) {
    for (const pair of TIME_NAMES) if (t < pair[0]) return pair[1];
    return 'Night';
  }

  hud.show = function (name) {
    Object.keys(hud.overlays).forEach(function (k) {
      hud.overlays[k].classList.toggle('hidden', k !== name);
    });
    if (!name) Object.keys(hud.overlays).forEach(function (k) { hud.overlays[k].classList.add('hidden'); });
  };

  hud.update = function (s) {
    // s: { health, hunger, inv, day, timeOfDay, nights, target, progress,
    //      campfires, shelters, state }
    hud.healthBar.style.width = Math.max(0, s.health) + '%';
    hud.hungerBar.style.width = Math.max(0, s.hunger) + '%';
    hud.healthText.textContent = Math.ceil(Math.max(0, s.health));
    hud.hungerText.textContent = Math.ceil(Math.max(0, s.hunger));
    hud.healthBar.classList.toggle('low', s.health < 30);
    hud.hungerBar.classList.toggle('low', s.hunger < 30);
    hud.invWood.textContent = s.inv.wood;
    hud.invStone.textContent = s.inv.stone;
    hud.invBerries.textContent = s.inv.berries;
    hud.invFiber.textContent = s.inv.fiber;
    hud.dayLabel.textContent = 'Day ' + s.day;
    hud.timeLabel.textContent = timeName(s.timeOfDay);
    hud.dialDot.style.transform = 'rotate(' + (s.timeOfDay * 360) + 'deg) translateY(-26px)';
    if (s.target && s.progress > 0.02) {
      hud.gatherBar.classList.remove('hidden');
      hud.gatherFill.style.width = Math.round(s.progress * 100) + '%';
    } else {
      hud.gatherBar.classList.add('hidden');
    }
    // Objective line follows progress.
    if (s.state === 'playing') {
      if (s.nights >= 3) hud.objective.textContent = 'You survived! Dawn breaks on Day 4.';
      else if (s.timeOfDay >= 0.58 && s.timeOfDay < 0.96) {
        hud.objective.textContent = s.campfires > 0
          ? 'Night ' + (s.nights + 1) + ' — stay inside the firelight!'
          : 'Night ' + (s.nights + 1) + ' — run! Wolves hunt in the dark!';
      } else if (s.campfires === 0) {
        hud.objective.textContent = 'Gather wood and stone — build a campfire before night (key 1)';
      } else if (s.shelters === 0) {
        hud.objective.textContent = 'Fire is lit. Build a shelter (key 2) and stock berries for the night.';
      } else {
        hud.objective.textContent = 'Survive ' + (3 - s.nights) + ' more night' + (3 - s.nights === 1 ? '' : 's') + ' — gather, eat, stay near the fire.';
      }
      // Context prompt.
      if (s.target) {
        const kind = s.target.kind === 'tree' ? 'Chop tree' : s.target.kind === 'rock' ? 'Mine rock' : 'Pick berries';
        hud.prompt.textContent = 'Hold E — ' + kind;
      } else if (s.inv.berries > 0 && s.hunger < 55) {
        hud.prompt.textContent = 'Press F to eat a berry';
      } else if (s.campfires === 0 && s.inv.wood >= 5 && s.inv.stone >= 3) {
        hud.prompt.textContent = 'Press 1 to build a campfire';
      } else {
        hud.prompt.textContent = 'WASD move · drag to look · E gather · 1 campfire · 2 shelter · F eat';
      }
    }
  };

  hud.toast = function (text) {
    const div = document.createElement('div');
    div.className = 'toast';
    div.textContent = text;
    hud.toastBox.appendChild(div);
    while (hud.toastBox.children.length > 3) hud.toastBox.removeChild(hud.toastBox.firstChild);
    setTimeout(function () { if (div.parentNode) div.parentNode.removeChild(div); }, 3600);
  };

  hud.damageFlash = function () {
    hud.flash.classList.remove('go');
    void hud.flash.offsetWidth;
    hud.flash.classList.add('go');
  };

  return hud;
};
