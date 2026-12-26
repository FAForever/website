// The strategic zoom on the home page. Scrolling shrinks the battlefield to the
// small part of the map that it shows, and reveals the war around it.

const section = document.querySelector('[data-zoom]')
const stage = section.querySelector('.zoom-stage')
const canvas = section.querySelector('canvas')
const text = section.querySelector('.zoom-near')
const context = canvas.getContext('2d')
const stillPreferred = matchMedia('(prefers-reduced-motion: reduce)')

const SEA = 0.46

// --- Terrain ---------------------------------------------------------------

/** Repeatable random numbers, so that everyone sees the same map. */
const random = (() => {
    let state = 20110318
    return () => {
        state = (state * 1664525 + 1013904223) >>> 0
        return state / 2 ** 32
    }
})()
const GRID = 64
const lattice = Float32Array.from({ length: GRID * GRID }, random)
const smooth = (t) => t * t * (3 - 2 * t)

function noise(x, y) {
    const x0 = Math.floor(x)
    const y0 = Math.floor(y)
    const at = (i, j) => lattice[(j & 63) * GRID + (i & 63)]
    const u = smooth(x - x0)
    const v = smooth(y - y0)
    const top = at(x0, y0) * (1 - u) + at(x0 + 1, y0) * u
    const bottom = at(x0, y0 + 1) * (1 - u) + at(x0 + 1, y0 + 1) * u
    return top * (1 - v) + bottom * v
}

/** Height between 0 and 1 at a position given in map units. */
function height(x, y) {
    let sum = 0
    let amplitude = 0.54
    let frequency = 1
    for (let octave = 0; octave < 5; octave++) {
        sum += noise(x * frequency + octave * 17, y * frequency) * amplitude
        amplitude *= 0.46
        frequency *= 2.05
    }
    return sum
}

const SCALE = 4.2 // map units along the shorter side
let size = { width: 0, height: 0, unit: 1 }
const heightAt = (px, py) => height(px / size.unit + 3, py / size.unit + 9)

function drawTerrain() {
    const step = 2
    const columns = Math.ceil(size.width / step)
    const rows = Math.ceil(size.height / step)
    const image = new ImageData(columns, rows)
    const heights = new Float32Array((columns + 1) * (rows + 1))
    for (let y = 0; y <= rows; y++)
        for (let x = 0; x <= columns; x++)
            heights[y * (columns + 1) + x] = heightAt(x * step, y * step)

    for (let y = 0; y < rows; y++)
        for (let x = 0; x < columns; x++) {
            const i = y * (columns + 1) + x
            const h = heights[i]
            const slope =
                (h - heights[i + 1] + h - heights[i + columns + 1]) * 9
            const line =
                Math.floor(h * 26) !== Math.floor(heights[i + 1] * 26) ||
                Math.floor(h * 26) !== Math.floor(heights[i + columns + 1] * 26)
            let shade
            if (h < SEA) {
                const depth = Math.min(1, (SEA - h) * 5)
                shade = 30 - depth * 16
                if (line) shade += 7
            } else {
                const rise = Math.min(1, (h - SEA) * 3.4)
                const light = 1 + Math.max(-0.45, Math.min(0.6, slope))
                shade = (62 + rise * 44) * light
                if (line) shade *= 0.82
            }
            const o = (y * columns + x) * 4
            image.data.set([shade, shade, shade, 255], o)
        }

    const layer = document.createElement('canvas')
    layer.width = columns
    layer.height = rows
    layer.getContext('2d').putImageData(image, 0, 0)
    return layer
}

// --- Units -----------------------------------------------------------------

// The game's own strategic icons, 20 pixels apart. The first row is the white
// army, the second one the orange army. The views use the first six.
// As in the game's shader (StrategicIconPS in effects/primbatcher.fx), every
// medium grey of the original is the plain colour of the army.
const ICON_SIZE = 20
const ICONS = [
    'land1_directfire',
    'commander_generic',
    'fighter3_antiair',
    'ship2_directfire',
    'structure2_shield',
    'experimental_generic',
    'land1_artillery',
    'land1_antiair',
    'land1_intel',
    'land1_engineer',
    'bot1_directfire',
    'land2_directfire',
    'land2_missile',
    'land2_antiair',
    'land2_shield',
    'bot3_directfire',
    'land3_artillery',
    'land3_antiair',
    'ship1_intel',
    'ship2_antiair',
    'ship3_directfire',
    'sub1_antinavy',
    'fighter1_antiair',
    'bomber1_directfire',
    'gunship2_directfire',
    'bomber3_directfire',
    'factory1_land',
    'factory1_air',
    'factoryhq2_land',
    'factoryhq3_land',
    'factoryhq2_air',
    'structure1_mass',
    'structure2_mass',
    'structure3_mass',
    'structure1_energy',
    'structure2_energy',
    'structure3_energy',
    'structure1_directfire',
    'structure2_directfire',
    'structure1_antiair',
    'structure3_antiair',
    'structure1_intel',
    'structure2_intel',
    'structure2_missile',
    'structure2_artillery',
]
const icons = new Image()
icons.src = canvas.dataset.icons

function drawUnit({ icon, side, x, y }, ratio) {
    // Whole pixels, as in the game: anything else would blur the symbols.
    const scale = Math.max(1, Math.round(ratio * 1.1))
    const edge = ICON_SIZE * scale
    context.drawImage(
        icons,
        ICONS.indexOf(icon) * ICON_SIZE,
        side * ICON_SIZE,
        ICON_SIZE,
        ICON_SIZE,
        Math.round(x * ratio - edge / 2),
        Math.round(y * ratio - edge / 2),
        edge,
        edge
    )
}

// --- Battle ----------------------------------------------------------------
//
// A small simulation instead of a fixed animation. Factories build groups that
// find their way over land or water, fight what they meet, and fall back when
// they are beaten. Aircraft patrol their bases and fly attacks.

const CELL = 12 // pixels between two points of the grid used to find ways
const STEP = 1 / 30 // seconds

// Speeds in pixels per second. Damage and health grow with the tech level.
const STATS = {
    land: { speed: 10, range: 46, health: 10, damage: 2, reload: 1.2 },
    bot: { speed: 13, range: 38, health: 8, damage: 1.8, reload: 0.9 },
    ship: { speed: 8, range: 84, health: 26, damage: 4, reload: 1.9 },
    air: { speed: 48, range: 34, health: 7, damage: 2.4, reload: 0.7 },
    experimental: {
        speed: 6,
        range: 72,
        health: 130,
        damage: 11,
        reload: 1.5,
    },
    structure: { range: 64, health: 45, damage: 4, reload: 1.6 },
    factory: { range: 0, health: 90, damage: 0, reload: 9 },
}

// What groups consist of, as in the game's blueprints. Common units come twice.
const ARMIES = {
    1: [
        'land1_directfire',
        'land1_directfire',
        'land1_directfire',
        'bot1_directfire',
        'land1_artillery',
        'land1_antiair',
        'land1_intel',
    ],
    2: [
        'land2_directfire',
        'land2_directfire',
        'land2_missile',
        'land2_antiair',
        'land2_shield',
    ],
    3: [
        'bot3_directfire',
        'bot3_directfire',
        'land3_artillery',
        'land3_antiair',
    ],
}
const FLEETS = {
    1: ['ship1_intel', 'ship1_intel', 'sub1_antinavy'],
    2: ['ship2_directfire', 'ship2_antiair', 'ship1_intel'],
    3: ['ship3_directfire', 'ship2_directfire', 'ship2_antiair'],
}
const AIRCRAFT = [
    ['fighter1_antiair', 1],
    ['bomber1_directfire', 1],
    ['gunship2_directfire', 2],
    ['fighter3_antiair', 3],
    ['bomber3_directfire', 3],
]
const FACTORIES = [
    'factory1_land',
    'factory1_air',
    'factoryhq2_land',
    'factoryhq2_air',
    'factoryhq3_land',
]
const BUILDINGS = [
    'structure1_mass',
    'structure2_mass',
    'structure3_mass',
    'structure1_energy',
    'structure1_energy',
    'structure2_energy',
    'structure3_energy',
    'structure1_directfire',
    'structure2_directfire',
    'structure1_antiair',
    'structure3_antiair',
    'structure1_intel',
    'structure2_intel',
    'structure2_shield',
    'structure2_artillery',
    'structure2_missile',
]
const ARMED = /directfire|antiair|artillery|missile/

const pick = (list) => list[Math.floor(random() * list.length)]
const between = (from, to) => from + random() * (to - from)
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)

let grid
let bases = []
let structures = []
let groups = []
let squadrons = []
let commanders = []
let clock = 0

/** Where land units and ships can go. */
function createGrid() {
    const columns = Math.ceil(size.width / CELL)
    const rows = Math.ceil(size.height / CELL)
    const land = Uint8Array.from({ length: columns * rows }, (_, i) =>
        heightAt(
            ((i % columns) + 0.5) * CELL,
            (Math.floor(i / columns) + 0.5) * CELL
        ) > SEA
            ? 1
            : 0
    )
    return { columns, rows, land }
}
const cellAt = (x, y) => {
    const column = Math.min(grid.columns - 1, Math.max(0, Math.floor(x / CELL)))
    const row = Math.min(grid.rows - 1, Math.max(0, Math.floor(y / CELL)))
    return row * grid.columns + column
}
const isLand = (x, y) => grid.land[cellAt(x, y)] === 1

/** The way to a place from everywhere, as the remaining distance per cell. */
function routesTo({ x, y }, land) {
    const { columns, rows } = grid
    const remaining = new Float32Array(columns * rows).fill(Infinity)
    const queue = [cellAt(x, y)]
    remaining[queue[0]] = 0
    for (let next = 0; next < queue.length; next++) {
        const cell = queue[next]
        const column = cell % columns
        const row = Math.floor(cell / columns)
        for (let dy = -1; dy <= 1; dy++)
            for (let dx = -1; dx <= 1; dx++) {
                const c = column + dx
                const r = row + dy
                if (c < 0 || r < 0 || c >= columns || r >= rows) continue
                const other = r * columns + c
                const length = remaining[cell] + Math.hypot(dx, dy)
                if (grid.land[other] !== land) continue
                // Do not cut corners.
                if (grid.land[row * columns + c] !== land) continue
                if (grid.land[r * columns + column] !== land) continue
                if (length + 0.01 >= remaining[other]) continue
                remaining[other] = length
                queue.push(other)
            }
    }
    return remaining
}

/** The direction to take from a point: to the best of the cells around it. */
function directionTo(routes, x, y) {
    const { columns, rows } = grid
    const column = Math.floor(x / CELL)
    const row = Math.floor(y / CELL)
    let best = Infinity
    let target
    for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
            const c = column + dx
            const r = row + dy
            if (c < 0 || r < 0 || c >= columns || r >= rows) continue
            const length = routes[r * columns + c]
            const blocked =
                routes[row * columns + c] === Infinity ||
                routes[r * columns + column] === Infinity
            if (dx && dy && blocked) continue
            if (length < best) {
                best = length
                target = [(c + 0.5) * CELL - x, (r + 0.5) * CELL - y]
            }
        }
    if (!target || best === Infinity) return undefined
    const length = Math.hypot(...target) || 1
    return { x: target[0] / length, y: target[1] / length, remaining: best }
}

function nearestCell(place, land) {
    let best = Infinity
    let found
    for (let i = 0; i < grid.land.length; i++) {
        if (grid.land[i] !== land) continue
        const x = ((i % grid.columns) + 0.5) * CELL
        const y = (Math.floor(i / grid.columns) + 0.5) * CELL
        // Stay clear of the header and the edges.
        if (x < 24 || y < 60 || x > size.width - 24 || y > size.height - 24)
            continue
        const away = distance(place, { x, y })
        if (away < best) {
            best = away
            found = { x, y }
        }
    }
    return found ?? place
}

function createUnit(kind, icon, side, tech, x, y) {
    const power = 0.6 + tech * 0.4
    const stats = STATS[kind]
    return {
        kind,
        icon,
        side,
        x,
        y,
        vx: 0,
        vy: 0,
        health: stats.health * power,
        full: stats.health * power,
        damage: stats.damage * power,
        reload: random() * stats.reload,
        detour: 0,
    }
}

function deploy() {
    grid = createGrid()
    bases = []
    structures = []
    groups = []
    squadrons = []
    commanders = []
    const wide = size.width > size.height
    // Bases stand on opposite sides; on a tall screen, at top and bottom.
    const corners = wide
        ? [
              [
                  [0.45, 0.14],
                  [0.42, 0.6],
                  [0.52, 0.9],
              ],
              [
                  [0.93, 0.12],
                  [0.95, 0.5],
                  [0.88, 0.9],
              ],
          ]
        : [
              [
                  [0.16, 0.1],
                  [0.84, 0.08],
              ],
              [
                  [0.14, 0.42],
                  [0.86, 0.4],
              ],
          ]
    corners.forEach((places, side) => {
        for (const [px, py] of places) {
            const wanted = { x: px * size.width, y: py * size.height }
            const place = nearestCell(wanted, 1)
            const harbour = nearestCell(wanted, 0)
            bases.push({
                ...place,
                side,
                harbour,
                byLand: routesTo(place, 1),
                bySea: routesTo(harbour, 0),
                production: between(0, 5),
            })
        }
    })
    for (const base of bases) {
        const kinds = ['factory', 'factory', ...Array(12).fill('structure')]
        for (const kind of kinds)
            for (let attempt = 0; attempt < 16; attempt++) {
                // Players build in rows.
                const angle = random() * 7
                const away = between(18, 80)
                const x =
                    base.x + Math.round((Math.cos(angle) * away) / 19) * 19
                const y =
                    base.y + Math.round((Math.sin(angle) * away) / 21) * 21
                const spot = { x, y }
                if (x < 14 || y < 50 || x > size.width - 14) continue
                if (y > size.height - 18 || !isLand(x, y)) continue
                if (structures.some((other) => distance(other, spot) < 18))
                    continue
                const icon = pick(kind === 'factory' ? FACTORIES : BUILDINGS)
                const tech = Number(icon.match(/\d/)[0])
                structures.push(createUnit(kind, icon, base.side, tech, x, y))
                break
            }
        squadrons.push(createSquadron(base))
    }
    structures.sort((a, b) => a.y - b.y)
    for (const side of [0, 1]) {
        const base = bases.find((other) => other.side === side)
        const { x, y } = base
        const unit = createUnit('bot', 'commander_generic', side, 1, x, y)
        commanders.push({ unit, base, goal: base, wait: 0 })
    }
    // Start in the middle of the war.
    for (let time = 0; time < 75; time += STEP * 4) simulate(STEP * 4)
}

// Groups on land and water

const FORMATION = 18 // pixels between two units

function createGroup(base) {
    const enemies = bases.filter((other) => other.side !== base.side)
    const home = cellAt(base.x, base.y)
    const harbour = cellAt(base.harbour.x, base.harbour.y)
    const byLand = enemies.filter((enemy) => enemy.byLand[home] < Infinity)
    const bySea = enemies.filter((enemy) => enemy.bySea[harbour] < Infinity)
    const naval = bySea.length > 0 && (!byLand.length || random() < 0.3)
    const target = pick(naval ? bySea : byLand)
    if (!target) return undefined

    const start = naval ? base.harbour : base
    const tech = pick([1, 1, 2, 2, 3])
    const types = (naval ? FLEETS : ARMIES)[tech]
    const count = Math.floor(naval ? between(2, 6) : between(5, 11))
    const units = Array.from({ length: count }, () => pick(types)).sort()
    const experimental = !naval && random() < 0.12
    if (experimental) units.unshift('experimental_generic')
    const kindOf = (icon) =>
        naval
            ? 'ship'
            : icon.startsWith('experimental')
              ? 'experimental'
              : icon.startsWith('bot')
                ? 'bot'
                : 'land'
    return {
        side: base.side,
        naval,
        base,
        target,
        x: start.x,
        y: start.y,
        heading: { x: 0, y: 0 },
        retreating: false,
        fighting: false,
        strength: units.length,
        units: units.map((icon) =>
            createUnit(
                kindOf(icon),
                icon,
                base.side,
                tech,
                start.x + between(-5, 5),
                start.y + between(-5, 5)
            )
        ),
    }
}

const groundUnits = (side) =>
    groups.flatMap((group) => (group.side === side ? group.units : []))

function nearest(unit, candidates, range) {
    let found
    let best = range
    for (const other of candidates) {
        const away = distance(unit, other)
        if (away < best) {
            best = away
            found = other
        }
    }
    return found
}

function fire(unit, target, seconds) {
    unit.reload -= seconds
    if (unit.reload > 0) return
    unit.reload = STATS[unit.kind].reload * between(0.8, 1.3)
    target.health -= unit.damage
    if (target.health <= 0) target.rebuild = between(18, 35)
}

/** Speeds up, slows down and turns gradually, as something with weight does. */
function drive(unit, toX, toY, speed, seconds, agility = 1.6) {
    const dx = toX - unit.x
    const dy = toY - unit.y
    const away = Math.hypot(dx, dy)
    const wanted = away < 2 ? 0 : Math.min(speed, away * 0.8)
    const blend = Math.min(1, agility * seconds)
    unit.vx += ((dx / (away || 1)) * wanted - unit.vx) * blend
    unit.vy += ((dy / (away || 1)) * wanted - unit.vy) * blend
}

function moveGroup(group, enemies, seconds) {
    const contact = nearest(group, enemies, group.naval ? 108 : 76)
    const health = group.units.reduce((sum, u) => sum + u.health / u.full, 0)
    if (health < group.strength * 0.34) group.retreating = true

    const goal = group.retreating ? group.base : group.target
    const routes = group.naval ? goal.bySea : goal.byLand
    const way = directionTo(routes, group.x, group.y)
    const slowest = Math.min(...group.units.map((u) => STATS[u.kind].speed))
    // Nobody marches on while half of the group is still behind.
    const spread =
        group.units.reduce((sum, u) => sum + distance(u, group), 0) /
        group.units.length
    let speed = slowest * (group.retreating ? 1.15 : 0.92)
    if (spread > 50) speed *= 0.35
    if (group.fighting && !group.retreating) speed *= 0.2
    if (way) {
        const turn = Math.min(1, 1.3 * seconds)
        group.heading.x += (way.x - group.heading.x) * turn
        group.heading.y += (way.y - group.heading.y) * turn
        group.x += way.x * speed * seconds
        group.y += way.y * speed * seconds
    }
    // Back home, the rest of a beaten group is repaired in the base.
    if (group.retreating && (!way || way.remaining < 3)) group.units = []

    const length = Math.hypot(group.heading.x, group.heading.y) || 1
    const ux = group.heading.x / length
    const uy = group.heading.y / length
    const columns = group.naval ? 2 : 4
    const gap = group.naval ? 24 : FORMATION
    group.fighting = false
    group.units.forEach((unit, index) => {
        const stats = STATS[unit.kind]
        const target = nearest(unit, enemies, stats.range)
        if (target) {
            fire(unit, target, seconds)
            group.fighting = true
        }

        const row = Math.floor(index / columns)
        const across = ((index % columns) - (columns - 1) / 2) * gap
        const along = -row * gap
        let toX = group.x + ux * along - uy * across
        let toY = group.y + uy * along + ux * across
        if (target && !group.retreating) {
            // Close enough: keep the distance and move sideways a little.
            const side = Math.sin(clock * 0.7 + index * 2) * 0.16
            toX = unit.x - (target.y - unit.y) * side
            toY = unit.y + (target.x - unit.x) * side
        } else if (contact && !group.retreating) {
            toX = (toX + contact.x) / 2
            toY = (toY + contact.y) / 2
        }
        unit.detour -= seconds
        if (unit.detour > 0) {
            // A coast was in the way: follow the route instead.
            const detour = directionTo(routes, unit.x, unit.y)
            if (detour) {
                toX = unit.x + detour.x * 30
                toY = unit.y + detour.y * 30
            }
        }
        drive(unit, toX, toY, stats.speed, seconds)
        for (const other of group.units) {
            const away = distance(unit, other)
            if (other === unit || away >= 14 || away === 0) continue
            unit.vx += ((unit.x - other.x) / away) * 14 * seconds
            unit.vy += ((unit.y - other.y) / away) * 14 * seconds
        }
        const x = unit.x + unit.vx * seconds
        const y = unit.y + unit.vy * seconds
        const fits = (px, py) => isLand(px, py) !== group.naval
        if (fits(x, y) || !fits(unit.x, unit.y)) {
            unit.x = x
            unit.y = y
            return
        }
        // Slide along the coast.
        if (fits(x, unit.y)) unit.x = x
        else if (fits(unit.x, y)) unit.y = y
        unit.vx *= 0.8
        unit.vy *= 0.8
        if (!target) unit.detour = 2
    })
}

// Aircraft

function createSquadron(base) {
    const [icon, tech] = pick(AIRCRAFT)
    const angle = random() * 7
    return {
        side: base.side,
        base,
        icon,
        tech,
        angle,
        direction: random() < 0.5 ? 1 : -1,
        radius: between(48, 78),
        mission: undefined,
        wait: between(4, 24),
        reinforcement: 0,
        size: 3 + Math.floor(random() * 3),
        units: [],
    }
}

/** Aircraft never stop: they fly on and turn as tightly as they can. */
function fly(unit, toX, toY, speed, seconds) {
    const current = Math.atan2(unit.vy, unit.vx)
    const wanted = Math.atan2(toY - unit.y, toX - unit.x)
    let turn = wanted - current
    turn = Math.atan2(Math.sin(turn), Math.cos(turn))
    const most = 1.5 * seconds
    const angle = current + Math.max(-most, Math.min(most, turn))
    unit.vx = Math.cos(angle) * speed
    unit.vy = Math.sin(angle) * speed
    unit.x += unit.vx * seconds
    unit.y += unit.vy * seconds
}

function moveSquadron(squadron, enemies, enemyAircraft, seconds) {
    const { base, units } = squadron
    squadron.reinforcement -= seconds
    if (units.length < squadron.size && squadron.reinforcement <= 0) {
        squadron.reinforcement = between(5, 9)
        const unit = createUnit(
            'air',
            squadron.icon,
            squadron.side,
            squadron.tech,
            base.x,
            base.y
        )
        unit.vx = random() - 0.5
        unit.vy = random() - 0.5
        units.push(unit)
    }
    const [leader] = units
    if (!leader) return

    const intruder = nearest(base, enemyAircraft, 190)
    if (squadron.mission && squadron.mission.health <= 0)
        squadron.mission = undefined
    if (!squadron.mission && units.length === squadron.size) {
        squadron.wait -= seconds
        if (squadron.wait <= 0) {
            squadron.mission = nearest(leader, enemies, 620)
            squadron.wait = between(14, 34)
        }
    }

    squadron.angle += squadron.direction * seconds * 0.55
    const goal = intruder ??
        squadron.mission ?? {
            x: base.x + Math.cos(squadron.angle) * squadron.radius,
            y: base.y + Math.sin(squadron.angle) * squadron.radius * 0.8,
        }
    const speed = STATS.air.speed
    const patrol = !intruder && !squadron.mission
    units.forEach((unit, index) => {
        if (index === 0)
            fly(unit, goal.x, goal.y, speed * (patrol ? 0.75 : 1), seconds)
        else {
            // The others keep a V behind the leader and catch up if needed.
            const length = Math.hypot(leader.vx, leader.vy) || 1
            const ux = leader.vx / length
            const uy = leader.vy / length
            const back = Math.ceil(index / 2) * 13
            const across = back * (index % 2 ? 1 : -1)
            const x = leader.x - ux * back - uy * across + ux * 22
            const y = leader.y - uy * back + ux * across + uy * 22
            const behind = (x - unit.x) * ux + (y - unit.y) * uy - 22
            const pace = Math.max(0.8, Math.min(1.3, 1 + behind / 60))
            fly(unit, x, y, length * pace, seconds)
        }
        const target =
            nearest(unit, enemyAircraft, STATS.air.range) ??
            (squadron.mission && nearest(unit, enemies, STATS.air.range))
        if (target) fire(unit, target, seconds)
    })
    // After the attack they turn around and fly home.
    if (squadron.mission && distance(leader, squadron.mission) < 14)
        squadron.mission = undefined
}

function simulate(seconds) {
    clock += seconds
    const ground = [groundUnits(0), groundUnits(1)]
    const aircraft = [0, 1].map((side) =>
        squadrons.flatMap((s) => (s.side === side ? s.units : []))
    )
    const standing = structures.filter((s) => s.health > 0)
    const targets = [0, 1].map((side) => [
        ...ground[side],
        ...standing.filter((s) => s.side === side),
    ])

    for (const base of bases) {
        base.production -= seconds
        if (base.production > 0) continue
        const own = ground[base.side].length
        const enemy = ground[1 - base.side].length
        // Whoever is losing builds faster, so the war never ends.
        base.production = between(9, 16) * (own > enemy + 6 ? 1.6 : 0.9)
        if (own > 38) continue
        const group = createGroup(base)
        if (group) groups.push(group)
    }
    for (const group of groups)
        moveGroup(group, targets[1 - group.side], seconds)
    for (const squadron of squadrons)
        moveSquadron(
            squadron,
            targets[1 - squadron.side],
            aircraft[1 - squadron.side],
            seconds
        )
    for (const commander of commanders) {
        // Walks from one building site in its base to the next.
        const { unit, base } = commander
        commander.wait -= seconds
        if (commander.wait <= 0) {
            commander.wait = between(8, 18)
            const x = base.x + between(-60, 60)
            const y = base.y + between(-50, 50)
            if (isLand(x, y)) commander.goal = { x, y }
        }
        drive(unit, commander.goal.x, commander.goal.y, 6, seconds)
        const x = unit.x + unit.vx * seconds
        const y = unit.y + unit.vy * seconds
        if (!isLand(x, y)) commander.goal = base
        else Object.assign(unit, { x, y })
    }
    for (const structure of standing) {
        if (!ARMED.test(structure.icon)) continue
        const { range } = STATS[structure.kind]
        const enemies = [
            ...ground[1 - structure.side],
            ...aircraft[1 - structure.side],
        ]
        const target = range && nearest(structure, enemies, range)
        if (target) fire(structure, target, seconds)
    }
    for (const structure of structures)
        if (structure.health <= 0) {
            structure.rebuild -= seconds
            if (structure.rebuild <= 0) structure.health = structure.full
        }

    for (const team of [...groups, ...squadrons])
        team.units = team.units.filter((unit) => unit.health > 0)
    groups = groups.filter((group) => group.units.length > 0)
}

let terrain
function drawMap() {
    const ratio = canvas.width / size.width
    context.imageSmoothingEnabled = true
    context.drawImage(terrain, 0, 0, canvas.width, canvas.height)
    context.imageSmoothingEnabled = false

    for (const structure of structures) {
        if (structure.health <= 0) {
            // A building site: it fades in while it is being rebuilt.
            if (structure.rebuild > 10) continue
            context.globalAlpha = 0.7 - structure.rebuild * 0.06
        }
        drawUnit(structure, ratio)
        context.globalAlpha = 1
    }
    for (const team of [...groups, ...squadrons])
        for (const unit of team.units) drawUnit(unit, ratio)
    for (const { unit } of commanders) drawUnit(unit, ratio)
}

// --- Page ------------------------------------------------------------------

function resize() {
    const { width, height: rows } = canvas.getBoundingClientRect()
    if (!width || !rows) return
    if (width === size.width && rows === size.height) return
    size = { width, height: rows, unit: Math.min(width, rows) / SCALE }
    const ratio = Math.min(devicePixelRatio, 2)
    canvas.width = Math.round(width * ratio)
    canvas.height = Math.round(rows * ratio)
    terrain = drawTerrain()
    deploy()
    drawMap()
    updateZoom()
}

function updateZoom() {
    section.style.setProperty('--text-height', `${text.offsetHeight}px`)
    const { top, height: length } = section.getBoundingClientRect()
    // The stage sticks below the site's header while the section passes by.
    const distance = length - stage.offsetHeight
    const passed = parseFloat(getComputedStyle(stage).top) - top
    const progress =
        distance > 0 ? Math.min(1, Math.max(0, passed / distance)) : 0
    // Hold both ends for a moment, so that the text there can be read.
    const zoom = smooth(Math.min(1, Math.max(0, (progress - 0.06) / 0.72)))
    section.style.setProperty('--zoom', zoom.toFixed(4))
    section.classList.toggle('is-far', zoom > 0.6)
}

let visible = false
let frame = 0
let lastDraw = 0
function animate(now) {
    frame = 0
    if (!visible || stillPreferred.matches) return
    // Thirty frames per second are plenty for icons.
    if (now - lastDraw > 32) {
        // After a pause the battle goes on where it was left.
        const steps = Math.min(3, Math.round((now - lastDraw) / 1000 / STEP))
        lastDraw = now
        for (let i = 0; i < steps; i++) simulate(STEP)
        drawMap()
    }
    frame = requestAnimationFrame(animate)
}

function start() {
    section.classList.toggle('is-live', !stillPreferred.matches)
    resize()
    updateZoom()
    if (!frame) frame = requestAnimationFrame(animate)
}

new ResizeObserver(resize).observe(canvas)
new ResizeObserver(updateZoom).observe(text)
new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    if (visible && !frame) frame = requestAnimationFrame(animate)
}).observe(section)
addEventListener('scroll', updateZoom, { passive: true })
addEventListener('resize', updateZoom)
stillPreferred.addEventListener('change', start)
start()
icons.decode().then(() => terrain && drawMap())
