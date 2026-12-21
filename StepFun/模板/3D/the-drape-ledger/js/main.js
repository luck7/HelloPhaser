import { AssetManager } from './assets.js';
import { Renderer } from './renderer.js';
import { GridNavigation } from './navigation.js';
import { LedgerReader } from './reader.js';
import { AtelierAudio } from './audio.js';
import {
  cameraBasis, cameraFromEyeForward, clamp, cropMatrix, lerp, lerpArray, makeCamera, mix3, normalize, smoothstep,
} from './math.js';

const params = new URLSearchParams(window.location.search);
const captureMode = params.get('capture') === '1';
const requestedFrame = params.get('frame');
const canvas = document.getElementById('scene');
const loading = document.getElementById('loading');
const loadingStatus = document.getElementById('loading-status');
const chrome = document.getElementById('chrome');
const autoplayButton = document.getElementById('autoplay');
const endSpellButton = document.getElementById('end-spell');
const exploreButton = document.getElementById('explore');
const controlsButton = document.getElementById('controls');
const soundButton = document.getElementById('sound');
const explorePanel = document.getElementById('explore-panel');
const controlsPanel = document.getElementById('controls-panel');
const destinations = document.getElementById('destinations');
const readButton = document.getElementById('read-ledger');
const hint = document.getElementById('hint');
const narrativeBubble = document.getElementById('narrative-bubble');
const narrativeText = document.getElementById('narrative-text');
const toast = document.getElementById('toast');
const joystick = document.getElementById('joystick');
const joystickKnob = document.getElementById('joystick-knob');

const BOOK = [-0.72, -2.18, 1.15];
const PLAYER_START = { x: 0.82, y: -5.79, z: 0, layer: 0, yaw: -0.24, pitch: -0.052 };
const WALK_SPEED = 1.58;
const RUN_SPEED = 2.48;
const CLOCK_SPEED = 1.30;
const NARRATIVE_CUES = [
  { start: 0, end: 4.8, text: 'The atelier is still. The ledger is about to open.' },
  { start: 4.8, end: 10.45, text: 'The ledger opens. Drag to look around.' },
  { start: 10.45, end: 19.05, text: 'Look up — the pages gather over the room.' },
  { start: 19.05, end: 25.72, text: 'The spiral returns. The pages gather once more.' },
  { start: 25.72, end: 35.4, text: 'A second spiral opens. One page resists the fire.' },
  { start: 35.4, end: 40.01, text: 'Daylight returns. The ledger is quiet again.' },
];

let renderer;
let assets;
let nav;
let reader;
let audio;
let trajectory;
let lastFrame = performance.now();
let dayTime = 0;
let toastTimer = 0;
let hintTimer = 0;
let lastNarrativeKey = '';
let exploreNarrativeUntil = 0;
let exploreNarrativeText = '';
let lastOverhead = false;
let hasRendered = false;
let rafId = 0;
let path = [];
let pathIndex = 0;
let activeDestination = null;
let pointer = null;
let viewTransition = null;
let joystickState = { active: false, id: null, x: 0, y: 0 };
let keys = new Set();

const player = { ...PLAYER_START };
const experience = {
  mode: 'explore',
  time: 0,
  effectCamera: null,
  spellTakeover: false,
  paused: false,
};

function showToast(message, duration = 2400) {
  toast.textContent = message;
  toast.classList.add('is-visible');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove('is-visible'), duration);
}

function showNarrative(key, text) {
  if (lastNarrativeKey === key) return;
  lastNarrativeKey = key;
  narrativeText.textContent = text;
  narrativeBubble.setAttribute('aria-hidden', 'false');
  narrativeBubble.classList.add('is-visible');
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches && narrativeText.animate) {
    narrativeText.animate(
      [{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'translateY(0)' }],
      { duration: 160, easing: 'ease-out' },
    );
  }
}

function hideNarrative() {
  if (lastNarrativeKey === 'hidden') return;
  lastNarrativeKey = 'hidden';
  narrativeBubble.classList.remove('is-visible');
  narrativeBubble.setAttribute('aria-hidden', 'true');
}

function updateNarrativeBubble(now, camera) {
  if (captureMode || reader?.isOpen || !explorePanel.hidden || !controlsPanel.hidden) {
    hideNarrative();
    return;
  }
  if (experience.mode === 'autoplay' || experience.mode === 'spell') {
    const cue = NARRATIVE_CUES.find((entry) => experience.time >= entry.start && experience.time < entry.end);
    if (cue) showNarrative(`spell-${cue.start}`, cue.text);
    else hideNarrative();
    return;
  }
  if (now < exploreNarrativeUntil && exploreNarrativeText) {
    showNarrative(`explore-${exploreNarrativeUntil}`, exploreNarrativeText);
    return;
  }
  if (path.length - pathIndex > 0) {
    showNarrative('path', 'Following the light. Drag to look around.');
    return;
  }
  if (canReadLedger(camera)) {
    showNarrative('read', 'Press E or choose Read the ledger.');
    return;
  }
  hideNarrative();
}

function setPanel(panel, button, open) {
  panel.hidden = !open;
  button.setAttribute('aria-expanded', String(open));
}

function closePanels() {
  setPanel(explorePanel, exploreButton, false);
  setPanel(controlsPanel, controlsButton, false);
}

function updateModeUI() {
  const auto = experience.mode === 'autoplay';
  const spell = experience.mode === 'spell';
  autoplayButton.textContent = auto ? 'Exit autoplay' : 'Autoplay';
  endSpellButton.hidden = !spell;
  canvas.classList.toggle('is-spelling', spell);
}

function endExperience(message = '') {
  lastFrame = performance.now();
  experience.mode = 'explore';
  experience.time = 0;
  experience.effectCamera = null;
  experience.spellTakeover = false;
  viewTransition = null;
  path = [];
  pathIndex = 0;
  activeDestination = null;
  exploreNarrativeText = 'The ledger rests. Read its eight plates, or keep exploring.';
  exploreNarrativeUntil = performance.now() + 6200;
  audio?.reset(0);
  updateModeUI();
  if (message) showToast(message);
}

function startAutoplay() {
  lastFrame = performance.now();
  closePanels();
  reader?.close();
  experience.mode = 'autoplay';
  experience.time = 0;
  experience.effectCamera = null;
  experience.spellTakeover = false;
  viewTransition = null;
  path = [];
  pathIndex = 0;
  activeDestination = null;
  exploreNarrativeUntil = 0;
  lastOverhead = false;
  audio?.reset(0);
  updateModeUI();
  showToast('The ledger opens');
}

function currentPlayerCamera() {
  const rect = canvas.getBoundingClientRect();
  const aspect = (rect.width || window.innerWidth) / (rect.height || window.innerHeight);
  return makeCamera([player.x, player.y, player.z + 1.62], player.yaw, player.pitch, aspect);
}

function manualEffectCamera() {
  const eye = [player.x, player.y, player.z + 1.62];
  const dx = BOOK[0] - player.x;
  const dy = BOOK[1] - player.y;
  const yaw = Math.atan2(dx, dy);
  const forward = [Math.sin(yaw), Math.cos(yaw), 0];
  return cameraBasis(eye, forward);
}

function startSpell() {
  lastFrame = performance.now();
  closePanels();
  reader?.close();
  experience.mode = 'spell';
  experience.time = 6.1;
  experience.effectCamera = manualEffectCamera();
  experience.spellTakeover = false;
  viewTransition = null;
  path = [];
  pathIndex = 0;
  activeDestination = null;
  exploreNarrativeUntil = 0;
  lastOverhead = renderer.isOverhead(experience.time);
  audio?.reset(experience.time);
  updateModeUI();
  showToast('Cast from where you stand');
}

function takeOverCamera() {
  if (experience.mode === 'autoplay') {
    if (experience.time < 4.8) {
      endExperience();
      return;
    }
    experience.mode = 'spell';
    experience.effectCamera = experience.effectCamera || manualEffectCamera();
    experience.spellTakeover = true;
    updateModeUI();
    showToast('Camera released · the spell continues');
  } else if (experience.mode === 'spell' && !experience.spellTakeover) {
    experience.spellTakeover = true;
    showToast('Camera released · the spell continues');
  }
}

function sampleTrajectory(t) {
  const position = clamp(t * 30, 0, trajectory.length - 1);
  const aIndex = Math.floor(position);
  const bIndex = Math.min(trajectory.length - 1, aIndex + 1);
  const f = position - aIndex;
  const a = trajectory[aIndex];
  const b = trajectory[bIndex];
  return {
    eye: mix3(a.eye, b.eye, f),
    forward: normalize(mix3(a.forward, b.forward, f)),
    vp: lerpArray(a.VP, b.VP, f),
    effectEye: mix3(a.effectEye, b.effectEye, f),
    effectF: normalize(mix3(a.effectF, b.effectF, f)),
    effectR: normalize(mix3(a.effectR, b.effectR, f)),
    effectU: normalize(mix3(a.effectU, b.effectU, f)),
    high: f < 0.5 ? a.high : b.high,
  };
}

function autoCameraAt(t) {
  const sample = sampleTrajectory(t);
  const rect = canvas.getBoundingClientRect();
  const aspect = (rect.width || window.innerWidth) / (rect.height || window.innerHeight);
  let vp = sample.vp;
  let crop = [1, 1];
  if (Math.abs(aspect - 1.6) > 0.001) {
    const base = cameraFromEyeForward(sample.eye, sample.forward, 1.6);
    const sx = Math.min(1.6 / aspect, 1.25);
    const sy = sx * aspect / 1.6;
    vp = cropMatrix(base.vp, sx, sy);
    crop = [sx, sy];
  }
  const basis = cameraBasis(sample.eye, sample.forward);
  return {
    eye: sample.eye,
    forward: sample.forward,
    right: basis.right,
    up: basis.up,
    vp,
    crop,
    sample,
  };
}

function effectFromSample(sample) {
  return {
    eye: sample.effectEye,
    forward: sample.effectF,
    right: sample.effectR,
    up: sample.effectU,
  };
}

function cameraForFrame() {
  if (experience.mode === 'autoplay') {
    const camera = autoCameraAt(experience.time);
    return { camera, effectCamera: effectFromSample(camera.sample) };
  }
  if (experience.mode === 'spell') {
    if (!experience.spellTakeover && renderer.isOverhead(experience.time)) {
      const camera = autoCameraAt(experience.time);
      return { camera, effectCamera: experience.effectCamera };
    }
    return { camera: currentPlayerCamera(), effectCamera: experience.effectCamera };
  }
  return { camera: currentPlayerCamera(), effectCamera: currentPlayerCamera() };
}

function canReadLedger(camera) {
  if (experience.mode !== 'explore' || reader?.isOpen) return false;
  const eye = camera.eye;
  const delta = [BOOK[0] - eye[0], BOOK[1] - eye[1], BOOK[2] - eye[2]];
  const distance = Math.hypot(...delta);
  const direction = normalize(delta);
  const facing = direction[0] * camera.forward[0] + direction[1] * camera.forward[1] + direction[2] * camera.forward[2];
  return distance < 2.28 && facing > 0.42;
}

function tryMove(dx, dy) {
  const distance = Math.hypot(dx, dy);
  const steps = Math.max(1, Math.ceil(distance / 0.08));
  let moved = false;
  for (let i = 0; i < steps; i++) {
    const stepX = dx / steps;
    const stepY = dy / steps;
    const next = nav.canMoveTo(player.x + stepX, player.y + stepY, player.layer);
    if (next) {
      player.x += stepX;
      player.y += stepY;
      player.layer = next.layer;
      player.z = next.z;
      moved = true;
      continue;
    }
    const nextX = nav.canMoveTo(player.x + stepX, player.y, player.layer);
    if (nextX) {
      player.x += stepX;
      player.layer = nextX.layer;
      player.z = nextX.z;
      moved = true;
    }
    const nextY = nav.canMoveTo(player.x, player.y + stepY, player.layer);
    if (nextY) {
      player.y += stepY;
      player.layer = nextY.layer;
      player.z = nextY.z;
      moved = true;
    }
  }
  return moved;
}

function cancelPath() {
  path = [];
  pathIndex = 0;
  activeDestination = null;
}

function beginViewTransition(yaw, pitch, duration = 680) {
  let deltaYaw = yaw - player.yaw;
  while (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
  while (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
  viewTransition = {
    start: performance.now(),
    duration,
    fromYaw: player.yaw,
    fromPitch: player.pitch,
    deltaYaw,
    toPitch: pitch,
  };
}

function updateViewTransition(now) {
  if (!viewTransition) return;
  const progress = clamp((now - viewTransition.start) / viewTransition.duration, 0, 1);
  const eased = smoothstep(0, 1, progress);
  player.yaw = viewTransition.fromYaw + viewTransition.deltaYaw * eased;
  player.pitch = viewTransition.fromPitch + (viewTransition.toPitch - viewTransition.fromPitch) * eased;
  if (progress >= 1) viewTransition = null;
}

function chooseArrivalView(destination) {
  const originalYaw = player.yaw;
  const originalPitch = player.pitch;
  const eyeZ = player.z + 1.62;
  const tx = destination[4] - player.x;
  const ty = destination[5] - player.y;
  const tz = destination[6] - eyeZ;
  const baseYaw = Math.atan2(tx, ty);
  const basePitch = clamp(Math.atan2(tz, Math.hypot(tx, ty)), -1.1, 1.1);
  const rect = canvas.getBoundingClientRect();
  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;
  const candidates = [];
  for (const offset of [0, Math.PI / 2, -Math.PI / 2, Math.PI]) {
    player.yaw = baseYaw + offset;
    player.pitch = basePitch;
    const camera = currentPlayerCamera();
    let distance;
    if (renderer.three?.lowQuality) {
      distance = renderer.three.proceduralPickDistance(camera, 0, 0);
    } else {
      const hit = renderer.pick(centerX, centerY, camera);
      distance = hit.book || !hit.world ? 999 : Math.hypot(hit.world[0] - player.x, hit.world[1] - player.y, hit.world[2] - eyeZ);
    }
    candidates.push({ offset, yaw: player.yaw, pitch: player.pitch, distance });
  }
  player.yaw = originalYaw;
  player.pitch = originalPitch;
  const base = candidates[0];
  const preferTarget = !['Pattern archive', 'Rear workroom'].includes(destination[0]);
  const open = (preferTarget && base.distance >= 1.2) || base.distance >= 4.0
    ? base
    : candidates.slice(1).find((candidate) => candidate.distance > 4.0);
  const best = open || candidates.reduce((a, b) => a.distance > b.distance ? a : b);
  beginViewTransition(best.yaw, best.pitch);
}

function navigateTo(place) {
  if (experience.mode === 'autoplay') takeOverCamera();
  if (experience.mode !== 'explore') endExperience();
  const destination = [...place];
  if (destination[0] === 'Cutting tables') {
    destination[1] = 1.75;
    destination[2] = 2.45;
  }
  const route = nav.findPath(player.x, player.y, player.layer, destination[1], destination[2], destination[3]);
  if (!route.length) {
    showToast('No clear route to that place');
    return;
  }
  path = route;
  pathIndex = 0;
  activeDestination = place;
  closePanels();
  showToast(`Walking to ${place[0]}`);
}

function updateMovement(dt) {
  if (experience.mode === 'autoplay' || reader?.isOpen) return;
  let inputX = 0;
  let inputY = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) inputY += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) inputY -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) inputX += 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) inputX -= 1;
  inputX += joystickState.x;
  inputY += -joystickState.y;
  const magnitude = Math.hypot(inputX, inputY);
  if (magnitude > 0.08) {
    if (path.length) cancelPath();
    viewTransition = null;
    if (experience.mode === 'autoplay') takeOverCamera();
    inputX /= Math.max(1, magnitude);
    inputY /= Math.max(1, magnitude);
    const speed = keys.has('ShiftLeft') || keys.has('ShiftRight') ? RUN_SPEED : WALK_SPEED;
    const sin = Math.sin(player.yaw);
    const cos = Math.cos(player.yaw);
    const dx = (cos * inputX + sin * inputY) * speed * dt;
    const dy = (-sin * inputX + cos * inputY) * speed * dt;
    tryMove(dx, dy);
    return;
  }
  if (!path.length || pathIndex >= path.length) return;
  const target = path[pathIndex];
  const dx = target[0] - player.x;
  const dy = target[1] - player.y;
  const distance = Math.hypot(dx, dy);
  if (distance < 0.11) {
    player.layer = target[3];
    player.z = target[2];
    pathIndex++;
    if (pathIndex >= path.length) {
      const destination = activeDestination;
      cancelPath();
      if (destination) {
        chooseArrivalView(destination);
        showToast(`Arrived · ${destination[0]}`);
        exploreNarrativeText = `Arrived at ${destination[0]}. Drag to look around.`;
        exploreNarrativeUntil = performance.now() + 4800;
      }
    }
    return;
  }
  const speed = WALK_SPEED;
  const step = Math.min(distance, speed * dt);
  tryMove(dx / distance * step, dy / distance * step);
  const desiredYaw = Math.atan2(dx, dy);
  let deltaYaw = desiredYaw - player.yaw;
  while (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
  while (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
  player.yaw += deltaYaw * Math.min(1, dt * 5.5);
}

function handlePick(clientX, clientY) {
  if (reader?.isOpen) return;
  const { camera } = cameraForFrame();
  const hit = renderer.pick(clientX, clientY, camera);
  if (hit.book) {
    startSpell();
    return;
  }
  if (!hit.world) return;
  const [x, y] = hit.world;
  const target = nav.nearestWalkable(x, y, player.layer, 48);
  if (!target) {
    showToast('That surface is not walkable');
    return;
  }
  const world = nav.cellToWorld(...target);
  navigateTo(['Selected point', world[0], world[1], target[0], x, y, Math.max(0.4, world[2] + 1.1)]);
}

function setupPointerInput() {
  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || reader?.isOpen) return;
    canvas.setPointerCapture(event.pointerId);
    pointer = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      dragged: false,
    };
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!pointer || pointer.id !== event.pointerId || reader?.isOpen) return;
    const dx = event.clientX - pointer.lastX;
    const dy = event.clientY - pointer.lastY;
    pointer.lastX = event.clientX;
    pointer.lastY = event.clientY;
    if (Math.hypot(event.clientX - pointer.startX, event.clientY - pointer.startY) > 5) {
      if (!pointer.dragged) {
        pointer.dragged = true;
        canvas.classList.add('is-dragging');
        cancelPath();
        viewTransition = null;
        takeOverCamera();
      }
      player.yaw += dx * 0.0044;
      player.pitch = clamp(player.pitch - dy * 0.0044, -1.25, 1.25);
    }
  });
  const finish = (event) => {
    if (!pointer || pointer.id !== event.pointerId) return;
    const wasDragged = pointer.dragged;
    pointer = null;
    canvas.classList.remove('is-dragging');
    if (!wasDragged) handlePick(event.clientX, event.clientY);
  };
  canvas.addEventListener('pointerup', finish);
  canvas.addEventListener('pointercancel', () => {
    pointer = null;
    canvas.classList.remove('is-dragging');
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
}

function setupJoystick() {
  const update = (event) => {
    const rect = joystick.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    let dx = event.clientX - centerX;
    let dy = event.clientY - centerY;
    const radius = rect.width * 0.34;
    const distance = Math.hypot(dx, dy);
    if (distance > radius) {
      dx = dx / distance * radius;
      dy = dy / distance * radius;
    }
    joystickState.x = dx / radius;
    joystickState.y = dy / radius;
    joystickKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  };
  joystick.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    event.stopPropagation();
    joystickState.active = true;
    joystickState.id = event.pointerId;
    joystick.setPointerCapture(event.pointerId);
    update(event);
    if (experience.mode === 'autoplay') takeOverCamera();
  });
  joystick.addEventListener('pointermove', (event) => {
    if (!joystickState.active || joystickState.id !== event.pointerId) return;
    event.preventDefault();
    event.stopPropagation();
    update(event);
  });
  const release = (event) => {
    if (joystickState.id !== event.pointerId) return;
    joystickState.active = false;
    joystickState.id = null;
    joystickState.x = 0;
    joystickState.y = 0;
    joystickKnob.style.transform = 'translate(-50%, -50%)';
  };
  joystick.addEventListener('pointerup', release);
  joystick.addEventListener('pointercancel', release);
}

function setupUI() {
  autoplayButton.addEventListener('click', () => {
    if (experience.mode === 'autoplay') endExperience('Autoplay ended');
    else startAutoplay();
  });
  endSpellButton.addEventListener('click', () => endExperience('Spell ended'));
  exploreButton.addEventListener('click', () => {
    const open = explorePanel.hidden;
    closePanels();
    setPanel(explorePanel, exploreButton, open);
  });
  controlsButton.addEventListener('click', () => {
    const open = controlsPanel.hidden;
    closePanels();
    setPanel(controlsPanel, controlsButton, open);
  });
  document.querySelectorAll('[data-close]').forEach((button) => {
    button.addEventListener('click', () => {
      if (button.dataset.close === 'explore') setPanel(explorePanel, exploreButton, false);
      if (button.dataset.close === 'controls') setPanel(controlsPanel, controlsButton, false);
    });
  });
  readButton.addEventListener('click', () => reader.open());
  soundButton.addEventListener('click', async () => {
    const enabled = await audio.setEnabled(!audio.enabled);
    soundButton.textContent = enabled ? 'Sound on' : 'Sound off';
    soundButton.setAttribute('aria-pressed', String(enabled));
    showToast(enabled ? 'Sound on' : 'Sound off');
  });

  for (const place of assets.content.places) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'destination-button';
    const name = document.createElement('span');
    name.textContent = place[0];
    const floor = document.createElement('span');
    floor.textContent = place[3] === 0 ? 'Ground' : 'Upper';
    floor.style.color = 'rgba(229,216,191,.46)';
    floor.style.fontSize = '9px';
    button.append(name, floor);
    button.addEventListener('click', () => navigateTo(place));
    destinations.append(button);
  }

  window.addEventListener('keydown', (event) => {
    if (reader?.isOpen) {
      if (event.code === 'ArrowRight') { event.preventDefault(); reader.nextPage(); }
      if (event.code === 'ArrowLeft') { event.preventDefault(); reader.prevPage(); }
      if (event.code === 'Escape') { event.preventDefault(); reader.close(); }
      return;
    }
    if (event.code === 'Escape') {
      if (!explorePanel.hidden || !controlsPanel.hidden) closePanels();
      else if (experience.mode === 'spell') endExperience('Spell ended');
      else if (experience.mode === 'autoplay') endExperience('Autoplay ended');
      return;
    }
    if (event.code === 'KeyE') {
      const { camera } = cameraForFrame();
      if (canReadLedger(camera)) reader.open();
      return;
    }
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight'].includes(event.code)) {
      event.preventDefault();
      keys.add(event.code);
      if (experience.mode === 'autoplay') takeOverCamera();
      hint.classList.add('is-gone');
    }
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());
  window.addEventListener('resize', () => renderer.resize());
  document.addEventListener('visibilitychange', () => {
    lastFrame = performance.now();
    keys.clear();
  });
}

function frame(now) {
  const realDt = Math.max(0, (now - lastFrame) / 1000);
  const dt = Math.min(0.5, realDt);
  lastFrame = now;
  if (!document.hidden && !experience.paused) {
    dayTime += realDt;
    if (experience.mode === 'autoplay' || experience.mode === 'spell') {
      experience.time = Math.min(40, experience.time + realDt * CLOCK_SPEED);
      audio.update(experience.time);
      if (experience.time >= 40) endExperience('The daylight returns');
    }
    updateMovement(dt);
    updateViewTransition(now);
  }

  const { camera, effectCamera } = cameraForFrame();
  updateNarrativeBubble(now, camera);
  const overhead = renderer.isOverhead(experience.time) && experience.mode !== 'explore';
  if (hasRendered && overhead !== lastOverhead) renderer.captureCrossfade();
  lastOverhead = overhead;
  renderer.renderRuntime(camera, experience.time, dayTime, {
    effectCamera,
    stageProbes: experience.mode === 'autoplay' || (experience.mode === 'spell' && !experience.spellTakeover && overhead),
  });
  renderer.drawCrossfade(now);

  const canRead = canReadLedger(camera);
  readButton.hidden = !canRead;
  if (!hasRendered) {
    hasRendered = true;
    window.__ready = true;
    if (!captureMode) {
      loading.classList.add('is-ready');
      hintTimer = window.setTimeout(() => hint.classList.add('is-gone'), 8500);
      exploreNarrativeText = 'A wine-red ledger waits on the stand. Click it to begin.';
      exploreNarrativeUntil = performance.now() + 7200;
    }
  }
  rafId = requestAnimationFrame(frame);
}

async function startInteractive() {
  const [gridBytes, gridMeta] = await Promise.all([
    assets.loadBinary('navigation/grid.u8'),
    fetch(assets.url('navigation/grid.json')).then((response) => response.json()),
  ]);
  nav = new GridNavigation(new Uint8Array(gridBytes), gridMeta);
  const groundObstacles = [
    { type: 'rect', x: -0.72, y: -2.18, hx: 0.72, hy: 0.58 },
    { type: 'rect', x: 0.45, y: 2.45, hx: 1.16, hy: 0.66 },
    { type: 'rect', x: 0.45, y: 5.55, hx: 1.16, hy: 0.66 },
    { type: 'rect', x: -1.2, y: 8.7, hx: 0.98, hy: 0.58 },
    { type: 'rect', x: 3.95, y: 6.2, hx: 0.58, hy: 0.48 },
    { type: 'rect', x: 3.95, y: 10.6, hx: 0.58, hy: 0.48 },
    { type: 'circle', x: -3.0, y: 0.8, r: 0.34 },
    { type: 'circle', x: -2.1, y: 1.4, r: 0.31 },
    { type: 'circle', x: 1.2, y: 8.8, r: 0.34 },
    { type: 'circle', x: 2.2, y: 9.4, r: 0.31 },
  ];
  groundObstacles.forEach((obstacle) => nav.addObstacle(obstacle));
  trajectory = assets.cameras.get('autoplay-960x600');
  audio = new AtelierAudio();
  reader = new LedgerReader(assets.content, assets.url(''), startSpell);
  setupPointerInput();
  setupJoystick();
  setupUI();
  updateModeUI();

  window.__drape = {
    get state() {
      return {
        mode: experience.mode,
        time: experience.time,
        spellTakeover: experience.spellTakeover,
        viewTransition: !!viewTransition,
        narrative: lastNarrativeKey === 'hidden' ? null : narrativeText.textContent,
        player: { ...player },
        pathRemaining: path.length - pathIndex,
        destination: activeDestination?.[0] || null,
        sound: audio.enabled,
        readerOpen: reader.isOpen,
      };
    },
    startAutoplay,
    startSpell,
    end: endExperience,
    navigateTo,
    openReader: () => reader.open(),
    closeReader: () => reader.close(),
    nextPage: () => reader.nextPage(),
    prevPage: () => reader.prevPage(),
    pause: (value = true) => { experience.paused = value; },
    stopRender: () => cancelAnimationFrame(rafId),
    setTime: (value) => { experience.time = clamp(value, 0, 40); },
    renderer,
    assets,
    nav,
  };
  lastFrame = performance.now();
  requestAnimationFrame(frame);
}

async function main() {
  const gl = canvas.getContext('webgl', {
    alpha: false,
    antialias: true,
    depth: true,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });
  if (!gl) throw new Error('WebGL 1 is not available. Enable hardware acceleration and reload.');
  gl.getExtension('OES_element_index_uint');
  assets = new AssetManager(gl, 'assets/');
  await assets.load((message, progress) => {
    loadingStatus.textContent = `${message} · ${Math.round(progress * 100)}%`;
  });
  renderer = new Renderer(canvas, assets);
  await renderer.init();
  renderer.resize();

  if (captureMode && requestedFrame) {
    chrome.hidden = true;
    hint.hidden = true;
    document.getElementById('touch-controls').hidden = true;
    renderer.renderExact(requestedFrame);
    loading.classList.add('is-ready');
    window.__captureReady = true;
    window.__drape = { renderer, assets };
    return;
  }
  await startInteractive();
}

main().catch((error) => {
  console.error(error);
  loadingStatus.textContent = error.message || 'The atelier could not be opened.';
  loading.classList.remove('is-ready');
  window.__error = String(error.stack || error);
});
