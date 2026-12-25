// The twelve leaves Malthaus has torn out and thrown away: his own hand on ordinary paper, not what the Eye made him write. Their words are in texts.<tongue>.json (LEAVES), their drawings in public/assets/ui/book/leaf_<n>.webp.
// One in a life at most, and about one life in three. They come in the order in which he wrote them, and nothing takes them back. Nobody is told what a part changes: it is there in all the lives that come after.
export const LEAVES = Array.from({ length: 12 }, (_, i) => 'l' + (i + 1)), artOf = (id) => 'leaf_' + id.slice(1);
export const PARTS = ['erudit', 'oeil', 'voile', 'sort'], EACH = 3, partOf = (id) => PARTS[Math.floor((+id.slice(1) - 1) / EACH)];
//   erudit   one sees him, far ahead on the way (SIGNS.ecrivain, src/game/watcher.js)          oeil    nobody has scratched the circle on the wall (fresco of src/world/meets.js)
//   voile    she bends over others before she comes to him (src/game/lady.js)                  sort    he lets himself be stopped (run.js, victory)
export const has = (world, part) => (world?.leaves?.n || 0) >= (PARTS.indexOf(part) + 1) * EACH;
// How often there is one in a life, after how many lives without any it is sure, and between which places of the life it lies.
export const SHARE = 0.34, WAITS = 3, WHERE = [3, 7], LIES = ['solitude', 'silence', 'meute', 'embuscade'];
// The first one nobody has found yet.
export const nextLeaf = (profile) => LEAVES.find((id) => !profile.knows('leaves.' + id)) || null;
