import { graphCubic as topologyCubic, graphTransition as topologyTransition, graphCurveClear as topologyCurveClear } from '@ggary/react'
// Adapted from OREM topology-camera.js. Coordinates are in graph space.
const topologyCornerRadius = 20;
const topologyClearance = 14;

function simplifyTopologyPoints(points) {
  const result = [];
  for (const point of points) {
    const last = result.at(-1);
    if (last && last.x === point.x && last.y === point.y) continue;
    const previous = result.at(-2);
    if (previous && ((previous.x === last.x && last.x === point.x &&
      (last.y - previous.y) * (point.y - last.y) >= 0) ||
      (previous.y === last.y && last.y === point.y &&
      (last.x - previous.x) * (point.x - last.x) >= 0))) result.pop();
    result.push(point);
  }
  return result;
}

function roundedTopologyPath(points, radius = 72) {
  const path = simplifyTopologyPoints(points);
  let result = `M ${path[0].x} ${path[0].y}`;
  for (let i = 1; i < path.length - 1; i++) {
    const [a, b, c] = path.slice(i - 1, i + 2);
    const first = Math.hypot(b.x - a.x, b.y - a.y);
    const second = Math.hypot(c.x - b.x, c.y - b.y);
    const r = Math.min(radius, first / 2, second / 2);
    const incoming = { x: (b.x - a.x) / first, y: (b.y - a.y) / first };
    const outgoing = { x: (c.x - b.x) / second, y: (c.y - b.y) / second };
    const cross = incoming.x * outgoing.y - incoming.y * outgoing.x;
    if (!cross) {
      result += ` L ${b.x} ${b.y}`;
      continue;
    }
    result += ` L ${b.x - incoming.x * r} ${b.y - incoming.y * r}`;
    result += ` C ${b.x-incoming.x*r*.42} ${b.y-incoming.y*r*.42} ${b.x+outgoing.x*r*.42} ${b.y+outgoing.y*r*.42} ${b.x+outgoing.x*r} ${b.y+outgoing.y*r}`;
  }
  const last = path.at(-1);
  return result + ` L ${last.x} ${last.y}`;
}

function smoothTopologyPath(points, obstacles, vertical = false) {
  const [start, ...rest] = points;
  const end = rest.at(-1);
  const project = point => vertical ? { x: point.y, y: point.x } : point;
  const coord = point => {
    const { x, y } = project(point);
    return `${x} ${y}`;
  };
  const cubic = curve => 'C ' + curve.slice(1).map(coord).join(', ');
  const fallback = () => ({ d: roundedTopologyPath(points.map(project)), caption: null });
  const move = 'M ' + coord(start);
  if (points.length === 2) return { d: move + ' L ' + coord(end), caption: null };
  if (start.x >= end.x) return fallback();

  // A normal connection has horizontal tangents at both ports. Its control
  // points use the measured gap and the assigned channel, never a fixed bend.
  if (points.length === 4) {
    const curve = topologyCubic(start, end, points[1].x);
    if (topologyCurveClear(curve, obstacles)) return { d: move + ' ' + cubic(curve), caption: null };
  }

  // A bypass has a horizontal corridor between two transitions. Each bend
  // can extend only to the first card it needs to clear on that side.
  if (points.length === 6 && points[2].y === points[3].y) {
    const y = points[2].y;
    const middle = (start.x + end.x) / 2;
    const crosses = (box, fromY, toY) =>
      box.right > start.x && box.left < end.x &&
      box.bottom > Math.min(fromY, toY) && box.top < Math.max(fromY, toY);
    const left = Math.min(middle, ...obstacles.filter(box => crosses(box, start.y, y) && box.left > start.x)
      .map(box => box.left - topologyClearance));
    const right = Math.max(middle, ...obstacles.filter(box => crosses(box, y, end.y) && box.right < end.x)
      .map(box => box.right + topologyClearance));
    if (left > start.x && right < end.x && left <= right) {
      const a = { x: left, y };
      const b = { x: right, y };
      const clearance = topologyClearance / 2;
      const protectedCards = obstacles.map(box => {
        const endpoint = point => point.x >= box.left - .25 && point.x <= box.right + .25 &&
          point.y >= box.top && point.y <= box.bottom;
        if (endpoint(start) || endpoint(end)) return box;
        return { left: box.left - clearance, right: box.right + clearance,
          top: box.top - clearance, bottom: box.bottom + clearance };
      });
      const clear = curves => curves.every(curve => topologyCurveClear(curve, protectedCards));
      const stretch = (from, to, moveEnd) => {
        let safe = moveEnd ? to.x : from.x;
        let limit = (left + right) / 2;
        let curves = topologyTransition(from, to);
        if (!clear(curves)) return null;
        // Use as much of the available corridor as the actual obstacle
        // geometry permits, keeping a clearance around intermediate cards.
        for (let i = 0; i < 8; i++) {
          const x = (safe + limit) / 2;
          const candidate = moveEnd ? topologyTransition(from, { x, y: to.y })
            : topologyTransition({ x, y: from.y }, to);
          if (clear(candidate)) {
            safe = x;
            curves = candidate;
          } else limit = x;
        }
        return curves;
      };
      const entry = stretch(start, a, true);
      const exit = stretch(b, end, false);
      if (entry && exit) {
        const joinA = entry.at(-1).at(-1);
        const joinB = exit[0][0];
        if (topologySegmentClear(joinA, joinB, protectedCards)) {
          return { d: move + ' ' + entry.map(cubic).join(' ') + ' L ' + coord(joinB) + ' ' + exit.map(cubic).join(' '),
            caption: project({ x: (joinA.x + joinB.x) / 2, y }) };
        }
      }
    }
  }
  return fallback();
}

function topologySegmentClear(a, b, boxes) {
  if (a.x !== b.x && a.y !== b.y) return false;
  return boxes.every(box => a.y === b.y
    ? a.y <= box.top || a.y >= box.bottom || Math.max(a.x, b.x) <= box.left || Math.min(a.x, b.x) >= box.right
    : a.x <= box.left || a.x >= box.right || Math.max(a.y, b.y) <= box.top || Math.min(a.y, b.y) >= box.bottom);
}

function routeTopologyCable(start, end, obstacles, preferredX = (start.x + end.x) / 2, local = false, offset = 0) {
  const lead = local ? 0 : topologyClearance + 12;
  const a = { x: start.x + lead + Math.max(-9,offset), y: start.y };
  const b = { x: end.x - lead - Math.max(-9,-offset), y: end.y };
  const boxes = obstacles.map(box => ({
    left: box.left - topologyClearance, right: box.right + topologyClearance,
    top: box.top - topologyClearance, bottom: box.bottom + topologyClearance,
  }));
  const isClear = points => points.slice(1).every((point, i) => topologySegmentClear(points[i], point, boxes));
  const finish = points => simplifyTopologyPoints([start, ...points, end]);
  // Use one vertical channel in the space between neighbouring cards.
  if (a.x <= b.x) {
    const x = Math.max(a.x, Math.min(b.x, preferredX));
    const points = [a, { x, y: a.y }, { x, y: b.y }, b];
    if (isClear(points)) return finish(points);
  }
  // A bypass follows a free horizontal corridor. Its coordinates come from
  // the measured card edges, including when a card has moved off its column.
  const middle = boxes.filter(box => box.right > Math.min(a.x, b.x) && box.left < Math.max(a.x, b.x));
  const cost = y => Math.abs(a.y - y) + Math.abs(b.y - y);
  const corridors = [...new Set(middle.flatMap(box => [box.top, box.bottom]))].sort((y, z) => cost(y) - cost(z));
  for (const y of corridors) {
    const points = [a, { x: a.x, y }, { x: b.x, y }, b];
    if (isClear(points)) return finish(points);
  }
  // Search a rectilinear visibility grid if a simple channel is blocked.
  // Only card edges and port coordinates need to be considered.
  const xs = [...new Set([a.x, b.x, ...boxes.flatMap(box => [box.left, box.right])])].sort((x, y) => x - y);
  const ys = [...new Set([a.y, b.y, ...boxes.flatMap(box => [box.top, box.bottom])])].sort((x, y) => x - y);
  const startCell = { x: xs.indexOf(a.x), y: ys.indexOf(a.y), cost: 0, direction: '', previous: null };
  const queue = [startCell];
  const visited = new Set();
  let budget = 600;
  while (queue.length && budget-- > 0) {
    queue.sort((left, right) => right.cost - left.cost);
    const cell = queue.pop();
    const key = `${cell.x},${cell.y},${cell.direction}`;
    if (visited.has(key)) continue;
    visited.add(key);
    const point = { x: xs[cell.x], y: ys[cell.y] };
    if (point.x === b.x && point.y === b.y) {
      const points = [];
      for (let step = cell; step; step = step.previous) points.unshift({ x: xs[step.x], y: ys[step.y] });
      return finish(points);
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cell.x + dx;
      const y = cell.y + dy;
      if (x < 0 || y < 0 || x >= xs.length || y >= ys.length) continue;
      const direction = dx ? 'horizontal' : 'vertical';
      if (!topologySegmentClear(point, { x: xs[x], y: ys[y] }, boxes)) continue;
      const distance = Math.abs(point.x - xs[x]) + Math.abs(point.y - ys[y]);
      const turn = cell.direction && cell.direction !== direction ? topologyCornerRadius : 0;
      queue.push({ x, y, direction, cost: cell.cost + distance + turn, previous: cell });
    }
  }
  return null;
}


// Like n8n getEdgeRenderData: XYFlow Bezier for forward links and a
// separate lower corridor for backwards links. Measure actual node bounds.
export function cable(start,end,boxes,lane={}){
  const gap=end.x-start.x
  const spread=(lane.source||0)-(lane.target||0)+(lane.pair||0)
  const shift=Math.min(1,Math.max(0,gap/120))*spread
  const channel=(start.x+end.x)/2+shift
  if(gap>70 && shift && Math.abs(start.y-end.y)<12){
    // Leave the sockets horizontally and share a tangent at the crest.
    const mid={x:(start.x+end.x)/2,y:(start.y+end.y)/2+shift}
    const curves=[topologyCubic(start,mid,(start.x+mid.x)/2),topologyCubic(mid,end,(end.x+mid.x)/2)]
    if(curves.every(c=>topologyCurveClear(c,boxes))){
      return 'M '+start.x+' '+start.y+curves.map(c=>' C '+c.slice(1).map(p=>p.x+' '+p.y).join(' ')).join('')
    }
  }
  if(gap>0 && shift){
    const curve=topologyCubic(start,end,channel)
    if(topologyCurveClear(curve,boxes)){
      return 'M '+start.x+' '+start.y+' C '+channel+' '+start.y+' '+channel+' '+end.y+' '+end.x+' '+end.y
    }
  }
  if(gap>0 && topologyCurveClear(topologyCubic(start,end,channel),boxes)){
    return 'M '+start.x+' '+start.y+' C '+channel+' '+start.y+' '+channel+' '+end.y+' '+end.x+' '+end.y
  }
  // Prefer broad, tangent-continuous sweeps before using a tight obstacle route.
  if(gap>200){
    const mid=boxes.filter(b=>b.left>start.x+1&&b.right<end.x-1&&b.bottom>Math.min(start.y,end.y)-10&&b.top<Math.max(start.y,end.y)+10)
    if(mid.length){
      const ys=[Math.min(...mid.map(b=>b.top))-26-Math.abs(spread),Math.max(...mid.map(b=>b.bottom))+26+Math.abs(spread)]
      ys.sort((a,b)=>Math.abs(a-start.y)+Math.abs(a-end.y)-Math.abs(b-start.y)-Math.abs(b-end.y))
      for(const y of ys){
        for(const portion of [.5,.4,.3]){
          const x1=Math.min(start.x+gap*portion,Math.min(...mid.map(b=>b.left))-4)
          const x2=Math.max(end.x-gap*portion,Math.max(...mid.map(b=>b.right))+4)
          const a={x:x1,y},b={x:x2,y}
          const curves=[topologyCubic(start,a),topologyCubic(a,b),topologyCubic(b,end)]
          if(curves.every(c=>topologyCurveClear(c,boxes)))return 'M '+start.x+' '+start.y+curves.map(c=>' C '+c.slice(1).map(p=>p.x+' '+p.y).join(' ')).join('')
        }
      }
    }
  }
  if(gap<=0){
    const corridor=boxes.filter(b=>b.right>end.x-36&&b.left<start.x+36&&
      b.top<=Math.max(start.y,end.y)+24&&b.bottom>=Math.min(start.y,end.y))
    const y=Math.max(start.y,end.y,...corridor.map(b=>b.bottom))+34+Math.abs(spread)
    const turns=[start,{x:start.x+32,y:start.y},{x:start.x+32,y},
      {x:end.x-32,y},{x:end.x-32,y:end.y},end]
    if(turns.slice(1).every((p,i)=>topologySegmentClear(turns[i],p,boxes)))return roundedTopologyPath(turns)
  }
  const route=routeTopologyCable(start,end,boxes,channel,false,Math.max(-10,Math.min(10,spread)))
  if(route?.length>1)return smoothTopologyPath(route,boxes).d
  const lead=Math.max(16,Math.min(80,Math.abs(gap)*.45))
  return 'M '+start.x+' '+start.y+' C '+(start.x+lead)+' '+start.y+' '+(end.x-lead)+' '+end.y+' '+end.x+' '+end.y
}
