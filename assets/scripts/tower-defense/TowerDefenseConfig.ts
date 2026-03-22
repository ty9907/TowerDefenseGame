import { Color } from "cc";

const color = (r: number, g: number, b: number, a = 255) => new Color(r, g, b, a);

export const ART_PATHS = {
    tower_pea: "td/art/tower_pea",
    tower_cannon: "td/art/tower_cannon",
    tower_frost: "td/art/tower_frost",
    tower_laser: "td/art/tower_frost",
    tower_tesla: "td/art/tower_cannon",
    enemy_scout: "td/art/enemy_scout",
    enemy_runner: "td/art/enemy_runner",
    enemy_armored: "td/art/enemy_armored",
    enemy_healer: "td/art/enemy_scout",
    enemy_splitter: "td/art/enemy_runner",
    enemy_elite: "td/art/enemy_elite",
    obstacle_bush: "td/art/obstacle_bush",
    obstacle_rock: "td/art/obstacle_rock",
    obstacle_crate: "td/art/obstacle_crate",
    bullet_pea: "td/art/bullet_pea",
    bullet_shell: "td/art/bullet_shell",
    bullet_laser: "td/art/bullet_pea",
    bullet_tesla: "td/art/bullet_pea",
    impact_small: "td/art/impact_small",
    impact_big: "td/art/impact_big",
} as const;

export const SFX_PATHS = {
    build: "td/audio/build",
    upgrade: "td/audio/upgrade",
    sell: "td/audio/sell",
    error: "td/audio/error",
    wave: "td/audio/wave",
    clear: "td/audio/clear",
    reward: "td/audio/reward",
    win: "td/audio/win",
    lose: "td/audio/lose",
    shootPea: "td/audio/shoot_pea",
    shootCannon: "td/audio/shoot_cannon",
    shootFrost: "td/audio/shoot_frost",
} as const;

export type ArtKey = keyof typeof ART_PATHS;
export type SfxKey = keyof typeof SFX_PATHS;
export type TowerKind = "pea" | "cannon" | "frost" | "laser" | "tesla";
export type EnemyKind = "scout" | "runner" | "armored" | "healer" | "splitter" | "elite";
export type ObstacleKind = "bush" | "rock" | "crate";
export type TargetMode = "front" | "nearest" | "strongest";

export interface GridCell {
    col: number;
    row: number;
}

export interface TowerDefinition {
    id: TowerKind;
    name: string;
    cost: number;
    description: string;
    artKey: ArtKey;
    artTint?: Color;
    shotSfx: SfxKey;
    projectileArt: ArtKey;
    impactArt: ArtKey;
    primaryColor: Color;
    accentColor: Color;
    baseDamage: number;
    baseRange: number;
    baseFireInterval: number;
    projectileSpeed: number;
    splashRadius?: number;
    slowAmount?: number;
    slowDuration?: number;
    baseArmorPierce?: number;
    chainCount?: number;
    chainRange?: number;
    targetMode?: TargetMode;
}

export interface EnemyDefinition {
    id: EnemyKind;
    name: string;
    artKey: ArtKey;
    tint: Color;
    health: number;
    speed: number;
    reward: number;
    damage: number;
    scale: number;
    armor?: number;
    slowResist?: number;
    healPower?: number;
    healRadius?: number;
    healInterval?: number;
    splitInto?: EnemyKind;
    splitCount?: number;
}

export interface WaveSpawn {
    enemy: EnemyKind;
    count: number;
    interval: number;
    leadDelay?: number;
}

export interface WaveDefinition {
    name: string;
    hint: string;
    entries: WaveSpawn[];
}

export interface ObstacleDefinition {
    cell: GridCell;
    kind: ObstacleKind;
    label: string;
    hp: number;
    reward: number;
    artKey: ArtKey;
    dropMode?: "freeBuild" | "spawnTower";
    towerKind?: TowerKind;
}

export const BOARD_COLS = 8;
export const BOARD_ROWS = 9;
export const CELL_SIZE = 68;
export const MAX_TOWER_LEVEL = 3;
export const START_GOLD = 180;
export const START_LIVES = 12;
export const PREP_DURATION = 5;
export const SELL_RATE = 0.65;

export const PALETTE = {
    backgroundTop: color(198, 233, 255),
    backgroundBottom: color(240, 223, 186),
    boardFrame: color(77, 97, 61),
    boardShadow: color(49, 64, 40, 120),
    boardGrass: color(88, 201, 108),
    boardGrassAlt: color(79, 189, 98),
    boardPath: color(187, 126, 73),
    boardPathAccent: color(151, 95, 50),
    buildSlot: color(103, 243, 170, 85),
    buildSlotDim: color(119, 142, 79),
    overlay: color(23, 32, 46, 190),
    panel: color(37, 50, 67, 220),
    panelEdge: color(82, 103, 128),
    lightText: color(248, 244, 236),
    darkText: color(40, 44, 52),
    warning: color(238, 95, 82),
    success: color(102, 211, 132),
    notice: color(255, 239, 154),
    gold: color(255, 211, 93),
    lives: color(255, 130, 130),
    wave: color(149, 206, 255),
    range: color(255, 255, 255, 78),
    buttonDim: color(93, 105, 121),
    buttonSell: color(201, 104, 84),
    buttonUpgrade: color(108, 182, 101),
    buttonRestart: color(102, 163, 214),
    buttonWave: color(228, 170, 76),
};

export const PATH_CELLS: GridCell[] = [
    { col: 0, row: 4 },
    { col: 1, row: 4 },
    { col: 2, row: 4 },
    { col: 2, row: 5 },
    { col: 2, row: 6 },
    { col: 3, row: 6 },
    { col: 4, row: 6 },
    { col: 4, row: 5 },
    { col: 4, row: 4 },
    { col: 4, row: 3 },
    { col: 4, row: 2 },
    { col: 5, row: 2 },
    { col: 6, row: 2 },
    { col: 6, row: 3 },
    { col: 6, row: 4 },
    { col: 6, row: 5 },
    { col: 6, row: 6 },
    { col: 7, row: 6 },
];

export const BUILD_CELLS: GridCell[] = [
    { col: 0, row: 2 },
    { col: 0, row: 6 },
    { col: 1, row: 1 },
    { col: 1, row: 7 },
    { col: 2, row: 2 },
    { col: 3, row: 4 },
    { col: 3, row: 7 },
    { col: 4, row: 1 },
    { col: 5, row: 4 },
    { col: 5, row: 7 },
    { col: 6, row: 1 },
    { col: 7, row: 3 },
    { col: 7, row: 7 },
];

export const TOWER_ORDER: TowerKind[] = ["pea", "cannon", "frost", "laser", "tesla"];

export const TOWER_DEFINITIONS: Record<TowerKind, TowerDefinition> = {
    pea: {
        id: "pea",
        name: "Bottle Turret",
        cost: 60,
        description: "Cheap rapid fire for early lanes.",
        artKey: "tower_pea",
        shotSfx: "shootPea",
        projectileArt: "bullet_pea",
        impactArt: "impact_small",
        primaryColor: color(109, 201, 98),
        accentColor: color(55, 123, 47),
        baseDamage: 16,
        baseRange: 146,
        baseFireInterval: 0.55,
        projectileSpeed: 560,
        targetMode: "front",
    },
    cannon: {
        id: "cannon",
        name: "Bomb Cannon",
        cost: 95,
        description: "Slow splash blasts for packed waves.",
        artKey: "tower_cannon",
        shotSfx: "shootCannon",
        projectileArt: "bullet_shell",
        impactArt: "impact_big",
        primaryColor: color(247, 157, 74),
        accentColor: color(160, 79, 33),
        baseDamage: 36,
        baseRange: 170,
        baseFireInterval: 1.05,
        projectileSpeed: 410,
        splashRadius: 64,
        targetMode: "front",
    },
    frost: {
        id: "frost",
        name: "Ice Plane",
        cost: 85,
        description: "Reliable slow for long corners.",
        artKey: "tower_frost",
        shotSfx: "shootFrost",
        projectileArt: "bullet_pea",
        impactArt: "impact_small",
        primaryColor: color(104, 191, 248),
        accentColor: color(54, 110, 172),
        baseDamage: 13,
        baseRange: 162,
        baseFireInterval: 0.84,
        projectileSpeed: 500,
        slowAmount: 0.45,
        slowDuration: 1.8,
        targetMode: "nearest",
    },
    laser: {
        id: "laser",
        name: "Prism Tower",
        cost: 120,
        description: "Long range shots that pierce armor.",
        artKey: "tower_laser",
        artTint: color(246, 188, 255),
        shotSfx: "shootFrost",
        projectileArt: "bullet_laser",
        impactArt: "impact_small",
        primaryColor: color(224, 114, 255),
        accentColor: color(120, 52, 152),
        baseDamage: 38,
        baseRange: 214,
        baseFireInterval: 0.92,
        projectileSpeed: 760,
        baseArmorPierce: 14,
        targetMode: "strongest",
    },
    tesla: {
        id: "tesla",
        name: "Arc Coil",
        cost: 110,
        description: "Lightning jumps across nearby targets.",
        artKey: "tower_tesla",
        artTint: color(255, 237, 143),
        shotSfx: "shootCannon",
        projectileArt: "bullet_tesla",
        impactArt: "impact_small",
        primaryColor: color(255, 220, 96),
        accentColor: color(109, 119, 209),
        baseDamage: 22,
        baseRange: 154,
        baseFireInterval: 0.78,
        projectileSpeed: 650,
        chainCount: 2,
        chainRange: 88,
        targetMode: "nearest",
    },
};

export const ENEMY_DEFINITIONS: Record<EnemyKind, EnemyDefinition> = {
    scout: {
        id: "scout",
        name: "Scout",
        artKey: "enemy_scout",
        tint: color(255, 255, 255),
        health: 70,
        speed: 60,
        reward: 10,
        damage: 1,
        scale: 1,
    },
    runner: {
        id: "runner",
        name: "Runner",
        artKey: "enemy_runner",
        tint: color(255, 255, 255),
        health: 92,
        speed: 88,
        reward: 12,
        damage: 1,
        scale: 1,
    },
    armored: {
        id: "armored",
        name: "Armored",
        artKey: "enemy_armored",
        tint: color(230, 238, 245),
        health: 186,
        speed: 52,
        reward: 18,
        damage: 1,
        scale: 1.06,
        armor: 12,
    },
    healer: {
        id: "healer",
        name: "Medic",
        artKey: "enemy_healer",
        tint: color(174, 244, 180),
        health: 132,
        speed: 56,
        reward: 18,
        damage: 1,
        scale: 1.02,
        healPower: 18,
        healRadius: 94,
        healInterval: 1.8,
        slowResist: 0.15,
    },
    splitter: {
        id: "splitter",
        name: "Nest Bug",
        artKey: "enemy_splitter",
        tint: color(230, 176, 255),
        health: 118,
        speed: 74,
        reward: 16,
        damage: 1,
        scale: 1,
        splitInto: "scout",
        splitCount: 2,
    },
    elite: {
        id: "elite",
        name: "Siege Cart",
        artKey: "enemy_elite",
        tint: color(255, 228, 199),
        health: 328,
        speed: 64,
        reward: 28,
        damage: 2,
        scale: 1.14,
        armor: 8,
        slowResist: 0.55,
    },
};

export const WAVE_DEFINITIONS: WaveDefinition[] = [
    {
        name: "Warm-Up Patrol",
        hint: "Open with a Bottle Turret, then free nearby slots by clearing bushes.",
        entries: [
            { enemy: "scout", count: 8, interval: 0.88, leadDelay: 0.35 },
        ],
    },
    {
        name: "Fast Lane",
        hint: "Runners arrive early. Use cheap fire plus one Ice Plane to steady the corner.",
        entries: [
            { enemy: "scout", count: 5, interval: 0.82, leadDelay: 0.35 },
            { enemy: "runner", count: 5, interval: 0.7, leadDelay: 1.0 },
        ],
    },
    {
        name: "Scrap Shields",
        hint: "Armored bugs soak weak shots. Prism Towers punch through them cleanly.",
        entries: [
            { enemy: "runner", count: 4, interval: 0.68, leadDelay: 0.35 },
            { enemy: "armored", count: 5, interval: 1.05, leadDelay: 1.0 },
        ],
    },
    {
        name: "Medic March",
        hint: "Medics keep groups alive. Burst them first or chain damage across the pack.",
        entries: [
            { enemy: "scout", count: 5, interval: 0.74, leadDelay: 0.35 },
            { enemy: "healer", count: 3, interval: 1.3, leadDelay: 0.95 },
            { enemy: "runner", count: 5, interval: 0.62, leadDelay: 1.0 },
        ],
    },
    {
        name: "Nest Breakers",
        hint: "Splitters burst into extra scouts. Splash and chain towers are strongest here.",
        entries: [
            { enemy: "splitter", count: 5, interval: 0.92, leadDelay: 0.35 },
            { enemy: "runner", count: 6, interval: 0.56, leadDelay: 0.92 },
            { enemy: "armored", count: 3, interval: 1.15, leadDelay: 1.1 },
        ],
    },
    {
        name: "Frozen Pressure",
        hint: "Siege Carts resist slow, so pair Ice Plane with Bomb Cannon or Prism Tower.",
        entries: [
            { enemy: "healer", count: 4, interval: 1.1, leadDelay: 0.35 },
            { enemy: "armored", count: 5, interval: 0.92, leadDelay: 0.85 },
            { enemy: "elite", count: 2, interval: 1.45, leadDelay: 1.2 },
        ],
    },
    {
        name: "Relay Rush",
        hint: "This wave mixes speed, healing and splitting. Keep at least one Arc Coil online.",
        entries: [
            { enemy: "runner", count: 7, interval: 0.52, leadDelay: 0.35 },
            { enemy: "splitter", count: 4, interval: 0.85, leadDelay: 0.9 },
            { enemy: "healer", count: 4, interval: 1.05, leadDelay: 1.05 },
            { enemy: "elite", count: 2, interval: 1.35, leadDelay: 1.25 },
        ],
    },
    {
        name: "Boss Convoy",
        hint: "The finale blends every trait together. Use every crate reward and focus the medics.",
        entries: [
            { enemy: "armored", count: 7, interval: 0.78, leadDelay: 0.35 },
            { enemy: "splitter", count: 5, interval: 0.78, leadDelay: 0.9 },
            { enemy: "healer", count: 4, interval: 1.0, leadDelay: 1.1 },
            { enemy: "elite", count: 4, interval: 1.22, leadDelay: 1.25 },
        ],
    },
];

export const OBSTACLE_DEFINITIONS: ObstacleDefinition[] = [
    {
        cell: { col: 0, row: 2 },
        kind: "bush",
        label: "Berry Bush",
        hp: 80,
        reward: 18,
        artKey: "obstacle_bush",
        dropMode: "freeBuild",
        towerKind: "pea",
    },
    {
        cell: { col: 1, row: 7 },
        kind: "rock",
        label: "Stone Pile",
        hp: 128,
        reward: 28,
        artKey: "obstacle_rock",
        dropMode: "freeBuild",
        towerKind: "frost",
    },
    {
        cell: { col: 3, row: 4 },
        kind: "crate",
        label: "Prism Crate",
        hp: 102,
        reward: 24,
        artKey: "obstacle_crate",
        dropMode: "spawnTower",
        towerKind: "laser",
    },
    {
        cell: { col: 5, row: 7 },
        kind: "bush",
        label: "Hidden Shrub",
        hp: 92,
        reward: 22,
        artKey: "obstacle_bush",
        dropMode: "freeBuild",
        towerKind: "tesla",
    },
    {
        cell: { col: 7, row: 3 },
        kind: "crate",
        label: "Storm Cache",
        hp: 116,
        reward: 30,
        artKey: "obstacle_crate",
        dropMode: "spawnTower",
        towerKind: "tesla",
    },
];

export const PATH_SET = new Set(PATH_CELLS.map((cell) => `${cell.col}:${cell.row}`));

export function cellKey(cell: GridCell): string {
    return `${cell.col}:${cell.row}`;
}

export function cloneColor(source: Color): Color {
    return new Color(source.r, source.g, source.b, source.a);
}
