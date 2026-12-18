// World-space bounds are independent of the current pan and zoom.

export const MIN_ZOOM = 0.05;
export const MAX_ZOOM = 3.5;

export function fitView(
  bounds,
  stage,
  maxZoom = 1.15,
) {
  if (
    !bounds || !stage ||
    !Number.isFinite(bounds.left) || !Number.isFinite(bounds.right) ||
    !Number.isFinite(bounds.top) || !Number.isFinite(bounds.bottom) ||
    !Number.isFinite(stage.width) || !Number.isFinite(stage.height)
  ) return null;
  const w = bounds.right - bounds.left;
  const h = bounds.bottom - bounds.top;
  if (stage.width <= 0 || stage.height <= 0 || w <= 0 || h <= 0) return null;
  const padX = Math.min(28, stage.width / 4);
  const padY = Math.min(28, stage.height / 4);
  const availW = Math.max(1, stage.width - 2 * padX);
  const availH = Math.max(1, stage.height - 2 * padY);
  const k = Math.max(MIN_ZOOM, Math.min(maxZoom, availW / w, availH / h));
  return {
    x: stage.width / 2 - (bounds.left + w / 2) * k,
    y: stage.height / 2 - (bounds.top + h / 2) * k,
    k,
  };
}

export function zoomView(view, cx, cy, factor, minZoom) {
  const floorK = Number.isFinite(minZoom) && minZoom > 0 ? minZoom : MIN_ZOOM;
  const baseK = Number.isFinite(view?.k) && view.k > 0 ? view.k : 1;
  const baseX = Number.isFinite(view?.x) ? view.x : 0;
  const baseY = Number.isFinite(view?.y) ? view.y : 0;
  const f = Number.isFinite(factor) && factor > 0 ? factor : 1;
  const k = Math.max(floorK, Math.min(MAX_ZOOM, baseK * f));
  return { x: cx - (cx - baseX) * (k / baseK), y: cy - (cy - baseY) * (k / baseK), k };
}

export function zoomToScale(view, cx, cy, targetScale, minZoom) {
  if (view.k <= 0) return { x: view.x, y: view.y, k: Math.max(minZoom, Math.min(MAX_ZOOM, targetScale)) };
  return zoomView(view, cx, cy, targetScale / view.k, minZoom);
}

export function formatZoomPercent(k) {
  return `${Math.max(1, Math.round(k * 100))}%`;
}

export function cycleIndex(currentIndex, length, delta) {
  if (length <= 0) return -1;
  if (currentIndex < 0 || currentIndex >= length) {
    return delta >= 0 ? 0 : length - 1;
  }
  return (currentIndex + (delta % length) + length) % length;
}

export function activeTarget(
  goals,
  placed,
  selected,
  selectedTask,
) {
  let first = null;
  for (const goal of goals) {
    if (!placed.has(goal.id)) continue;
    const task = goal.subnodes.find((s) => s.state === "active");
    if (!task && goal.state !== "active") continue;
    const target = task ? { goal: goal.id, task: task.id } : { goal: goal.id };
    if (selected === null) return target;
    if (goal.id === selected) {
      if (!selectedTask && goal.state === "active") return { goal: goal.id };
      if (selectedTask && goal.subnodes.some((s) => s.id === selectedTask && s.state === "active")) {
        return { goal: goal.id, task: selectedTask };
      }
      return target;
    }
    first ??= target;
  }
  return first;
}

// O(V + E) iterative three-color DFS cycle detector returning IDs participating in any cycle.
export function detectGraphCycles(nodes) {
  if (!Array.isArray(nodes) || nodes.length === 0) return [];
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const color = new Map(); // 0=unvisited, 1=visiting, 2=done
  const inCycle = new Set();
  for (const start of nodes) {
    if (color.get(start.id) === 2) continue;
    const stack = [{ id: start.id, idx: 0 }];
    const path = [start.id];
    const onPath = new Set([start.id]);
    color.set(start.id, 1);
    while (stack.length > 0) {
      const top = stack[stack.length - 1];
      const deps = byId.get(top.id)?.needs ?? [];
      if (top.idx >= deps.length) {
        color.set(top.id, 2);
        onPath.delete(top.id);
        path.pop();
        stack.pop();
        continue;
      }
      const nextId = deps[top.idx++];
      if (!byId.has(nextId)) continue;
      if (onPath.has(nextId)) {
        for (let k = path.indexOf(nextId); k < path.length; k++) inCycle.add(path[k]);
      } else if (!color.has(nextId)) {
        color.set(nextId, 1);
        onPath.add(nextId);
        path.push(nextId);
        stack.push({ id: nextId, idx: 0 });
      }
    }
  }
  return [...inCycle];
}
