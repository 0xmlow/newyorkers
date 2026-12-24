/* THE LAMP BUDGET (round 7, 2026-12-23). Every material pays for every live lamp on every pixel: the sculpture garden had 72 and took
   ten times as long to draw as Grand Central. A room may hang as many lamps as it likes; only the ones that matter from where the visitor
   stands are lit. The number lit never changes, because changing it makes three rebuild every shader in the room, so a lamp
   leaves by fading out and hands its place to the next one, which fades in. Lamps that cast shadows are left alone. */
import * as T from 'three';

type Lamp = T.PointLight | T.SpotLight;
type Slot = { l: Lamp; full: number; f: number; next: Lamp | null };

export class LampBudget {
  private pools: { max: number; slots: Slot[]; all: Lamp[]; full: Map<Lamp, number> }[];
  private seen = 0; private think = 0; private age = 0; private p = new T.Vector3(); private fwd = new T.Vector3();
  constructor(private scene: T.Object3D, points: number, spots: number) { this.pools = [points, spots].map((max) => ({ max, slots: [], all: [], full: new Map() })); this.scan(); }
  private scan() {
    this.scene.traverse((o) => {
      const l = o as Lamp, i = (l as T.PointLight).isPointLight ? 0 : (l as T.SpotLight).isSpotLight ? 1 : -1; if (i < 0 || l.castShadow) return;
      const q = this.pools[i]; if (!q.full.has(l) && l.visible) { q.all.push(l); q.full.set(l, l.intensity); }
    });
  }
  private score(l: Lamp, full: number, cam: T.Vector3) {
    l.getWorldPosition(this.p); const d = this.p.distanceTo(cam), reach = l.distance || 40;
    this.p.sub(cam).normalize(); const behind = this.p.dot(this.fwd) < -0.2 && d > reach ? 0.25 : 1;
    return (behind * Math.min(full, 200) * reach) / (30 + d * d);
  }
  tick(camera: T.Camera, dt: number) {
    this.age += dt; this.seen -= dt; this.think -= dt;
    if (this.seen <= 0) { this.seen = this.age < 12 ? 1 : 8; this.scan(); }
    const cam = camera.position; camera.getWorldDirection(this.fwd);
    const decide = this.think <= 0; if (decide) this.think = 0.35;
    for (const q of this.pools) {
      if (q.all.length <= q.max) continue;
      if (decide) {
        const rank = q.all.map((l) => ({ l, s: this.score(l, q.full.get(l)!, cam) * (q.slots.some((x) => x.l === l) ? 1.3 : 1) })).sort((a, b) => b.s - a.s).slice(0, q.max).map((x) => x.l);
        if (!q.slots.length) { q.slots = rank.map((l) => ({ l, full: q.full.get(l)!, f: 1, next: null })); }
        const want = new Set(rank), held = new Set(q.slots.map((x) => x.next ?? x.l)), queue = rank.filter((l) => !held.has(l));
        for (const x of q.slots) if (!want.has(x.next ?? x.l)) x.next = queue.shift() ?? x.next;
        const lit = new Set(q.slots.map((x) => x.l)); for (const l of q.all) l.visible = lit.has(l);
      }
      for (const x of q.slots) {
        if (x.next === x.l) x.next = null;
        if (x.next) {
          if (x.f === 1) x.full = x.l.intensity;   // what the clock set, not what it was at the door
          x.f = Math.max(0, x.f - dt * 3); x.l.intensity = x.full * x.f;
          if (x.f === 0) { x.l.visible = false; x.l.intensity = x.full; x.l = x.next; x.full = x.l.intensity; x.next = null; x.l.visible = true; x.l.intensity = 0; }
        } else if (x.f < 1) { x.f = Math.min(1, x.f + dt * 3); x.l.intensity = x.full * x.f; }
      }
    }
  }
}
