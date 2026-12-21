'use client';

import { useEffect, useRef } from 'react';
import type * as THREE from 'three';
import { currentSeason } from '@/lib/season';

/**
 * 3D bowling lane behind the home-page hero.
 * - Loads three.js only in the browser, after the page is interactive (no effect on static render / SEO).
 * - A ball rolls down a neon lane and knocks the pins over; it repeats every few seconds,
 *   and a click/tap on the lane bowls again straight away.
 * - Pauses when the hero is off screen or the tab is hidden.
 * - prefers-reduced-motion: draws one still frame, no animation.
 * - No WebGL: renders nothing, the existing emoji pins stay.
 * - Follows Glow Bowl Mode (body.glow-mode) with brighter blacklight colours.
 */
export default function Hero3D() {
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    const hero = mount.closest('.hero') as HTMLElement | null;

    // WebGL check before loading anything
    const test = document.createElement('canvas');
    const hasGL = !!(test.getContext('webgl2') || test.getContext('webgl'));
    if (!hasGL) return;

    let disposed = false;
    let cleanup = () => {};

    import('three').then((THREE) => {
      if (disposed) return;

      const xmas = currentSeason() === 'christmas';
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const isSmall = () => window.innerWidth < 900;
      const lowPower = isSmall() || (navigator.hardwareConcurrency || 4) <= 4;

      // ---------- renderer / scene / camera ----------
      const renderer = new THREE.WebGLRenderer({ antialias: !lowPower, alpha: true, powerPreference: 'high-performance' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowPower ? 1.25 : 2));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.15;
      renderer.domElement.setAttribute('aria-hidden', 'true');
      mount.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      scene.fog = new THREE.Fog(0x0a0118, 16, 42);

      const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);

      // ---------- lights ----------
      const ambient = new THREE.AmbientLight(0x6b4fa0, 0.55);
      scene.add(ambient);
      const key = new THREE.DirectionalLight(0xffffff, 1.4);
      key.position.set(4, 10, 6);
      scene.add(key);
      const pinkLight = new THREE.PointLight(xmas ? 0xff2030 : 0xff2e93, 30, 18, 1.6);
      pinkLight.position.set(-2.2, 1.6, -6);
      scene.add(pinkLight);
      const cyanLight = new THREE.PointLight(xmas ? 0x20e060 : 0x00f0ff, 30, 18, 1.6);
      cyanLight.position.set(2.2, 1.6, -6);
      scene.add(cyanLight);
      const pinLight = new THREE.PointLight(0xffe6c0, 28, 10, 1.5);
      pinLight.position.set(0, 3, -17);
      scene.add(pinLight);

      // ---------- lane ----------
      const LANE_W = 2.2;
      const LANE_LEN = 20;
      const LANE_Z0 = 4; // foul line end (near camera)
      const laneGroup = new THREE.Group();
      scene.add(laneGroup);

      // wood texture drawn on a canvas (boards + arrows)
      const woodCanvas = document.createElement('canvas');
      woodCanvas.width = 256;
      woodCanvas.height = 1024;
      const wc = woodCanvas.getContext('2d')!;
      const boards = 20;
      for (let i = 0; i < boards; i++) {
        const shade = 150 + ((i * 37) % 30);
        wc.fillStyle = `rgb(${shade + 40},${shade - 5},${shade - 70})`;
        wc.fillRect((i * 256) / boards, 0, 256 / boards, 1024);
        wc.fillStyle = 'rgba(60,30,10,0.35)';
        wc.fillRect((i * 256) / boards, 0, 1, 1024);
      }
      // aiming arrows
      wc.fillStyle = 'rgba(40,20,60,0.8)';
      for (let a = 0; a < 7; a++) {
        const x = 128 + (a - 3) * 26;
        const y = 760 - Math.abs(a - 3) * 22;
        wc.beginPath();
        wc.moveTo(x, y - 20);
        wc.lineTo(x - 7, y + 6);
        wc.lineTo(x + 7, y + 6);
        wc.closePath();
        wc.fill();
      }
      const woodTex = new THREE.CanvasTexture(woodCanvas);
      woodTex.colorSpace = THREE.SRGBColorSpace;
      woodTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

      const lane = new THREE.Mesh(
        new THREE.PlaneGeometry(LANE_W, LANE_LEN),
        new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.25, metalness: 0.05 })
      );
      lane.rotation.x = -Math.PI / 2;
      lane.position.set(0, 0, LANE_Z0 - LANE_LEN / 2);
      laneGroup.add(lane);

      // gutters
      const gutterMat = new THREE.MeshStandardMaterial({ color: 0x1b1030, roughness: 0.5, metalness: 0.6 });
      for (const side of [-1, 1]) {
        const g = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, LANE_LEN, 16, 1, true, 0, Math.PI), gutterMat);
        g.rotation.x = Math.PI / 2;
        g.rotation.z = Math.PI;
        g.position.set(side * (LANE_W / 2 + 0.22), 0.02, LANE_Z0 - LANE_LEN / 2);
        laneGroup.add(g);
      }

      // neon edge strips
      const neonPink = new THREE.MeshBasicMaterial({ color: 0xff2e93 });
      const neonCyan = new THREE.MeshBasicMaterial({ color: 0x00f0ff });
      const strips: THREE.Mesh[] = [];
      for (const side of [-1, 1]) {
        const s = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, LANE_LEN), side < 0 ? neonPink : neonCyan);
        s.position.set(side * (LANE_W / 2 + 0.47), 0.06, LANE_Z0 - LANE_LEN / 2);
        laneGroup.add(s);
        strips.push(s);
      }

      // pin deck glow bar
      const masking = new THREE.Mesh(
        new THREE.BoxGeometry(5, 0.08, 0.08),
        new THREE.MeshBasicMaterial({ color: 0xffe600 })
      );
      masking.position.set(0, 1.9, LANE_Z0 - LANE_LEN - 0.5);
      laneGroup.add(masking);

      // ---------- pins ----------
      const pinProfile: THREE.Vector2[] = [];
      const pts: [number, number][] = [
        [0.0, 0.0], [0.09, 0.0], [0.11, 0.05], [0.145, 0.16], [0.155, 0.24], [0.14, 0.33],
        [0.1, 0.42], [0.065, 0.5], [0.058, 0.55], [0.07, 0.61], [0.075, 0.66], [0.06, 0.72], [0.0, 0.76],
      ];
      for (const [r, y] of pts) pinProfile.push(new THREE.Vector2(r, y));
      const PIN_SCALE = 1.6;
      const pinGeo = new THREE.LatheGeometry(pinProfile, lowPower ? 14 : 24);
      pinGeo.scale(PIN_SCALE, PIN_SCALE, PIN_SCALE);
      const pinMat = new THREE.MeshStandardMaterial({ color: 0xf8f4ee, roughness: 0.25, metalness: 0.0 });
      const stripeGeo = new THREE.CylinderGeometry(0.062 * PIN_SCALE, 0.066 * PIN_SCALE, 0.025 * PIN_SCALE, lowPower ? 14 : 24, 1, true);
      const stripeMat = new THREE.MeshStandardMaterial({ color: 0xd40f3c, roughness: 0.3, side: THREE.DoubleSide });

      const PIN_DECK_Z = LANE_Z0 - LANE_LEN + 2.2;
      const SPACING = 0.42;
      const pinStarts: THREE.Vector3[] = [];
      for (let row = 0; row < 4; row++) {
        for (let i = 0; i <= row; i++) {
          pinStarts.push(new THREE.Vector3((i - row / 2) * SPACING, 0, PIN_DECK_Z - row * SPACING * 0.87));
        }
      }
      type Pin = { obj: THREE.Group; vel: THREE.Vector3; spin: THREE.Vector3; hit: boolean; start: THREE.Vector3 };
      const pins: Pin[] = pinStarts.map((p) => {
        const g = new THREE.Group();
        g.add(new THREE.Mesh(pinGeo, pinMat));
        for (const y of [0.535, 0.575]) {
          const s = new THREE.Mesh(stripeGeo, stripeMat);
          s.position.y = y * PIN_SCALE;
          g.add(s);
        }
        g.position.copy(p);
        scene.add(g);
        return { obj: g, vel: new THREE.Vector3(), spin: new THREE.Vector3(), hit: false, start: p.clone() };
      });

      // ---------- ball ----------
      const BALL_R = 0.27;
      const ballCanvas = document.createElement('canvas');
      ballCanvas.width = 512;
      ballCanvas.height = 256;
      const bc = ballCanvas.getContext('2d')!;
      if (xmas) {
        // Christmas ornament: deep red with gold and green bands and little snowflakes
        const g2 = bc.createLinearGradient(0, 0, 0, 256);
        g2.addColorStop(0, '#7a0010');
        g2.addColorStop(0.5, '#e0102e');
        g2.addColorStop(1, '#7a0010');
        bc.fillStyle = g2;
        bc.fillRect(0, 0, 512, 256);
        for (const [y, h, c] of [[70, 14, '#ffd34d'], [88, 6, '#1f9d4c'], [168, 6, '#1f9d4c'], [176, 14, '#ffd34d']] as [number, number, string][]) {
          bc.fillStyle = c;
          bc.fillRect(0, y, 512, h);
        }
        bc.fillStyle = 'rgba(255,255,255,0.85)';
        bc.font = '22px sans-serif';
        for (let i = 0; i < 10; i++) bc.fillText('❄', 20 + i * 52, i % 2 ? 140 : 40);
      } else {
        const grad = bc.createLinearGradient(0, 0, 512, 256);
        grad.addColorStop(0, '#ff2e93');
        grad.addColorStop(0.5, '#9d4edd');
        grad.addColorStop(1, '#00f0ff');
        bc.fillStyle = grad;
        bc.fillRect(0, 0, 512, 256);
        // swirl
        bc.strokeStyle = 'rgba(255,255,255,0.18)';
        bc.lineWidth = 10;
        for (let i = 0; i < 6; i++) {
          bc.beginPath();
          for (let x = 0; x <= 512; x += 8) {
            const y = 128 + Math.sin(x / 40 + i) * 60 + (i - 3) * 22;
            if (x === 0) bc.moveTo(x, y);
            else bc.lineTo(x, y);
          }
          bc.stroke();
        }
      }
      // finger holes
      bc.fillStyle = '#12051f';
      for (const [x, y] of [[250, 92], [272, 92], [261, 130]]) {
        bc.beginPath();
        bc.arc(x, y, 7, 0, Math.PI * 2);
        bc.fill();
      }
      const ballTex = new THREE.CanvasTexture(ballCanvas);
      ballTex.colorSpace = THREE.SRGBColorSpace;
      const ball = new THREE.Mesh(
        new THREE.SphereGeometry(BALL_R, lowPower ? 24 : 40, lowPower ? 16 : 28),
        new THREE.MeshStandardMaterial({ map: ballTex, roughness: 0.12, metalness: 0.25, emissive: xmas ? 0x400008 : 0x2a0a40, emissiveIntensity: 0.4 })
      );
      scene.add(ball);

      // ---------- Christmas extras (only in season) ----------
      let lights: THREE.InstancedMesh | null = null;
      let snow: THREE.Points | null = null;
      let snowVel: Float32Array | null = null;
      const xmasColors = [0xff2030, 0x20e060, 0xffd34d, 0xffffff];
      const SNOW_BOX = { x: 8, y: 6, z0: LANE_Z0 + 3, z1: LANE_Z0 - LANE_LEN };
      if (xmas) {
        // Santa hat on the head pin
        const hat = new THREE.Group();
        const red = new THREE.MeshStandardMaterial({ color: 0xd4102a, roughness: 0.7 });
        const white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, emissive: 0x333333 });
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.34, 20), red);
        cone.position.y = 0.17;
        cone.rotation.z = -0.35;
        cone.position.x = 0.04;
        const brim = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.035, 10, 24), white);
        brim.rotation.x = Math.PI / 2;
        const pom = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), white);
        pom.position.set(0.15, 0.33, 0);
        hat.add(cone, brim, pom);
        hat.position.y = 0.7 * PIN_SCALE;
        pins[0].obj.add(hat);

        // string lights along both gutters
        const perSide = lowPower ? 22 : 34;
        lights = new THREE.InstancedMesh(new THREE.SphereGeometry(0.045, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), perSide * 2);
        const m = new THREE.Matrix4();
        let k = 0;
        for (const side of [-1, 1]) {
          for (let i = 0; i < perSide; i++) {
            const z = LANE_Z0 - (i / (perSide - 1)) * LANE_LEN;
            m.makeTranslation(side * (LANE_W / 2 + 0.47), 0.12 + Math.sin(i * 1.3) * 0.02, z);
            lights.setMatrixAt(k++, m);
          }
        }
        scene.add(lights);

        // falling snow
        const count = lowPower ? 220 : 500;
        const pos = new Float32Array(count * 3);
        snowVel = new Float32Array(count);
        for (let i = 0; i < count; i++) {
          pos[i * 3] = (Math.random() - 0.5) * SNOW_BOX.x;
          pos[i * 3 + 1] = Math.random() * SNOW_BOX.y;
          pos[i * 3 + 2] = SNOW_BOX.z1 + Math.random() * (SNOW_BOX.z0 - SNOW_BOX.z1);
          snowVel[i] = 0.35 + Math.random() * 0.5;
        }
        const flake = document.createElement('canvas');
        flake.width = flake.height = 32;
        const fc = flake.getContext('2d')!;
        const fg = fc.createRadialGradient(16, 16, 0, 16, 16, 16);
        fg.addColorStop(0, 'rgba(255,255,255,1)');
        fg.addColorStop(0.5, 'rgba(255,255,255,0.6)');
        fg.addColorStop(1, 'rgba(255,255,255,0)');
        fc.fillStyle = fg;
        fc.fillRect(0, 0, 32, 32);
        const sg = new THREE.BufferGeometry();
        sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        snow = new THREE.Points(sg, new THREE.PointsMaterial({
          size: 0.09, map: new THREE.CanvasTexture(flake), transparent: true, depthWrite: false, opacity: 0.9,
        }));
        scene.add(snow);
      }
      let lightPhase = -1;
      function updateXmas(dt: number) {
        if (lights) {
          const phase = Math.floor(performance.now() / 650);
          if (phase !== lightPhase) {
            lightPhase = phase;
            const c = new THREE.Color();
            for (let i = 0; i < lights.count; i++) lights.setColorAt(i, c.setHex(xmasColors[(i + phase) % xmasColors.length]));
            if (lights.instanceColor) lights.instanceColor.needsUpdate = true;
          }
        }
        if (snow && snowVel) {
          const a = snow.geometry.getAttribute('position') as THREE.BufferAttribute;
          const t = performance.now() / 1000;
          for (let i = 0; i < snowVel.length; i++) {
            let y = a.getY(i) - snowVel[i] * dt;
            if (y < 0) y += SNOW_BOX.y;
            a.setY(i, y);
            a.setX(i, a.getX(i) + Math.sin(t + i) * 0.12 * dt);
          }
          a.needsUpdate = true;
        }
      }
      updateXmas(0);
      const ballGlow = new THREE.PointLight(0xff2e93, 6, 3, 2);
      scene.add(ballGlow);

      // ---------- animation state ----------
      const BALL_START = new THREE.Vector3(0.15, BALL_R, LANE_Z0 - 0.5);
      let rolling = false;
      let ballZ = 0;
      let rollT = 0;
      let afterStrike = 0;
      let idleTimer = 0;
      const ROLL_TIME = 2.1; // seconds down the lane
      const RESET_AFTER = 3.2; // seconds after impact

      function resetPins() {
        for (const p of pins) {
          p.obj.position.copy(p.start);
          p.obj.rotation.set(0, Math.random() * Math.PI, 0);
          p.vel.set(0, 0, 0);
          p.spin.set(0, 0, 0);
          p.hit = false;
        }
      }
      function resetBall() {
        ball.position.copy(BALL_START);
        ballZ = BALL_START.z;
        ball.rotation.set(0, 0, 0);
        rolling = false;
        rollT = 0;
        afterStrike = 0;
        idleTimer = 0;
      }
      function bowl() {
        if (rolling) return;
        resetPins();
        resetBall();
        rolling = true;
      }
      resetPins();
      resetBall();

      // ---------- sizing / camera framing ----------
      let lookTarget = new THREE.Vector3();
      function frame() {
        const w = mount!.clientWidth || window.innerWidth;
        const h = mount!.clientHeight || window.innerHeight;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        if (isSmall()) {
          // phones: lane straight down the middle, behind the text
          camera.fov = 50;
          camera.position.set(0, 2.4, LANE_Z0 + 3.6);
          lookTarget = new THREE.Vector3(0, 0.2, LANE_Z0 - 14);
          camera.setViewOffset(w, h, 0, 0, w, h);
        } else {
          // desktop: lane sits on the right half, text on the left
          camera.fov = 38;
          camera.position.set(-1.4, 2.1, LANE_Z0 + 4.2);
          lookTarget = new THREE.Vector3(-0.2, 0.3, LANE_Z0 - 13);
          camera.setViewOffset(w, h, -w * 0.22, 0, w, h);
        }
        camera.lookAt(lookTarget);
        camera.updateProjectionMatrix();
      }
      frame();

      // ---------- glow mode ----------
      function applyGlow() {
        const glow = document.body.classList.contains('glow-mode');
        ambient.color.set(glow ? 0x3a1a8a : 0x6b4fa0);
        ambient.intensity = glow ? 0.35 : 0.55;
        key.intensity = glow ? 0.6 : 1.4;
        pinkLight.intensity = glow ? 55 : 30;
        cyanLight.intensity = glow ? 55 : 30;
        pinMat.emissive.set(glow ? 0x5a2aff : 0x000000);
        pinMat.emissiveIntensity = glow ? 0.35 : 0;
        if (xmas) {
          neonPink.color.set(glow ? 0xff1a40 : 0xd4102a);
          neonCyan.color.set(glow ? 0x39ff14 : 0x1f9d4c);
        } else {
          neonPink.color.set(glow ? 0xff00ff : 0xff2e93);
          neonCyan.color.set(glow ? 0x39ff14 : 0x00f0ff);
        }
      }
      applyGlow();
      const glowObserver = new MutationObserver(applyGlow);
      glowObserver.observe(document.body, { attributes: true, attributeFilter: ['class'] });

      // ---------- interaction ----------
      const mouse = { x: 0, y: 0 };
      function onMove(e: PointerEvent) {
        const r = mount!.getBoundingClientRect();
        mouse.x = ((e.clientX - r.left) / r.width) * 2 - 1;
        mouse.y = ((e.clientY - r.top) / r.height) * 2 - 1;
      }
      function onClick(e: MouseEvent) {
        // ignore clicks on links/buttons in the hero
        const t = e.target as HTMLElement;
        if (t.closest('a, button, [role="button"], input, .hero-deal-badge')) return;
        bowl();
      }
      hero?.addEventListener('pointermove', onMove);
      hero?.addEventListener('click', onClick);

      // ---------- simulation step ----------
      const tmp = new THREE.Vector3();
      function step(dt: number) {
        // ball
        if (rolling) {
          rollT += dt;
          const t = Math.min(rollT / ROLL_TIME, 1);
          const hook = Math.sin(t * Math.PI) * 0.3 - 0.15 * t; // slight hook into the pocket
          ballZ = rollT <= ROLL_TIME
            ? BALL_START.z + (PIN_DECK_Z + 0.4 - BALL_START.z) * t
            : ballZ - dt * 8; // keeps going through the pins
          ball.position.set(BALL_START.x + hook, BALL_R, Math.max(ballZ, LANE_Z0 - LANE_LEN - 0.2));
          ball.rotation.x -= dt * 14;
          for (const p of pins) {
            tmp.subVectors(p.obj.position, ball.position);
            tmp.y = 0;
            if (!p.hit && tmp.length() < BALL_R + 0.22) {
              p.hit = true;
              tmp.normalize();
              p.vel.set(tmp.x * (2 + Math.random() * 2), 1.5 + Math.random() * 2.2, -3 - Math.random() * 3);
              p.spin.set(-(4 + Math.random() * 6), Math.random() * 4 - 2, (Math.random() - 0.5) * 8);
            }
          }
          if (rollT > ROLL_TIME) afterStrike += dt;
        } else {
          idleTimer += dt;
          if (idleTimer > 1.2) bowl();
        }

        // pins: chain reaction + simple physics
        for (const p of pins) {
          if (!p.hit) continue;
          for (const q of pins) {
            if (q.hit || q === p) continue;
            tmp.subVectors(q.obj.position, p.obj.position);
            tmp.y = 0;
            if (tmp.length() < 0.38) {
              q.hit = true;
              tmp.normalize();
              q.vel.set(tmp.x * 2.5 + (Math.random() - 0.5), 1 + Math.random() * 1.8, -2.5 - Math.random() * 2);
              q.spin.set(-(3 + Math.random() * 5), Math.random() * 3 - 1.5, (Math.random() - 0.5) * 7);
            }
          }
          p.vel.y -= 9.8 * dt;
          p.obj.position.addScaledVector(p.vel, dt);
          p.obj.rotation.x += p.spin.x * dt;
          p.obj.rotation.y += p.spin.y * dt;
          p.obj.rotation.z += p.spin.z * dt;
          if (p.obj.position.y < 0.05) {
            p.obj.position.y = 0.05;
            p.vel.y = Math.abs(p.vel.y) * 0.25;
            p.vel.x *= 0.8;
            p.vel.z *= 0.8;
            p.spin.multiplyScalar(0.85);
          }
          // keep them inside the pit
          p.obj.position.x = THREE.MathUtils.clamp(p.obj.position.x, -LANE_W / 2 - 0.6, LANE_W / 2 + 0.6);
          if (p.obj.position.z < LANE_Z0 - LANE_LEN - 0.3) {
            p.obj.position.z = LANE_Z0 - LANE_LEN - 0.3;
            p.vel.z = Math.abs(p.vel.z) * 0.2;
          }
        }

        if (afterStrike > RESET_AFTER) {
          resetPins();
          resetBall();
        }

        // ball light follows the ball
        ballGlow.position.set(ball.position.x, ball.position.y + 0.4, ball.position.z + 0.3);
        ballGlow.visible = rolling;

        // camera drift with mouse
        const baseX = isSmall() ? 0 : -1.4;
        camera.position.x += (baseX + mouse.x * 0.35 - camera.position.x) * Math.min(dt * 2, 1);
        camera.position.y += ((isSmall() ? 2.4 : 2.1) - mouse.y * 0.2 - camera.position.y) * Math.min(dt * 2, 1);
        camera.lookAt(lookTarget);

        updateXmas(dt);

        // neon pulse
        const pulse = 0.85 + Math.sin(performance.now() / 600) * 0.15;
        strips.forEach((s) => s.scale.set(1, pulse, 1));
      }

      // ---------- loop with pause when hidden ----------
      let visible = true;
      let raf = 0;
      let last = performance.now();
      function loop(now: number) {
        raf = 0;
        const dt = Math.min((now - last) / 1000, 1 / 20);
        last = now;
        step(dt);
        renderer.render(scene, camera);
        if (visible && !document.hidden) raf = requestAnimationFrame(loop);
      }
      function start() {
        if (raf || reduceMotion) return;
        last = performance.now();
        raf = requestAnimationFrame(loop);
      }
      const io = new IntersectionObserver((entries) => {
        visible = entries[0]?.isIntersecting ?? true;
        if (visible) start();
      });
      io.observe(mount);
      const onVis = () => { if (!document.hidden && visible) start(); };
      document.addEventListener('visibilitychange', onVis);

      const onResize = () => { frame(); if (reduceMotion) renderer.render(scene, camera); };
      window.addEventListener('resize', onResize);

      if (reduceMotion) {
        // one still frame: pins standing, ball at the foul line
        renderer.render(scene, camera);
      } else {
        start();
      }
      hero?.classList.add('hero-3d-on');
      mount.classList.add('ready');

      cleanup = () => {
        if (raf) cancelAnimationFrame(raf);
        io.disconnect();
        glowObserver.disconnect();
        document.removeEventListener('visibilitychange', onVis);
        window.removeEventListener('resize', onResize);
        hero?.removeEventListener('pointermove', onMove);
        hero?.removeEventListener('click', onClick);
        hero?.classList.remove('hero-3d-on');
        scene.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.geometry) m.geometry.dispose();
          const mat = m.material as THREE.Material | THREE.Material[] | undefined;
          if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
          else mat?.dispose();
        });
        woodTex.dispose();
        ballTex.dispose();
        renderer.dispose();
        renderer.domElement.remove();
      };
    });

    return () => {
      disposed = true;
      cleanup();
    };
  }, []);

  return <div ref={mountRef} className="hero-3d" aria-hidden="true" />;
}
