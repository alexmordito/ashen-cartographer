// mapgen.js — builds one floor's branching room map.
// A floor is 6 columns of nodes; each node links forward to 1-2 nodes in
// the next column. Node types: combat, elite, rest, treasure, event.
// Floor 3 ends in a boss column instead of a normal column.

export const NODE_TYPES = ['combat', 'elite', 'rest', 'treasure', 'event'];

const TYPE_WEIGHTS = [
  ['combat', 5], ['event', 2], ['treasure', 1.5], ['rest', 1.5], ['elite', 1],
];

function pickType(rng, prevHadElite) {
  let total = 0;
  for (const [, w] of TYPE_WEIGHTS) total += w;
  let roll = rng() * total;
  for (const [t, w] of TYPE_WEIGHTS) {
    roll -= w;
    if (roll <= 0) {
      // Never place elites in two columns in a row.
      if (t === 'elite' && prevHadElite) return 'combat';
      return t;
    }
  }
  return 'combat';
}

export function generateFloor(floor, rng) {
  const cols = 6;
  const nodes = [];
  let id = 0;
  let prevHadElite = false;
  for (let c = 0; c < cols; c++) {
    // The boss column on floor 3 holds exactly one node: the King.
    const count = (c === cols - 1 && floor === 3) ? 1
      : c === 0 ? 2 : 2 + (rng() < 0.5 ? 1 : 0);
    const colNodes = [];
    let colHasElite = false;
    for (let i = 0; i < count; i++) {
      let type;
      if (c === 0) type = 'combat';
      else if (c === cols - 1 && floor === 3) type = 'boss';
      else if (c === cols - 1) type = 'combat';
      else type = pickType(rng, prevHadElite);
      if (type === 'elite') colHasElite = true;
      const node = {
        id: 'n' + (id++),
        col: c,
        row: i,
        type,
        x: 8 + c * 15.5,
        y: 18 + (count === 1 ? 32 : i * (64 / (count - 1))),
        next: [],
        done: false,
      };
      colNodes.push(node);
      nodes.push(node);
    }
    // Link this column forward to the next column once it exists.
    if (c > 0) {
      const prev = nodes.filter((n) => n.col === c - 1);
      for (const p of prev) {
        const targets = colNodes.slice();
        const first = targets.splice(Math.floor(rng() * targets.length), 1)[0];
        p.next.push(first.id);
        if (targets.length && rng() < 0.45) {
          p.next.push(targets[Math.floor(rng() * targets.length)].id);
        }
      }
      // Every node in this column must be reachable from the previous one.
      for (const n of colNodes) {
        if (!prev.some((p) => p.next.includes(n.id))) {
          prev[Math.floor(rng() * prev.length)].next.push(n.id);
        }
      }
    }
    prevHadElite = colHasElite;
  }
  return { floor, nodes, startId: nodes[0].id };
}

export function nodeById(map, id) {
  return map.nodes.find((n) => n.id === id) || null;
}

// Nodes the player may enter next: from the current node, or the whole
// first column when the run just started.
export function availableNodes(map, currentId) {
  if (!currentId) return map.nodes.filter((n) => n.col === 0);
  const cur = nodeById(map, currentId);
  if (!cur) return [];
  return cur.next.map((id) => nodeById(map, id)).filter(Boolean);
}

export function nodeLabel(type) {
  return {
    combat: 'Battle',
    elite: 'Elite',
    rest: 'Rest Site',
    treasure: 'Treasure',
    event: 'Strange Event',
    boss: 'BOSS',
  }[type] || type;
}
