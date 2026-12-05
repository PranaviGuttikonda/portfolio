import * as THREE from 'three';
import { createBit } from './model.js';
import { Animator } from './animator.js';
import { Behavior } from './behavior.js';

// Sample nudges for the preview bubble. Each `icon` is a face icon in face.js.
export const NUDGES = [
  { icon: 'class', tag: 'Coming up', text: 'Team sync starts in 10 minutes' },
  { icon: 'due', tag: 'Due soon', text: 'Project report is due at 5 PM' },
  { icon: 'github', tag: 'GitHub', text: 'New review on your pull request' },
  { icon: 'weather', tag: 'Weather', text: 'Rain after 3 PM, grab an umbrella' },
];

/**
 * Given: an empty box element and a callback for nudges.
 * Approach: the same model, face and behavior code as the Mac app, framed a
 *   little closer and driven by the visitor's cursor. Frames are only drawn
 *   while the preview is active, so a hidden tab costs nothing.
 *
 * @param {HTMLElement} box
 * @param {{ onNudge: (n: { icon: string, tag: string, text: string } | null) => void }} opts
 */
export function mountBit(box, { onNudge }) {
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const parts = createBit();
  const { scene, camera, bot } = parts;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.domElement.setAttribute('aria-hidden', 'true');
  box.prepend(renderer.domElement);

  const animator = new Animator(parts, { reduceMotion });
  const behavior = new Behavior(animator);
  behavior.headphones = true;
  animator.presence = 0;
  animator.presenceTarget = 0;

  const resize = () => {
    const w = box.clientWidth;
    const h = box.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.position.set(0, 2.05, w < 600 ? 7.2 : 8.4);
    camera.lookAt(0, 1.75, 0);
    camera.updateProjectionMatrix();
  };
  const sizer = new ResizeObserver(resize);
  sizer.observe(box);
  resize();

  // Eyes and head follow the cursor anywhere on the page; hovering him reacts.
  const ray = new THREE.Raycaster();
  const onMove = (e) => {
    const r = box.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    const dy = e.clientY - (r.top + r.height * 0.55);
    animator.look(dx / 500, dy / 350);
    behavior.onCursor(dx, dy);
    const x = ((e.clientX - r.left) / r.width) * 2 - 1;
    const y = -((e.clientY - r.top) / r.height) * 2 + 1;
    ray.setFromCamera(new THREE.Vector2(x, y), camera);
    const over = x > -1 && x < 1 && y > -1 && y < 1 && ray.intersectObject(bot, true).length > 0;
    box.style.cursor = over ? 'pointer' : 'default';
    behavior.onHover(over);
  };
  const onClick = () => animator.express('happy', 1400);

  // Every 16s: the ear twitch and icon from the app, then the bubble.
  let nudgeAt = 0;
  const timers = [];
  const remind = () => {
    const n = NUDGES[nudgeAt++ % NUDGES.length];
    animator.notify(n.icon);
    timers.push(setTimeout(() => onNudge(n), 1100));
    timers.push(setTimeout(() => onNudge(null), 5200));
  };

  let raf = 0;
  let ticker = 0;
  let nudger = 0;
  let first = 0;
  let last = 0;
  let entered = false;
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    animator.update(now, dt);
    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  };

  const start = () => {
    if (raf) return;
    if (!entered) {
      entered = true;
      animator.setPresence(true); // he climbs in the first time he's shown
    }
    addEventListener('pointermove', onMove);
    box.addEventListener('click', onClick);
    ticker = window.setInterval(() => behavior.tick('idle'), 250);
    first = window.setTimeout(remind, 4500);
    nudger = window.setInterval(remind, 16000);
    last = performance.now();
    raf = requestAnimationFrame(frame);
  };

  const stop = () => {
    if (!raf) return;
    cancelAnimationFrame(raf);
    raf = 0;
    removeEventListener('pointermove', onMove);
    box.removeEventListener('click', onClick);
    clearInterval(ticker);
    clearInterval(nudger);
    clearTimeout(first);
    timers.splice(0).forEach(clearTimeout);
    onNudge(null);
  };

  return {
    /** @param {boolean} on */
    setActive: (on) => (on ? start() : stop()),
    destroy: () => {
      stop();
      sizer.disconnect();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
