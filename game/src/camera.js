// Third-person orbit camera for Ember Isle. Drag with the mouse to look
// around, scroll to zoom. The camera always trails behind the player.
window.Ember = window.Ember || {};

Ember.createCameraRig = function (camera, canvas) {
  const rig = {
    yaw: Math.PI, // start behind the player, looking north
    pitch: 0.42,
    dist: 10,
    targetYaw: Math.PI,
    targetPitch: 0.42,
    targetDist: 10,
    dragging: false,
    lastX: 0,
    lastY: 0,
  };

  canvas.addEventListener('pointerdown', function (e) {
    rig.dragging = true;
    rig.lastX = e.clientX;
    rig.lastY = e.clientY;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', function (e) {
    if (!rig.dragging) return;
    const dx = e.clientX - rig.lastX;
    const dy = e.clientY - rig.lastY;
    rig.lastX = e.clientX;
    rig.lastY = e.clientY;
    rig.targetYaw -= dx * 0.005;
    rig.targetPitch += dy * 0.004;
    rig.targetPitch = Math.max(0.12, Math.min(1.15, rig.targetPitch));
  });
  function endDrag() { rig.dragging = false; }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('wheel', function (e) {
    e.preventDefault();
    rig.targetDist = Math.max(6, Math.min(16, rig.targetDist + e.deltaY * 0.01));
  }, { passive: false });

  // Snap the orbit to a fixed angle (used by the staged screenshots).
  rig.setFixed = function (yaw, pitch, dist) {
    rig.yaw = rig.targetYaw = yaw;
    rig.pitch = rig.targetPitch = pitch;
    rig.dist = rig.targetDist = dist;
  };

  rig.update = function (dt, focus) {
    const k = 1 - Math.pow(0.0001, dt); // smooth follow
    rig.yaw += (rig.targetYaw - rig.yaw) * k;
    rig.pitch += (rig.targetPitch - rig.pitch) * k;
    rig.dist += (rig.targetDist - rig.dist) * k;
    const cx = focus.x + Math.sin(rig.yaw) * Math.cos(rig.pitch) * rig.dist;
    const cy = focus.y + Math.sin(rig.pitch) * rig.dist;
    const cz = focus.z + Math.cos(rig.yaw) * Math.cos(rig.pitch) * rig.dist;
    camera.position.set(cx, cy, cz);
    camera.lookAt(focus.x, focus.y + 1.1, focus.z);
  };

  return rig;
};
