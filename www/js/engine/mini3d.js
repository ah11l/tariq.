// محرك Mini3D مع انحناء العالم ثلاثي الأبعاد (World Curvature) لأفق طويل وانسيابي
export class Mini3D {
  constructor() {
    this.camX = 0;
    this.camY = 2.15;
    this.camZ = -2.95;
    this.pitch = 0.22;
    this.fov = 520;
    this.cx = 200;
    this.cy = 320;
    this.curveX = 0.0045; // انحناء جانبي لطيف للطريق في الأفق
    this.curveY = -0.0042; // انحناء عمودي ناعم يخلق إحساس الأفق اللانهائي
    this.drawQueue = [];
  }

  setViewport(w, h) {
    this.cx = w / 2;
    this.cy = h * 0.36;
    this.fov = Math.min(w, h) * 1.15;
  }

  project(wx, wy, wz) {
    const dxRaw = wx - this.camX;
    const dzRaw = wz - this.camZ;
    const dist = Math.max(0, wz - 1.2);
    // انحناء العالم ثلاثي الأبعاد نحو الأفق مثل ألعاب الجري الاحترافية
    const curvedX = dxRaw + this.curveX * dist * dist;
    const curvedY = (wy - this.camY) + this.curveY * dist * dist;

    const cp = Math.cos(this.pitch);
    const sp = Math.sin(this.pitch);
    const ry = curvedY * cp + dzRaw * sp;
    const rz = -curvedY * sp + dzRaw * cp;

    if (rz <= 0.25) return null;
    const s = this.fov / rz;
    return {
      x: this.cx + curvedX * s,
      y: this.cy - ry * s,
      s,
      z: rz
    };
  }

  beginFrame() {
    this.drawQueue.length = 0;
  }

  pushQuad(pts, baseColor, shade = 1.0, strokeColor = null) {
    const proj = [];
    let zSum = 0;
    for (const p of pts) {
      const pr = this.project(p[0], p[1], p[2]);
      if (!pr) return;
      proj.push(pr);
      zSum += pr.z;
    }
    const zAvg = zSum / proj.length;
    this.drawQueue.push({
      z: zAvg,
      draw: (ctx) => {
        ctx.fillStyle = shadeColor(baseColor, shade);
        ctx.beginPath();
        ctx.moveTo(proj[0].x, proj[0].y);
        for (let i = 1; i < proj.length; i++) ctx.lineTo(proj[i].x, proj[i].y);
        ctx.closePath();
        ctx.fill();
        if (strokeColor) {
          ctx.strokeStyle = strokeColor;
          ctx.lineWidth = Math.max(0.8, 1.2 * proj[0].s * 0.015);
          ctx.stroke();
        }
      }
    });
  }

  pushBox(x, y, z, w, h, d, color, stroke = null) {
    const hw = w / 2, hd = d / 2;
    if (this.camY > y + h) {
      this.pushQuad([
        [x - hw, y + h, z - hd],
        [x + hw, y + h, z - hd],
        [x + hw, y + h, z + hd],
        [x - hw, y + h, z + hd]
      ], color, 1.12, stroke);
    }
    this.pushQuad([
      [x - hw, y, z - hd],
      [x + hw, y, z - hd],
      [x + hw, y + h, z - hd],
      [x - hw, y + h, z - hd]
    ], color, 0.96, stroke);

    if (this.camX < x - hw) {
      this.pushQuad([
        [x - hw, y, z + hd],
        [x - hw, y, z - hd],
        [x - hw, y + h, z - hd],
        [x - hw, y + h, z + hd]
      ], color, 0.80, stroke);
    } else if (this.camX > x + hw) {
      this.pushQuad([
        [x + hw, y, z - hd],
        [x + hw, y, z + hd],
        [x + hw, y + h, z + hd],
        [x + hw, y + h, z - hd]
      ], color, 0.80, stroke);
    }
  }

  pushCustom(zDepth, drawFn) {
    this.drawQueue.push({ z: zDepth, draw: drawFn });
  }

  flush(ctx) {
    this.drawQueue.sort((a, b) => b.z - a.z);
    for (const item of this.drawQueue) {
      item.draw(ctx);
    }
  }
}

export function shadeColor(hex, factor) {
  if (!hex.startsWith('#') || (hex.length !== 7 && hex.length !== 4)) return hex;
  const full = hex.length === 4
    ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}`
    : hex;
  const r = Math.min(255, Math.max(0, Math.round(parseInt(full.slice(1, 3), 16) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(parseInt(full.slice(3, 5), 16) * factor)));
  const b = Math.min(255, Math.max(0, Math.round(parseInt(full.slice(5, 7), 16) * factor)));
  return `rgb(${r},${g},${b})`;
}
