import { clamp } from './math.js';

class MinHeap {
  constructor() { this.items = []; }
  push(node, priority) {
    const item = { node, priority };
    this.items.push(item);
    let index = this.items.length - 1;
    while (index > 0) {
      const parent = (index - 1) >> 1;
      if (this.items[parent].priority <= priority) break;
      this.items[index] = this.items[parent];
      index = parent;
    }
    this.items[index] = item;
  }
  pop() {
    if (!this.items.length) return null;
    const root = this.items[0];
    const last = this.items.pop();
    if (this.items.length && last) {
      let index = 0;
      while (true) {
        const left = index * 2 + 1;
        const right = left + 1;
        if (left >= this.items.length) break;
        let child = left;
        if (right < this.items.length && this.items[right].priority < this.items[left].priority) child = right;
        if (this.items[child].priority >= last.priority) break;
        this.items[index] = this.items[child];
        index = child;
      }
      this.items[index] = last;
    }
    return root;
  }
  get length() { return this.items.length; }
}

export class GridNavigation {
  constructor(bytes, meta) {
    this.bytes = bytes;
    [this.x0, this.y0, this.step, this.nx, this.ny] = meta;
    this.layers = 2;
    this.size = this.nx * this.ny;
    this.obstacles = [];
  }

  addObstacle(obstacle) { this.obstacles.push(obstacle); }

  blockedByObstacle(x, y, layer) {
    if (layer !== 0) return false;
    for (const obstacle of this.obstacles) {
      if (obstacle.type === 'rect') {
        if (Math.abs(x - obstacle.x) <= obstacle.hx && Math.abs(y - obstacle.y) <= obstacle.hy) return true;
      } else if (obstacle.type === 'circle') {
        if ((x - obstacle.x) ** 2 + (y - obstacle.y) ** 2 <= obstacle.r ** 2) return true;
      }
    }
    return false;
  }

  index(layer, i, j) { return layer * this.size + j * this.nx + i; }
  decode(node) {
    const layer = Math.floor(node / this.size);
    const rem = node - layer * this.size;
    return [layer, rem % this.nx, Math.floor(rem / this.nx)];
  }
  inside(i, j) { return i >= 0 && j >= 0 && i < this.nx && j < this.ny; }
  walkable(layer, i, j) {
    if (!this.inside(i, j) || this.bytes[this.index(layer, i, j)] !== 1) return false;
    return !this.blockedByObstacle(this.x0 + i * this.step, this.y0 + j * this.step, layer);
  }
  cellToWorld(layer, i, j) {
    return [this.x0 + i * this.step, this.y0 + j * this.step, this.height(layer, i, j)];
  }
  worldToCell(x, y) {
    return [clamp(Math.round((x - this.x0) / this.step), 0, this.nx - 1), clamp(Math.round((y - this.y0) / this.step), 0, this.ny - 1)];
  }
  height(layer, i, j) {
    if (layer === 0) return 0;
    const y = this.y0 + j * this.step;
    if (y >= 3.34) return 2.72;
    return clamp((y + 0.80) / 0.276 * 0.17, 0, 2.72);
  }
  heightAt(x, y, layer) {
    const [i, j] = this.worldToCell(x, y);
    return this.height(layer, i, j);
  }
  walkableAt(x, y, layer) {
    const [i, j] = this.worldToCell(x, y);
    return this.walkable(layer, i, j);
  }

  nearestWalkable(x, y, layer, maxRadius = 36) {
    const [ci, cj] = this.worldToCell(x, y);
    if (this.walkable(layer, ci, cj)) return [layer, ci, cj];
    for (let radius = 1; radius <= maxRadius; radius++) {
      let best = null;
      let bestDistance = Infinity;
      for (let dj = -radius; dj <= radius; dj++) {
        for (let di = -radius; di <= radius; di++) {
          if (Math.abs(di) !== radius && Math.abs(dj) !== radius) continue;
          const i = ci + di;
          const j = cj + dj;
          if (!this.walkable(layer, i, j)) continue;
          const wx = this.x0 + i * this.step;
          const wy = this.y0 + j * this.step;
          const distance = (wx - x) ** 2 + (wy - y) ** 2;
          if (distance < bestDistance) {
            bestDistance = distance;
            best = [layer, i, j];
          }
        }
      }
      if (best) return best;
    }
    return null;
  }

  lineClear(a, b) {
    const [layerA, ia, ja] = a;
    const [layerB, ib, jb] = b;
    if (layerA !== layerB) return false;
    const ax = this.x0 + ia * this.step;
    const ay = this.y0 + ja * this.step;
    const bx = this.x0 + ib * this.step;
    const by = this.y0 + jb * this.step;
    const distance = Math.hypot(bx - ax, by - ay);
    const steps = Math.max(1, Math.ceil(distance / (this.step * 0.42)));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      if (!this.walkableAt(ax + (bx - ax) * t, ay + (by - ay) * t, layerA)) return false;
    }
    return true;
  }

  simplify(path) {
    if (path.length < 3) return path;
    const result = [path[0]];
    let anchor = 0;
    while (anchor < path.length - 1) {
      let farthest = anchor + 1;
      for (let test = anchor + 2; test < path.length; test++) {
        if (!this.lineClear(path[anchor], path[test])) break;
        farthest = test;
      }
      result.push(path[farthest]);
      anchor = farthest;
    }
    return result;
  }

  findPath(startX, startY, startLayer, goalX, goalY, goalLayer) {
    const start = this.nearestWalkable(startX, startY, startLayer);
    const goal = this.nearestWalkable(goalX, goalY, goalLayer);
    if (!start || !goal) return [];
    const startNode = this.index(...start);
    const goalNode = this.index(...goal);
    if (startNode === goalNode) return [[...this.cellToWorld(...goal), goal[0]]];

    const open = new MinHeap();
    const came = new Int32Array(this.layers * this.size).fill(-1);
    const gScore = new Float32Array(this.layers * this.size).fill(Infinity);
    const closed = new Uint8Array(this.layers * this.size);
    gScore[startNode] = 0;
    open.push(startNode, 0);

    const goalWorld = this.cellToWorld(...goal);
    const heuristic = (node) => {
      const [layer, i, j] = this.decode(node);
      const world = this.cellToWorld(layer, i, j);
      return Math.hypot(world[0] - goalWorld[0], world[1] - goalWorld[1], world[2] - goalWorld[2]);
    };

    let found = false;
    while (open.length) {
      const current = open.pop().node;
      if (closed[current]) continue;
      if (current === goalNode) { found = true; break; }
      closed[current] = 1;
      const [layer, i, j] = this.decode(current);
      const neighbors = [];
      for (let dj = -1; dj <= 1; dj++) {
        for (let di = -1; di <= 1; di++) {
          if (di === 0 && dj === 0) continue;
          const ni = i + di;
          const nj = j + dj;
          if (!this.walkable(layer, ni, nj)) continue;
          if (di !== 0 && dj !== 0 && (!this.walkable(layer, i + di, j) || !this.walkable(layer, i, j + dj))) continue;
          neighbors.push([this.index(layer, ni, nj), di !== 0 && dj !== 0 ? Math.SQRT2 : 1]);
        }
      }
      const otherLayer = 1 - layer;
      for (let dj = -1; dj <= 1; dj++) {
        for (let di = -1; di <= 1; di++) {
          if (di === 0 && dj === 0) continue;
          const ni = i + di;
          const nj = j + dj;
          if (!this.walkable(otherLayer, ni, nj)) continue;
          const dz = Math.abs(this.height(layer, i, j) - this.height(otherLayer, ni, nj));
          if (dz >= 0.24) continue;
          const crossCost = di !== 0 && dj !== 0 ? Math.SQRT2 : 1;
          neighbors.push([this.index(otherLayer, ni, nj), crossCost + 0.28]);
        }
      }
      for (const [next, stepCost] of neighbors) {
        if (closed[next]) continue;
        const tentative = gScore[current] + stepCost * this.step;
        if (tentative >= gScore[next]) continue;
        came[next] = current;
        gScore[next] = tentative;
        open.push(next, tentative + heuristic(next));
      }
    }
    if (!found) return [];
    const nodes = [];
    let cursor = goalNode;
    while (cursor !== -1) {
      nodes.push(cursor);
      if (cursor === startNode) break;
      cursor = came[cursor];
    }
    nodes.reverse();
    const cells = nodes.map((node) => this.decode(node));
    return this.simplify(cells).map((cell) => [...this.cellToWorld(...cell), cell[0]]);
  }

  hasClearance(x, y, layer, radius = 0.08) {
    for (let i = 0; i < 8; i++) {
      const angle = i / 8 * Math.PI * 2;
      if (!this.walkableAt(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius, layer)) return false;
    }
    return this.walkableAt(x, y, layer);
  }

  canMoveTo(x, y, layer) {
    if (this.walkableAt(x, y, layer)) return { layer, z: this.heightAt(x, y, layer) };
    const other = 1 - layer;
    if (this.walkableAt(x, y, other)) {
      const dz = Math.abs(this.heightAt(x, y, layer) - this.heightAt(x, y, other));
      if (dz < 0.24) return { layer: other, z: this.heightAt(x, y, other) };
    }
    return null;
  }
}
