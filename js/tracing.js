/**
 * Mesin Menulis Terpandu — Desain Persis Referensi Khan Academy Kids
 * - Dua warna kontras tegas: jalur pastel lembut (belum) vs warna solid penuh (sudah)
 * - Titik-titik bulat putih bertepi tipis merata (pearl beads) sepanjang garis aktif
 * - Tombol bulat biru-tosca mengilap dengan panah putih tebal yang BERPUTAR mengikuti arah garis
 * - Bisa digeser mulus sepanjang garis lurus maupun kurva (berdasarkan arc-length)
 * - Badge angka langkah (2, 3, 4...) selalu terlihat tanpa saling menutupi
 */
import { STROKE_PATHS } from '../data/stroke-paths.js';
import { playSparkle, playPop } from './audio.js';

// Pasangan warna solid tegas + warna jalur pastel lembut (Two-Tone High Contrast)
const COLOR_PAIRS = {
  '#3AA6F5': { fill: '#2B92E4', track: '#CBE6FB', beadStroke: '#4D95CA' },
  '#E04848': { fill: '#D93B3B', track: '#F4C2C6', beadStroke: '#7A9CB2' },
  '#FF6B6B': { fill: '#D93B3B', track: '#F4C2C6', beadStroke: '#7A9CB2' },
  '#4DC46D': { fill: '#35AF57', track: '#C5EBCE', beadStroke: '#4E9A64' },
  '#FF8A4C': { fill: '#EC6E2E', track: '#FCD4BE', beadStroke: '#C27A54' },
  '#9D72E8': { fill: '#8252D6', track: '#E1D4F7', beadStroke: '#7C62AD' },
};

export class SmartTracer {
  constructor(canvas, { onProgress, onStrokeChange, onStrokeComplete, onComplete } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onProgress = onProgress || (() => {});
    this.onStrokeChange = onStrokeChange || (() => {});
    this.onStrokeComplete = onStrokeComplete || (() => {});
    this.onComplete = onComplete || (() => {});

    this.char = 'A';
    this.strokeColor = '#D93B3B';
    this.strokes = [];
    this.activeStroke = 0;
    this.strokeCursor = 0; // indeks pada resampled points (spacing merata)
    this.isDragging = false;
    this.completed = false;
    this.sparkleCounter = 0;

    // Demo & efek halus
    this.demoActive = false;
    this.demoStart = 0;
    this.demoDuration = 1200;
    this.pulsePhase = 0;
    this.hintPulse = 0;
    this.particles = [];
    this.rafId = null;

    this._bindEvents();
    this.resize();
    this._startLoop();
  }

  _getPair() {
    return COLOR_PAIRS[this.strokeColor] || {
      fill: this.strokeColor,
      track: `${this.strokeColor}38`,
      beadStroke: '#6D8DA2',
    };
  }

  _bindEvents() {
    this._onDown = (e) => {
      e.preventDefault();
      if (this.completed) return;
      const p = this._getPoint(e);
      const pts = this._getActivePoints();
      if (!pts.length) return;

      this.demoActive = false;
      const knobPt = pts[Math.min(this.strokeCursor, pts.length - 1)];
      const startPt = pts[0];
      const hitRadius = this.size * 0.3;

      const dKnob = this._dist(p, knobPt);
      const dStart = this._dist(p, startPt);

      if (dKnob <= hitRadius || dStart <= hitRadius) {
        this.isDragging = true;
        try { this.canvas.setPointerCapture?.(e.pointerId); } catch {}
        playSparkle(this._getOverallProgress());
        this._spawnSparkles(knobPt.x, knobPt.y, 4);

        // Titik mikro (huruf i / j) langsung selesai saat diketuk
        if (this._isDotStroke(pts)) {
          this.strokeCursor = pts.length - 1;
          this._finishActiveStroke();
        }
      } else {
        this.hintPulse = 1;
        this._spawnSparkles(knobPt.x, knobPt.y, 6);
        playPop();
      }
    };

    this._onMove = (e) => {
      if (!this.isDragging || this.completed) return;
      e.preventDefault();
      const p = this._getPoint(e);
      const pts = this._getActivePoints();
      if (!pts.length) return;

      const trackRadius = this.size * 0.28;
      // Hanya maju ke depan dalam jendela wajar agar kurva tertutup (b, O, 0, 8) tidak lompat
      const windowEnd = Math.min(pts.length - 1, this.strokeCursor + Math.max(8, Math.floor(pts.length * 0.32)));
      let bestIdx = this.strokeCursor;
      let bestDist = Infinity;

      for (let i = this.strokeCursor; i <= windowEnd; i++) {
        const d = this._dist(p, pts[i]);
        if (d <= trackRadius && d <= bestDist + 2) {
          bestDist = d;
          bestIdx = i;
        }
      }

      if (bestIdx > this.strokeCursor) {
        this.strokeCursor = bestIdx;
        this.sparkleCounter += 1;
        const head = pts[this.strokeCursor];
        if (this.sparkleCounter % 3 === 0) {
          this._spawnSparkles(head.x, head.y, 2);
        }
        if (this.sparkleCounter % 6 === 0) {
          playSparkle(this._getOverallProgress());
        }
        this.onProgress(this._getOverallProgress());

        // Selesaikan stroke sedikit lebih awal (88%) agar sangat responsif
        if (this.strokeCursor >= Math.max(1, Math.floor((pts.length - 1) * 0.88))) {
          this.strokeCursor = pts.length - 1;
          this._finishActiveStroke();
        }
      }
    };

    this._onUp = () => {
      this.isDragging = false;
    };

    this.canvas.addEventListener('pointerdown', this._onDown, { passive: false });
    this.canvas.addEventListener('pointermove', this._onMove, { passive: false });
    window.addEventListener('pointerup', this._onUp);
    window.addEventListener('pointercancel', this._onUp);
  }

  destroy() {
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.rafId = null;
    this.canvas.removeEventListener('pointerdown', this._onDown);
    this.canvas.removeEventListener('pointermove', this._onMove);
    window.removeEventListener('pointerup', this._onUp);
    window.removeEventListener('pointercancel', this._onUp);
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const size = Math.max(220, Math.round(rect.width || 300));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.size = size;
    this.canvas.width = size * dpr;
    this.canvas.height = size * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this._render(performance.now());
  }

  setChar(char, autoDemo = false) {
    this.char = char;
    this.strokes = STROKE_PATHS[char] || STROKE_PATHS.A;
    this.activeStroke = 0;
    this.strokeCursor = 0;
    this.completed = false;
    this.isDragging = false;
    this.particles = [];
    this.demoActive = autoDemo;
    if (autoDemo) this.demoStart = performance.now();
    this.onProgress(0);
    this.onStrokeChange(0, this.strokes.length);
  }

  setColor(color) {
    this.strokeColor = color;
  }

  clear() {
    this.activeStroke = 0;
    this.strokeCursor = 0;
    this.completed = false;
    this.isDragging = false;
    this.particles = [];
    this.demoActive = false;
    this.onProgress(0);
    this.onStrokeChange(0, this.strokes.length);
  }

  playDemo() {
    if (this.completed) return;
    this.demoActive = true;
    this.demoStart = performance.now();
  }

  _isDotStroke(pts) {
    if (pts.length < 2) return true;
    return this._dist(pts[0], pts[pts.length - 1]) < this.size * 0.04;
  }

  _getPoints(strokeIdx) {
    const raw = this.strokes[strokeIdx];
    if (!raw) return [];
    return raw.map(([nx, ny]) => ({ x: nx * this.size, y: ny * this.size }));
  }

  /**
   * Resample polyline berdasarkan panjang busur agar titik-titik mutiara putih
   * tersusun seragam dan gerakan tombol panah selalu mulus!
   */
  _resample(pts, spacing) {
    if (pts.length < 2) return pts;
    const out = [pts[0]];
    let acc = 0;
    let prev = pts[0];
    for (let i = 1; i < pts.length; i++) {
      let cur = pts[i];
      let d = this._dist(prev, cur);
      while (acc + d >= spacing) {
        const remain = spacing - acc;
        const t = remain / d;
        const nx = prev.x + (cur.x - prev.x) * t;
        const ny = prev.y + (cur.y - prev.y) * t;
        const np = { x: nx, y: ny };
        out.push(np);
        prev = np;
        d = this._dist(prev, cur);
        acc = 0;
      }
      acc += d;
      prev = cur;
    }
    const last = pts[pts.length - 1];
    if (this._dist(out[out.length - 1], last) > 1.5) out.push(last);
    return out;
  }

  _getActivePoints() {
    const raw = this._getPoints(this.activeStroke);
    if (!raw.length || this._isDotStroke(raw)) return raw;
    return this._resample(raw, Math.max(10, this.size * 0.042));
  }

  _getOverallProgress() {
    if (!this.strokes.length) return 0;
    if (this.completed) return 1;
    const pts = this._getActivePoints();
    const partial = pts.length > 1 ? this.strokeCursor / (pts.length - 1) : 0;
    return Math.min(1, (this.activeStroke + partial) / this.strokes.length);
  }

  _finishActiveStroke() {
    this.isDragging = false;
    const pts = this._getActivePoints();
    const endPt = pts[pts.length - 1] || { x: this.size / 2, y: this.size / 2 };
    this._spawnSparkles(endPt.x, endPt.y, 12);

    const finishedIdx = this.activeStroke;
    this.activeStroke += 1;
    this.strokeCursor = 0;

    if (this.activeStroke >= this.strokes.length) {
      this.completed = true;
      this.demoActive = false;
      this.onProgress(1);
      this.onStrokeChange(this.strokes.length, this.strokes.length);
      this._spawnSparkles(this.size / 2, this.size / 2, 24);
      this.onComplete(this.char);
    } else {
      this.onProgress(this._getOverallProgress());
      this.onStrokeChange(this.activeStroke, this.strokes.length);
      this.onStrokeComplete(finishedIdx + 1, this.strokes.length);
    }
  }

  _spawnSparkles(x, y, count = 3) {
    const colors = ['#FFD54F', '#FFFFFF', this._getPair().fill, '#5AC2DC'];
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 0.7 + Math.random() * 2.0;
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.6,
        size: 3.5 + Math.random() * 4.5,
        life: 1,
        color: colors[Math.floor(Math.random() * colors.length)],
      });
    }
  }

  _dist(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  _getPoint(e) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * this.size,
      y: ((e.clientY - rect.top) / rect.height) * this.size,
    };
  }

  _startLoop() {
    const tick = (now) => {
      this.pulsePhase = now * 0.0055;
      if (this.hintPulse > 0) this.hintPulse = Math.max(0, this.hintPulse - 0.035);
      this.particles = this.particles.filter((pt) => {
        pt.x += pt.vx;
        pt.y += pt.vy;
        pt.vy += 0.04;
        pt.life -= 0.038;
        return pt.life > 0;
      });
      this._render(now);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  _tracePolyline(ctx, pts, limit = pts.length - 1) {
    if (!pts.length) return;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    const end = Math.min(limit, pts.length - 1);
    if (end === 0) {
      ctx.lineTo(pts[0].x + 0.2, pts[0].y + 0.2);
    } else {
      for (let i = 1; i <= end; i++) {
        ctx.lineTo(pts[i].x, pts[i].y);
      }
    }
  }

  _getTangentAngle(pts, idx) {
    if (pts.length < 2) return 0;
    const i1 = Math.max(0, Math.min(pts.length - 2, idx));
    const i2 = Math.min(pts.length - 1, i1 + 2);
    return Math.atan2(pts[i2].y - pts[i1].y, pts[i2].x - pts[i1].x);
  }

  /**
   * Tombol bulat biru-tosca mengilap dengan panah putih tebal (persis foto referensi!)
   */
  _drawArrowKnob(ctx, x, y, angle, scale = 1) {
    const r = Math.max(18, Math.round(this.size * 0.072));
    const pulse = !this.isDragging ? 1 + Math.sin(this.pulsePhase) * 0.06 + this.hintPulse * 0.16 : 1.08;

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale * pulse, scale * pulse);

    // Bayangan lembut
    ctx.shadowColor = 'rgba(26, 86, 108, 0.28)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 3;

    // Lingkaran utama biru-tosca mengilap
    const grad = ctx.createRadialGradient(-r * 0.28, -r * 0.28, r * 0.12, 0, 0, r);
    grad.addColorStop(0, '#82E1F4');
    grad.addColorStop(0.6, '#56BDD6');
    grad.addColorStop(1, '#3C9EB8');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowColor = 'transparent';
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.stroke();

    // Kilau putih melengkung di atas
    ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.18, -r * 0.42, r * 0.44, r * 0.22, -0.35, 0, Math.PI * 2);
    ctx.fill();

    // Panah putih tebal yang BERPUTAR mengikuti arah garis!
    ctx.rotate(angle);
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(r * 0.52, 0);          // ujung depan panah
    ctx.lineTo(-r * 0.04, -r * 0.46); // sayap atas
    ctx.lineTo(-r * 0.04, -r * 0.19);
    ctx.lineTo(-r * 0.48, -r * 0.19); // pangkal atas
    ctx.lineTo(-r * 0.48, r * 0.19);  // pangkal bawah
    ctx.lineTo(-r * 0.04, r * 0.19);
    ctx.lineTo(-r * 0.04, r * 0.46);  // sayap bawah
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  _findClearBadgePos(pts, placedPositions, minDist = 36) {
    if (!pts.length) return null;
    for (let i = 0; i < pts.length; i++) {
      if (!placedPositions.some((p) => this._dist(p, pts[i]) < minDist)) {
        return pts[i];
      }
    }
    return pts[Math.floor(pts.length * 0.38)];
  }

  _drawUpcomingBadge(ctx, pt, num) {
    const r = 12;
    ctx.save();
    ctx.translate(pt.x, pt.y);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = this._getPair().beadStroke;
    ctx.stroke();

    ctx.fillStyle = '#3E5566';
    ctx.font = `800 12.5px 'Fredoka', 'Nunito', sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(num), 0, 1);
    ctx.restore();
  }

  _render(now) {
    const ctx = this.ctx;
    const s = this.size;
    ctx.clearRect(0, 0, s, s);

    const { fill, track, beadStroke } = this._getPair();
    const trackWidth = Math.max(30, Math.round(s * 0.125));

    // Garis buku tulis sangat halus di latar
    ctx.save();
    ctx.strokeStyle = '#EFE3D0';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 7]);
    [0.16, 0.5, 0.84].forEach((ry) => {
      ctx.beginPath();
      ctx.moveTo(16, s * ry);
      ctx.lineTo(s - 16, s * ry);
      ctx.stroke();
    });
    ctx.restore();

    // 1. Jalur huruf warna pastel lembut (untuk SEMUA stroke yang belum selesai)
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = track;
    ctx.lineWidth = trackWidth;
    for (let i = 0; i < this.strokes.length; i++) {
      if (i < this.activeStroke || this.completed) continue;
      this._tracePolyline(ctx, this._getPoints(i));
      ctx.stroke();
    }
    ctx.restore();

    // 2. Titik-titik mutiara putih bertepi tipis sepanjang stroke AKTIF yang belum dilewati!
    if (!this.completed && this.activeStroke < this.strokes.length) {
      const pts = this._getActivePoints();
      const beadSpacing = Math.max(12, Math.round(s * 0.048));
      const beadPoints = this._resample(pts, beadSpacing);

      // Hitung titik terjauh yang sudah terlewati supaya bead di belakang tertutup rapi
      const headPt = pts[Math.min(this.strokeCursor, pts.length - 1)];
      let passedDist = 0;
      for (let i = 1; i <= Math.min(this.strokeCursor, pts.length - 1); i++) {
        passedDist += this._dist(pts[i - 1], pts[i]);
      }

      let accDist = 0;
      beadPoints.forEach((bp, idx) => {
        if (idx > 0) accDist += this._dist(beadPoints[idx - 1], bp);
        if (accDist < passedDist - 2) return;
        ctx.save();
        ctx.beginPath();
        ctx.arc(bp.x, bp.y, 3.6, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = beadStroke;
        ctx.stroke();
        ctx.restore();
      });

      // Simpan posisi agar badge berikutnya tidak bertumpuk
      this._lastHeadPt = headPt;
    }

    // 3. Semua stroke yang SUDAH selesai — warna solid tegas penuh!
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = fill;
    ctx.lineWidth = trackWidth;
    for (let i = 0; i < Math.min(this.activeStroke, this.strokes.length); i++) {
      this._tracePolyline(ctx, this._getPoints(i));
      ctx.stroke();
    }
    ctx.restore();

    // 4. Goresan anak pada stroke AKTIF — warna solid tegas di atas jalur pastel!
    if (!this.completed && this.activeStroke < this.strokes.length) {
      const pts = this._getActivePoints();
      if (this.strokeCursor > 0) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = fill;
        ctx.lineWidth = trackWidth;
        this._tracePolyline(ctx, pts, this.strokeCursor);
        ctx.stroke();
        ctx.restore();
      }

      // Posisi tombol panah (atau bergerak otomatis saat tombol Demo ditekan)
      let knobIdx = Math.min(this.strokeCursor, pts.length - 1);
      if (this.demoActive && !this.isDragging && pts.length > 1) {
        const elapsed = (now - this.demoStart) % (this.demoDuration + 350);
        const t = Math.min(1, elapsed / this.demoDuration);
        knobIdx = Math.min(pts.length - 1, Math.floor(t * (pts.length - 1)));
      }
      const knobPt = pts[knobIdx];
      const angle = this._getTangentAngle(pts, knobIdx);

      // Tombol bulat biru-tosca mengilap dengan panah putih (hanya pada garis aktif!)
      if (knobPt) {
        this._drawArrowKnob(ctx, knobPt.x, knobPt.y, angle, 1);
      }
    }

    // 5. Partikel bintang ajaib berkilau
    this.particles.forEach((pt) => {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life);
      ctx.fillStyle = pt.color;
      ctx.translate(pt.x, pt.y);
      ctx.beginPath();
      const r = pt.size;
      ctx.moveTo(0, -r);
      ctx.lineTo(r * 0.35, -r * 0.35);
      ctx.lineTo(r, 0);
      ctx.lineTo(r * 0.35, r * 0.35);
      ctx.lineTo(0, r);
      ctx.lineTo(-r * 0.35, r * 0.35);
      ctx.lineTo(-r, 0);
      ctx.lineTo(-r * 0.35, -r * 0.35);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });
  }
}
