import {
    _decorator,
    AudioClip,
    AudioSource,
    Color,
    Component,
    Graphics,
    HorizontalTextAlignment,
    Label,
    Layers,
    Node,
    Sprite,
    SpriteFrame,
    Texture2D,
    Tween,
    UITransform,
    Vec3,
    VerticalTextAlignment,
    resources,
    tween,
    v3,
} from "cc";
import {
    ART_PATHS,
    ArtKey,
    BOARD_COLS,
    BOARD_ROWS,
    BUILD_CELLS,
    CELL_SIZE,
    ENEMY_DEFINITIONS,
    EnemyKind,
    GridCell,
    MAX_TOWER_LEVEL,
    OBSTACLE_DEFINITIONS,
    PALETTE,
    PATH_CELLS,
    PATH_SET,
    PREP_DURATION,
    SELL_RATE,
    SFX_PATHS,
    START_GOLD,
    START_LIVES,
    TOWER_DEFINITIONS,
    TOWER_ORDER,
    TowerKind,
    WAVE_DEFINITIONS,
    WaveDefinition,
    cellKey,
    cloneColor,
} from "./TowerDefenseConfig";

const { ccclass } = _decorator;

type Phase = "prep" | "battle" | "ended";
type Target = Enemy | Obstacle;

interface Stats {
    damage: number;
    range: number;
    interval: number;
    speed: number;
    splash: number;
    slow: number;
    slowTime: number;
    armorPierce: number;
    chainCount: number;
    chainRange: number;
}

interface Slot {
    key: string;
    cell: GridCell;
    node: Node;
    g: Graphics;
    marker: Graphics;
    tower: Tower | null;
    obstacle: Obstacle | null;
}

interface Tower {
    id: number;
    kind: TowerKind;
    level: number;
    node: Node;
    g: Graphics;
    sprite: Sprite;
    label: Label;
    slot: Slot;
    cooldown: number;
    invested: number;
    stats: Stats;
}

interface Enemy {
    id: number;
    kind: EnemyKind;
    node: Node;
    g: Graphics;
    sprite: Sprite;
    bar: Graphics;
    pos: Vec3;
    hp: number;
    max: number;
    speed: number;
    reward: number;
    radius: number;
    idx: number;
    travel: number;
    alive: boolean;
    slow: number;
    slowTimer: number;
    damage: number;
    tint: Color;
    armor: number;
    slowResist: number;
    healPower: number;
    healRadius: number;
    healInterval: number;
    healTimer: number;
    splitInto?: EnemyKind;
    splitCount: number;
}

interface Obstacle {
    id: number;
    key: string;
    node: Node;
    g: Graphics;
    sprite: Sprite;
    bar: Graphics;
    pos: Vec3;
    hp: number;
    max: number;
    reward: number;
    radius: number;
    alive: boolean;
    slot: Slot;
    label: string;
    dropMode?: "freeBuild" | "spawnTower";
    towerKind?: TowerKind;
    artKey: ArtKey;
}

interface Bullet {
    id: number;
    kind: TowerKind;
    node: Node;
    g: Graphics;
    sprite: Sprite;
    pos: Vec3;
    target: Target | null;
    speed: number;
    damage: number;
    splash: number;
    slow: number;
    slowTime: number;
    armorPierce: number;
    chainCount: number;
    chainRange: number;
    alive: boolean;
    tint: Color;
}

interface ButtonView {
    node: Node;
    g: Graphics;
    label: Label;
    w: number;
    h: number;
    color: Color;
    enabled: boolean;
}

interface CardView {
    node: Node;
    g: Graphics;
    icon: Sprite;
    name: Label;
    cost: Label;
    desc: Label;
    kind: TowerKind;
    w: number;
    h: number;
}

interface BuildOptionView {
    node: Node;
    g: Graphics;
    icon: Sprite;
    name: Label;
    cost: Label;
    kind: TowerKind;
}

interface SpawnPlan {
    enemy: EnemyKind;
    delay: number;
}

@ccclass("TowerDefenseGame")
export class TowerDefenseGame extends Component {
    private readonly uiLayer = Layers.Enum.UI_2D;
    private readonly designWidth = 640;
    private readonly designHeight = 960;

    private ready = false;
    private elapsed = 0;
    private nextEntityId = 1;
    private sfxStamps = new Map<string, number>();
    private viewportWidth = 0;
    private viewportHeight = 0;

    private screenRoot!: Node;
    private screenBackdrop!: Graphics;
    private screenGroundTint!: Graphics;
    private layoutRoot!: Node;

    private board!: Node;
    private tilesRoot!: Node;
    private slotsRoot!: Node;
    private towersRoot!: Node;
    private enemiesRoot!: Node;
    private bulletsRoot!: Node;
    private effectsRoot!: Node;
    private buildMenuRoot!: Node;
    private buildMenuBackdrop!: Graphics;
    private buildMenuCore!: Graphics;
    private buildMenuTitle!: Label;
    private buildMenuHint!: Label;

    private goldLabel!: Label;
    private livesLabel!: Label;
    private waveLabel!: Label;
    private killsLabel!: Label;
    private noticeLabel!: Label;
    private infoLabel!: Label;
    private resultOverlay!: Node;
    private resultLabel!: Label;
    private resultDetailLabel!: Label;
    private rangePreview!: Graphics;

    private upgradeBtn!: ButtonView;
    private sellBtn!: ButtonView;
    private waveBtn!: ButtonView;
    private restartBtn!: ButtonView;
    private pauseBtn!: ButtonView;
    private topRestartBtn!: ButtonView;
    private resultRetryBtn!: ButtonView;
    private resultCloseBtn!: ButtonView;

    private cards = new Map<TowerKind, CardView>();
    private buildOptions = new Map<TowerKind, BuildOptionView>();
    private slots = new Map<string, Slot>();
    private towers: Tower[] = [];
    private enemies: Enemy[] = [];
    private bullets: Bullet[] = [];
    private obstacles: Obstacle[] = [];
    private path: Vec3[] = [];
    private spriteFrames = new Map<ArtKey, SpriteFrame>();
    private audioClips = new Map<string, AudioClip>();

    private selectedKind: TowerKind = TOWER_ORDER[0];
    private selectedTower: Tower | null = null;
    private focusedObstacle: Obstacle | null = null;
    private pendingBuildSlot: Slot | null = null;
    private freeBuilds: Record<TowerKind, number> = { pea: 0, cannon: 0, frost: 0, laser: 0, tesla: 0 };

    private audioSource!: AudioSource;
    private phase: Phase = "prep";
    private gold = START_GOLD;
    private lives = START_LIVES;
    private kills = 0;
    private prep = PREP_DURATION;
    private waveIndex = -1;
    private spawnQueue: SpawnPlan[] = [];
    private spawnCursor = 0;
    private spawnTimer = Number.POSITIVE_INFINITY;
    private paused = false;

    public bootstrap(): void {
        if (this.ready) {
            return;
        }
        this.ready = true;
        this.buildScene();
        this.loadResources();
        this.resetGame();
    }

    update(dt: number): void {
        if (!this.ready) {
            return;
        }

        this.elapsed += dt;
        if (!this.paused && this.phase !== "ended") {
            this.updateWave(dt);
            if (this.hasEnded()) {
                this.refreshHud();
                return;
            }
            this.updateEnemies(dt);
            if (this.hasEnded()) {
                this.cleanupEntities();
                this.refreshHud();
                return;
            }
            this.updateTowers(dt);
            this.updateBullets(dt);
            this.cleanupEntities();
            this.checkWaveEnd();
        }

        this.refreshHud();
    }

    private hasEnded(): boolean {
        return this.phase === "ended";
    }

    private buildScene(): void {
        this.node.layer = this.uiLayer;
        const audioSource = this.getComponent(AudioSource) ?? this.addComponent(AudioSource);
        if (!audioSource) {
            return;
        }
        this.audioSource = audioSource;

        const rootTransform = this.node.getComponent(UITransform);
        const screenWidth = rootTransform?.contentSize.width ?? 640;
        const screenHeight = rootTransform?.contentSize.height ?? 960;
        const halfWidth = screenWidth * 0.5;
        const halfHeight = screenHeight * 0.5;
        const topHeight = 126;
        const bottomHeight = 150;
        const frameWidth = 600;
        const frameHeight = 650;
        const topWidth = Math.min(screenWidth - 20, 604);
        const bottomWidth = Math.min(screenWidth - 20, 604);
        const topY = halfHeight - topHeight * 0.5 - 12;
        const bottomY = -halfHeight + bottomHeight * 0.5 + 12;
        const safeTop = topY - topHeight * 0.5 - 14;
        const safeBottom = bottomY + bottomHeight * 0.5 + 14;
        const availableHeight = Math.max(520, safeTop - safeBottom);
        const boardScale = Math.min(1, availableHeight / frameHeight);
        const boardY = safeBottom + availableHeight * 0.5;
        const noticeY = topY - topHeight * 0.5 - 26;

        const background = this.makeNode("background", this.node, 0, 0, screenWidth, screenHeight);
        this.rect(background.addComponent(Graphics), screenWidth, screenHeight, PALETTE.backgroundTop);
        this.rect(
            this.makeNode("groundTint", background, 0, -screenHeight * 0.18, screenWidth + 120, Math.max(360, screenHeight * 0.45)).addComponent(Graphics),
            screenWidth + 120,
            Math.max(360, screenHeight * 0.45),
            PALETTE.backgroundBottom,
        );

        const top = this.makeNode("top", this.node, 0, topY, topWidth, topHeight);
        this.rect(top.addComponent(Graphics), topWidth, topHeight, PALETTE.panel, PALETTE.panelEdge, 3);
        const title = this.makeLabel("title", top, "Carrot Defense", 0, 42, 30, PALETTE.notice, 320, 32);
        title.horizontalAlign = HorizontalTextAlignment.CENTER;
        this.goldLabel = this.makeStatBox(top, "gold", -216, 6, "Gold", PALETTE.gold);
        this.waveLabel = this.makeStatBox(top, "wave", -72, 6, "Wave", PALETTE.wave);
        this.killsLabel = this.makeStatBox(top, "kills", 72, 6, "Kills", PALETTE.success);
        this.livesLabel = this.makeStatBox(top, "status", 216, 6, "Status", PALETTE.notice);
        this.pauseBtn = this.makeButton(top, -92, -42, 112, 34, "Pause", PALETTE.buttonWave, () => {
            this.togglePause();
        });
        this.topRestartBtn = this.makeButton(top, 92, -42, 112, 34, "Restart", PALETTE.buttonRestart, () => {
            this.resetGame();
        });

        this.noticeLabel = this.makeLabel("notice", this.node, "", 0, noticeY, 22, PALETTE.notice, Math.min(screenWidth - 24, 600), 40);
        this.noticeLabel.horizontalAlign = HorizontalTextAlignment.CENTER;
        this.noticeLabel.lineHeight = 28;

        const shadow = this.makeNode("boardShadow", this.node, 6, boardY - 6, frameWidth, frameHeight);
        shadow.setScale(boardScale, boardScale, 1);
        this.rect(shadow.addComponent(Graphics), frameWidth, frameHeight, PALETTE.boardShadow);

        const frame = this.makeNode("frame", this.node, 0, boardY, frameWidth, frameHeight);
        frame.setScale(boardScale, boardScale, 1);
        this.rect(frame.addComponent(Graphics), frameWidth, frameHeight, PALETTE.boardFrame, PALETTE.panelEdge, 4);
        const inner = this.makeNode("inner", frame, 0, -4, 564, 616);
        this.rect(inner.addComponent(Graphics), 564, 616, new Color(77, 112, 59, 255));

        this.board = this.makeNode("board", frame, 0, -4, BOARD_COLS * CELL_SIZE, BOARD_ROWS * CELL_SIZE);
        this.tilesRoot = this.makeNode("tiles", this.board, 0, 0, 1, 1);
        this.slotsRoot = this.makeNode("slots", this.board, 0, 0, 1, 1);
        this.towersRoot = this.makeNode("towers", this.board, 0, 0, 1, 1);
        this.enemiesRoot = this.makeNode("enemies", this.board, 0, 0, 1, 1);
        this.bulletsRoot = this.makeNode("bullets", this.board, 0, 0, 1, 1);
        this.effectsRoot = this.makeNode("effects", this.board, 0, 0, 1, 1);
        this.rangePreview = this.makeNode("rangePreview", this.effectsRoot, 0, 0, 1, 1).addComponent(Graphics);
        this.rangePreview.node.active = false;
        this.buildMenuRoot = this.makeNode("buildMenu", this.effectsRoot, 0, 0, 1, 1);
        this.buildMenuRoot.active = false;
        this.buildMenuBackdrop = this.makeNode("buildMenuBackdrop", this.buildMenuRoot, 0, 0, 1, 1).addComponent(Graphics);
        this.buildMenuCore = this.makeNode("buildMenuCore", this.buildMenuRoot, 0, 0, 86, 86).addComponent(Graphics);
        this.buildMenuTitle = this.makeLabel("buildMenuTitle", this.buildMenuRoot, "Build", 0, 10, 20, PALETTE.notice, 120, 24);
        this.buildMenuTitle.horizontalAlign = HorizontalTextAlignment.CENTER;
        this.buildMenuHint = this.makeLabel("buildMenuHint", this.buildMenuRoot, "Tap again to cancel", 0, -14, 12, PALETTE.lightText, 130, 20);
        this.buildMenuHint.horizontalAlign = HorizontalTextAlignment.CENTER;
        this.buildMenuCore.node.on(Node.EventType.TOUCH_END, () => {
            this.closeBuildMenu("Build cancelled.");
        }, this);

        const wheelRadius = 108;
        TOWER_ORDER.forEach((kind, index) => {
            const angle = (-90 + index * (360 / TOWER_ORDER.length)) * Math.PI / 180;
            const option = this.makeBuildOption(
                this.buildMenuRoot,
                Math.cos(angle) * wheelRadius,
                Math.sin(angle) * wheelRadius,
                kind,
            );
            this.buildOptions.set(kind, option);
        });

        for (let row = 0; row < BOARD_ROWS; row++) {
            for (let col = 0; col < BOARD_COLS; col++) {
                const cell = this.makeNode(`cell-${col}-${row}`, this.tilesRoot, 0, 0, CELL_SIZE - 4, CELL_SIZE - 4);
                cell.setPosition(this.grid(col, row));
                const key = `${col}:${row}`;
                const fill = PATH_SET.has(key)
                    ? PALETTE.boardPath
                    : (row + col) % 2 === 0
                        ? PALETTE.boardGrass
                        : PALETTE.boardGrassAlt;
                const edge = PATH_SET.has(key) ? PALETTE.boardPathAccent : new Color(64, 156, 80, 255);
                this.rect(cell.addComponent(Graphics), CELL_SIZE - 4, CELL_SIZE - 4, fill, edge, 2);
            }
        }

        for (const cell of BUILD_CELLS) {
            const slotNode = this.makeNode(`slot-${cellKey(cell)}`, this.slotsRoot, 0, 0, CELL_SIZE - 10, CELL_SIZE - 10);
            slotNode.setPosition(this.grid(cell.col, cell.row));
            const markerNode = this.makeNode(`marker-${cellKey(cell)}`, slotNode, 0, 0, 24, 24);
            const slot: Slot = {
                key: cellKey(cell),
                cell,
                node: slotNode,
                g: slotNode.addComponent(Graphics),
                marker: markerNode.addComponent(Graphics),
                tower: null,
                obstacle: null,
            };
            slotNode.on(Node.EventType.TOUCH_END, () => {
                this.clickSlot(slot);
            }, this);
            this.slots.set(slot.key, slot);
        }

        this.path = [
            this.grid(PATH_CELLS[0].col - 0.9, PATH_CELLS[0].row),
            ...PATH_CELLS.map((cell) => this.grid(cell.col, cell.row)),
        ];

        const base = this.makeNode("base", this.effectsRoot, 0, 0, 64, 80);
        base.setPosition(this.grid(PATH_CELLS[PATH_CELLS.length - 1].col, PATH_CELLS[PATH_CELLS.length - 1].row));
        const shield = this.makeNode("shield", base, 0, 0, 66, 66);
        this.circle(shield.addComponent(Graphics), 30, new Color(255, 255, 255, 34), new Color(255, 255, 255, 110), 2);
        const body = this.makeNode("body", base, 0, 0, 44, 54).addComponent(Graphics);
        body.fillColor = new Color(245, 136, 54, 255);
        body.moveTo(-14, 18);
        body.lineTo(0, -26);
        body.lineTo(14, 18);
        body.close();
        body.fill();
        const leaf = this.makeNode("leaf", base, 0, 20, 36, 22).addComponent(Graphics);
        leaf.fillColor = new Color(108, 191, 82, 255);
        leaf.moveTo(-16, 0);
        leaf.lineTo(-4, 12);
        leaf.lineTo(0, -2);
        leaf.close();
        leaf.fill();
        leaf.moveTo(0, -2);
        leaf.lineTo(12, 14);
        leaf.lineTo(16, 0);
        leaf.close();
        leaf.fill();
        tween(base)
            .repeatForever(
                tween()
                    .to(0.8, { scale: v3(1.06, 1.06, 1) })
                    .to(0.8, { scale: v3(1, 1, 1) }),
            )
            .start();

        const bottom = this.makeNode("bottom", this.node, 0, bottomY, bottomWidth, bottomHeight);
        this.rect(bottom.addComponent(Graphics), bottomWidth, bottomHeight, PALETTE.panel, PALETTE.panelEdge, 3);
        this.infoLabel = this.makeLabel("info", bottom, "", 0, 24, 18, PALETTE.lightText, 550, 62);
        this.infoLabel.horizontalAlign = HorizontalTextAlignment.CENTER;
        this.infoLabel.lineHeight = 24;

        this.upgradeBtn = this.makeButton(bottom, -212, -34, 110, 40, "Upgrade", PALETTE.buttonUpgrade, () => {
            this.upgradeTower();
        });
        this.sellBtn = this.makeButton(bottom, -82, -34, 110, 40, "Sell", PALETTE.buttonSell, () => {
            this.sellTower();
        });
        this.waveBtn = this.makeButton(bottom, 82, -34, 110, 40, "Rush", PALETTE.buttonWave, () => {
            this.startEarly();
        });
        this.restartBtn = this.makeButton(bottom, 212, -34, 110, 40, "Restart", PALETTE.buttonRestart, () => {
            this.resetGame();
        });

        this.resultOverlay = this.makeNode("resultOverlay", this.node, 0, 0, screenWidth, screenHeight);
        this.resultOverlay.active = false;
        this.resultOverlay.on(Node.EventType.TOUCH_END, () => {
            return;
        }, this);
        this.rect(this.makeNode("resultShade", this.resultOverlay, 0, 0, screenWidth, screenHeight).addComponent(Graphics), screenWidth, screenHeight, PALETTE.overlay);
        const resultPanel = this.makeNode("resultPanel", this.resultOverlay, 0, 16, 420, 250);
        this.rect(resultPanel.addComponent(Graphics), 420, 250, PALETTE.panel, PALETTE.panelEdge, 3);

        this.resultLabel = this.makeLabel("result", resultPanel, "", 0, 74, 34, PALETTE.notice, 360, 90);
        this.resultLabel.horizontalAlign = HorizontalTextAlignment.CENTER;
        this.resultLabel.lineHeight = 42;
        this.resultDetailLabel = this.makeLabel("resultDetail", resultPanel, "", 0, 8, 19, PALETTE.lightText, 350, 56);
        this.resultDetailLabel.horizontalAlign = HorizontalTextAlignment.CENTER;
        this.resultDetailLabel.lineHeight = 24;

        this.resultRetryBtn = this.makeButton(resultPanel, -88, -70, 140, 44, "Restart", PALETTE.buttonRestart, () => {
            this.resetGame();
        });
        this.resultCloseBtn = this.makeButton(resultPanel, 88, -70, 140, 44, "Close", PALETTE.buttonDim, () => {
            this.closeResultOverlay();
        });
    }

    private loadResources(): void {
        for (const key in ART_PATHS) {
            const artKey = key as ArtKey;
            resources.load(ART_PATHS[artKey], Texture2D, (error, texture) => {
                if (error || !texture) {
                    return;
                }
                const frame = new SpriteFrame();
                frame.texture = texture;
                this.spriteFrames.set(artKey, frame);
                this.refreshLoadedArt();
            });
        }

        for (const key in SFX_PATHS) {
            resources.load(SFX_PATHS[key as keyof typeof SFX_PATHS], AudioClip, (error, clip) => {
                if (error || !clip) {
                    return;
                }
                this.audioClips.set(key, clip);
            });
        }
    }

    private refreshLoadedArt(): void {
        this.cards.forEach((card) => this.redrawCard(card));
        this.buildOptions.forEach((option) => this.redrawBuildOption(option));
        this.towers.forEach((tower) => this.redrawTower(tower));
        this.enemies.forEach((enemy) => this.redrawEnemy(enemy));
        this.obstacles.forEach((obstacle) => this.redrawObstacle(obstacle));
        this.bullets.forEach((bullet) => this.redrawBullet(bullet));
    }

    private resetGame(): void {
        this.phase = "prep";
        this.gold = START_GOLD;
        this.lives = START_LIVES;
        this.kills = 0;
        this.prep = PREP_DURATION;
        this.waveIndex = -1;
        this.spawnQueue = [];
        this.spawnCursor = 0;
        this.spawnTimer = Number.POSITIVE_INFINITY;
        this.selectedKind = TOWER_ORDER[0];
        this.selectedTower = null;
        this.focusedObstacle = null;
        this.closeBuildMenu();
        this.freeBuilds = { pea: 0, cannon: 0, frost: 0, laser: 0, tesla: 0 };
        this.nextEntityId = 1;
        this.paused = false;

        this.bullets.forEach((bullet) => bullet.node.destroy());
        this.enemies.forEach((enemy) => enemy.node.destroy());
        this.towers.forEach((tower) => tower.node.destroy());
        this.obstacles.forEach((obstacle) => obstacle.node.destroy());
        this.bullets = [];
        this.enemies = [];
        this.towers = [];
        this.obstacles = [];

        this.slots.forEach((slot) => {
            slot.tower = null;
            slot.obstacle = null;
        });

        this.spawnObstacles();
        this.noticeLabel.string = "Bottle Turrets hold the start, Prism Towers crack armor, and Arc Coils love clustered enemies.";
        this.resultLabel.string = "";
        this.resultDetailLabel.string = "";
        this.resultOverlay.active = false;
        this.rangePreview.node.active = false;
        this.playSfx("wave", 0.45, 0);
        this.refreshHud();
    }

    private spawnObstacles(): void {
        for (const definition of OBSTACLE_DEFINITIONS) {
            const slot = this.slots.get(cellKey(definition.cell));
            if (!slot) {
                continue;
            }

            const node = this.makeNode(`obstacle-${slot.key}`, this.effectsRoot, slot.node.position.x, slot.node.position.y, 60, 60);
            const hpBg = this.makeNode(`obstacle-hpbg-${slot.key}`, node, 0, 32, 38, 5).addComponent(Graphics);
            this.rect(hpBg, 38, 5, new Color(24, 31, 45, 170));
            const obstacle: Obstacle = {
                id: this.nextEntityId++,
                key: slot.key,
                node,
                g: node.addComponent(Graphics),
                sprite: this.makeSprite(node, "art", 0, 0, 54, 54),
                bar: this.makeNode(`obstacle-hp-${slot.key}`, node, 0, 32, 38, 5).addComponent(Graphics),
                pos: slot.node.position.clone(),
                hp: definition.hp,
                max: definition.hp,
                reward: definition.reward,
                radius: 28,
                alive: true,
                slot,
                label: definition.label,
                dropMode: definition.dropMode,
                towerKind: definition.towerKind,
                artKey: definition.artKey,
            };

            slot.obstacle = obstacle;
            this.obstacles.push(obstacle);
            this.redrawObstacle(obstacle);
        }
    }

    private updateWave(dt: number): void {
        if (this.phase === "prep") {
            this.prep = Math.max(0, this.prep - dt);
            if (this.prep <= 0) {
                this.beginWave();
            }
            return;
        }

        if (this.phase !== "battle" || this.spawnCursor >= this.spawnQueue.length) {
            return;
        }

        this.spawnTimer -= dt;
        while (this.spawnCursor < this.spawnQueue.length && this.spawnTimer <= 0) {
            const plan = this.spawnQueue[this.spawnCursor];
            this.spawnEnemy(plan.enemy);
            this.spawnCursor += 1;
            if (this.spawnCursor < this.spawnQueue.length) {
                this.spawnTimer += this.spawnQueue[this.spawnCursor].delay;
            } else {
                this.spawnTimer = Number.POSITIVE_INFINITY;
            }
        }
    }

    private beginWave(): void {
        if (this.waveIndex + 1 >= WAVE_DEFINITIONS.length) {
            return;
        }

        this.phase = "battle";
        this.waveIndex += 1;
        this.spawnQueue = this.buildSpawnQueue(WAVE_DEFINITIONS[this.waveIndex]);
        this.spawnCursor = 0;
        this.spawnTimer = this.spawnQueue.length > 0 ? this.spawnQueue[0].delay : Number.POSITIVE_INFINITY;
        this.noticeLabel.string = `Wave ${this.waveIndex + 1} started: ${WAVE_DEFINITIONS[this.waveIndex].name}.`;
        this.playSfx("wave", 0.55);
    }

    private buildSpawnQueue(wave: WaveDefinition): SpawnPlan[] {
        const plans: SpawnPlan[] = [];
        wave.entries.forEach((entry, entryIndex) => {
            for (let index = 0; index < entry.count; index++) {
                plans.push({
                    enemy: entry.enemy,
                    delay: index === 0
                        ? (entry.leadDelay ?? (entryIndex === 0 ? 0.35 : 0.9))
                        : entry.interval,
                });
            }
        });
        return plans;
    }

    private updateEnemies(dt: number): void {
        for (const enemy of this.enemies) {
            if (!enemy.alive) {
                continue;
            }

            if (enemy.slowTimer > 0) {
                enemy.slowTimer -= dt;
                if (enemy.slowTimer <= 0) {
                    enemy.slow = 1;
                    this.redrawEnemy(enemy);
                }
            }

            if (enemy.healPower > 0 && enemy.healInterval > 0) {
                enemy.healTimer -= dt;
                if (enemy.healTimer <= 0) {
                    enemy.healTimer += enemy.healInterval;
                    this.pulseHeal(enemy);
                }
            }

            let move = enemy.speed * enemy.slow * dt;
            while (move > 0 && enemy.alive) {
                const next = this.path[enemy.idx + 1];
                if (!next) {
                    this.leakEnemy(enemy);
                    break;
                }

                const dx = next.x - enemy.pos.x;
                const dy = next.y - enemy.pos.y;
                const distance = Math.hypot(dx, dy);
                if (distance <= move) {
                    enemy.pos.set(next);
                    enemy.idx += 1;
                    enemy.travel += distance;
                    enemy.node.setPosition(enemy.pos);
                    move -= distance;
                } else {
                    const ratio = move / distance;
                    enemy.pos.x += dx * ratio;
                    enemy.pos.y += dy * ratio;
                    enemy.travel += move;
                    enemy.node.setPosition(enemy.pos);
                    move = 0;
                }
            }
        }
    }

    private updateTowers(dt: number): void {
        for (const tower of this.towers) {
            tower.cooldown -= dt;
            if (tower.cooldown > 0) {
                continue;
            }

            const target = this.pickTarget(tower);
            if (!target) {
                tower.cooldown = 0;
                continue;
            }

            tower.cooldown = tower.stats.interval;
            this.spawnBullet(tower, target);
            this.pulse(tower.node, 1.08);
            this.playSfx(TOWER_DEFINITIONS[tower.kind].shotSfx, 0.2, 0.06);
        }
    }

    private pickTarget(tower: Tower): Target | null {
        const towerPos = tower.node.position;
        const mode = TOWER_DEFINITIONS[tower.kind].targetMode ?? "front";
        let bestEnemy: Enemy | null = null;
        let bestTravel = -1;
        let bestHp = -1;
        let bestDistance = Number.POSITIVE_INFINITY;

        for (const enemy of this.enemies) {
            const distance = Vec3.distance(towerPos, enemy.pos);
            if (!enemy.alive || distance > tower.stats.range) {
                continue;
            }

            if (mode === "strongest") {
                if (enemy.hp > bestHp || (enemy.hp === bestHp && enemy.travel > bestTravel)) {
                    bestHp = enemy.hp;
                    bestTravel = enemy.travel;
                    bestEnemy = enemy;
                }
                continue;
            }

            if (mode === "nearest") {
                if (distance < bestDistance || (distance === bestDistance && enemy.travel > bestTravel)) {
                    bestDistance = distance;
                    bestTravel = enemy.travel;
                    bestEnemy = enemy;
                }
                continue;
            }

            if (enemy.travel > bestTravel) {
                bestTravel = enemy.travel;
                bestEnemy = enemy;
            }
        }

        if (bestEnemy) {
            return bestEnemy;
        }

        let obstacleTarget: Obstacle | null = null;
        let obstacleDistance = Number.POSITIVE_INFINITY;
        for (const obstacle of this.obstacles) {
            if (!obstacle.alive || Vec3.distance(towerPos, obstacle.pos) > tower.stats.range) {
                continue;
            }
            const distance = Vec3.distance(towerPos, obstacle.pos);
            if (distance < obstacleDistance) {
                obstacleDistance = distance;
                obstacleTarget = obstacle;
            }
        }

        return obstacleTarget;
    }

    private spawnBullet(tower: Tower, target: Target): void {
        const node = this.makeNode(`bullet-${this.nextEntityId}`, this.bulletsRoot, tower.node.position.x, tower.node.position.y, 20, 20);
        const bullet: Bullet = {
            id: this.nextEntityId++,
            kind: tower.kind,
            node,
            g: node.addComponent(Graphics),
            sprite: this.makeSprite(node, "art", 0, 0, 20, 20),
            pos: tower.node.position.clone(),
            target,
            speed: tower.stats.speed,
            damage: tower.stats.damage,
            splash: tower.stats.splash,
            slow: tower.stats.slow,
            slowTime: tower.stats.slowTime,
            armorPierce: tower.stats.armorPierce,
            chainCount: tower.stats.chainCount,
            chainRange: tower.stats.chainRange,
            alive: true,
            tint: cloneColor(TOWER_DEFINITIONS[tower.kind].primaryColor),
        };

        this.redrawBullet(bullet);
        this.bullets.push(bullet);
    }

    private updateBullets(dt: number): void {
        for (const bullet of this.bullets) {
            if (!bullet.alive) {
                continue;
            }

            const target = bullet.target;
            if (!target || !target.alive) {
                bullet.alive = false;
                bullet.node.destroy();
                continue;
            }

            const dx = target.pos.x - bullet.pos.x;
            const dy = target.pos.y - bullet.pos.y;
            const distance = Math.hypot(dx, dy);
            const step = bullet.speed * dt;
            if (distance <= step || distance <= target.radius + 6) {
                this.resolveBulletHit(bullet, target);
                bullet.alive = false;
                bullet.node.destroy();
                continue;
            }

            const ratio = step / distance;
            bullet.pos.x += dx * ratio;
            bullet.pos.y += dy * ratio;
            bullet.node.setPosition(bullet.pos);
        }
    }

    private resolveBulletHit(bullet: Bullet, target: Target): void {
        if (this.isObstacle(target)) {
            this.damageObstacle(target, bullet.damage);
            this.spawnImpact(target.pos, TOWER_DEFINITIONS[bullet.kind].impactArt, bullet.kind === "cannon" ? 1.15 : 0.9, bullet.tint);
            return;
        }

        if (bullet.splash > 0) {
            for (const enemy of this.enemies) {
                if (enemy.alive && Vec3.distance(enemy.pos, target.pos) <= bullet.splash) {
                    this.hitEnemy(enemy, bullet.damage, bullet.slow, bullet.slowTime, bullet.armorPierce);
                }
            }
        } else {
            this.hitEnemy(target, bullet.damage, bullet.slow, bullet.slowTime, bullet.armorPierce);
        }

        if (bullet.chainCount > 0) {
            let previous = target;
            const chainTargets = this.buildChainTargets(target, bullet.chainCount, bullet.chainRange);
            chainTargets.forEach((enemy, index) => {
                const factor = Math.max(0.55, 0.82 - index * 0.12);
                this.spawnArc(previous.pos, enemy.pos, bullet.tint);
                this.hitEnemy(
                    enemy,
                    Math.round(bullet.damage * factor),
                    bullet.slow * 0.5,
                    Math.max(0.6, bullet.slowTime * 0.65),
                    bullet.armorPierce + 4,
                );
                previous = enemy;
            });
        }

        this.spawnImpact(target.pos, TOWER_DEFINITIONS[bullet.kind].impactArt, bullet.kind === "cannon" ? 1.25 : 0.9, bullet.tint);
    }

    private cleanupEntities(): void {
        this.enemies = this.enemies.filter((enemy) => enemy.alive);
        this.bullets = this.bullets.filter((bullet) => bullet.alive);
        this.obstacles = this.obstacles.filter((obstacle) => obstacle.alive);
        this.towers = this.towers.filter((tower) => tower.slot.tower === tower);
    }

    private checkWaveEnd(): void {
        if (this.phase !== "battle") {
            return;
        }
        if (this.spawnCursor < this.spawnQueue.length || this.enemies.length > 0) {
            return;
        }
        if (this.waveIndex >= WAVE_DEFINITIONS.length - 1) {
            this.endGame(true);
            return;
        }
        this.phase = "prep";
        this.prep = PREP_DURATION;
        this.noticeLabel.string = WAVE_DEFINITIONS[this.waveIndex + 1].hint;
    }

    private clickSlot(slot: Slot): void {
        if (this.phase === "ended" || this.paused) {
            return;
        }

        if (slot.tower) {
            this.closeBuildMenu();
            this.selectedTower = slot.tower;
            this.focusedObstacle = null;
            this.showRange();
            return;
        }

        if (slot.obstacle) {
            this.closeBuildMenu();
            this.focusedObstacle = slot.obstacle;
            this.selectedTower = null;
            this.noticeLabel.string = `${slot.obstacle.label} blocks this tile. Let towers clear it for bonus loot.`;
            this.showRange();
            return;
        }

        if (this.pendingBuildSlot === slot) {
            this.closeBuildMenu("Build cancelled.");
            return;
        }

        this.openBuildMenu(slot);
        this.selectedTower = null;
        this.focusedObstacle = null;
        this.noticeLabel.string = `Tile ${slot.cell.col + 1}-${slot.cell.row + 1} selected. Pick a tower from the radial menu.`;
        this.playSfx("build", 0.18, 0.06);
        this.showRange();
    }

    private tryBuildTower(slot: Slot, kind: TowerKind): void {
        if (this.paused || this.phase === "ended") {
            return;
        }
        if (slot.tower || slot.obstacle) {
            this.closeBuildMenu();
            this.noticeLabel.string = "That tile is no longer available.";
            return;
        }

        const definition = TOWER_DEFINITIONS[kind];
        const freeBuild = this.freeBuilds[kind] > 0;
        const cost = freeBuild ? 0 : definition.cost;
        if (this.gold < cost) {
            this.noticeLabel.string = `${definition.name} needs ${definition.cost} gold.`;
            this.playSfx("error", 0.6, 0.12);
            return;
        }

        this.selectedKind = kind;
        if (freeBuild) {
            this.freeBuilds[kind] -= 1;
            this.noticeLabel.string = `Dropped crate bonus: built ${definition.name} for free.`;
            this.playSfx("reward", 0.55);
        } else {
            this.gold -= cost;
            this.noticeLabel.string = `${definition.name} deployed.`;
            this.playSfx("build", 0.4);
        }

        this.closeBuildMenu();
        this.createTower(slot, kind, freeBuild);
    }

    private openBuildMenu(slot: Slot): void {
        this.pendingBuildSlot = slot;
        const halfWidth = BOARD_COLS * CELL_SIZE * 0.5;
        const halfHeight = BOARD_ROWS * CELL_SIZE * 0.5;
        const safeX = Math.max(-halfWidth + 126, Math.min(halfWidth - 126, slot.node.position.x));
        const safeY = Math.max(-halfHeight + 126, Math.min(halfHeight - 126, slot.node.position.y));
        this.buildMenuRoot.setPosition(safeX, safeY, 0);
        this.buildMenuRoot.active = true;
        this.refreshBuildMenu();
    }

    private closeBuildMenu(message?: string): void {
        this.pendingBuildSlot = null;
        this.buildMenuRoot.active = false;
        if (message) {
            this.noticeLabel.string = message;
        }
    }

    private refreshBuildMenu(): void {
        if (!this.pendingBuildSlot || this.phase === "ended" || this.paused) {
            this.buildMenuRoot.active = false;
            return;
        }

        this.buildMenuRoot.active = true;
        const slotPos = this.pendingBuildSlot.node.position;
        const menuPos = this.buildMenuRoot.position;
        const pointerX = slotPos.x - menuPos.x;
        const pointerY = slotPos.y - menuPos.y;

        this.buildMenuBackdrop.clear();
        this.circle(this.buildMenuBackdrop, 132, new Color(24, 31, 45, 176), PALETTE.panelEdge, 3);
        if (Math.abs(pointerX) > 2 || Math.abs(pointerY) > 2) {
            this.buildMenuBackdrop.lineWidth = 4;
            this.buildMenuBackdrop.strokeColor = cloneColor(PALETTE.notice);
            this.buildMenuBackdrop.moveTo(0, 0);
            this.buildMenuBackdrop.lineTo(pointerX, pointerY);
            this.buildMenuBackdrop.stroke();
            this.buildMenuBackdrop.fillColor = cloneColor(PALETTE.notice);
            this.buildMenuBackdrop.circle(pointerX, pointerY, 8);
            this.buildMenuBackdrop.fill();
        }

        this.circle(this.buildMenuCore, 40, new Color(55, 70, 92, 235), PALETTE.notice, 3);
        this.buildMenuTitle.string = "Build";
        this.buildMenuHint.string = "Tap center to cancel";
        this.buildOptions.forEach((option) => this.redrawBuildOption(option));
    }

    private createTower(slot: Slot, kind: TowerKind, gifted: boolean): Tower {
        const definition = TOWER_DEFINITIONS[kind];
        const node = this.makeNode(`tower-${this.nextEntityId}`, this.towersRoot, slot.node.position.x, slot.node.position.y, 54, 54);
        const tower: Tower = {
            id: this.nextEntityId++,
            kind,
            level: 1,
            node,
            g: node.addComponent(Graphics),
            sprite: this.makeSprite(node, "art", 0, 0, 56, 56),
            label: this.makeLabel("level", node, "Lv1", 0, 32, 14, PALETTE.lightText, 54, 18),
            slot,
            cooldown: 0.1,
            invested: gifted ? Math.round(definition.cost * 0.85) : definition.cost,
            stats: this.towerStats(kind, 1),
        };

        tower.label.horizontalAlign = HorizontalTextAlignment.CENTER;
        slot.tower = tower;
        this.towers.push(tower);
        this.selectedTower = tower;
        this.focusedObstacle = null;
        this.redrawTower(tower);
        this.showRange();
        return tower;
    }

    private upgradeTower(): void {
        if (this.paused || !this.selectedTower) {
            return;
        }
        if (this.selectedTower.level >= MAX_TOWER_LEVEL) {
            this.noticeLabel.string = "This tower is already max level.";
            this.playSfx("error", 0.55, 0.12);
            return;
        }

        const cost = this.upgradeCost(this.selectedTower);
        if (this.gold < cost) {
            this.noticeLabel.string = "Not enough gold to upgrade.";
            this.playSfx("error", 0.55, 0.12);
            return;
        }

        this.gold -= cost;
        this.selectedTower.level += 1;
        this.selectedTower.invested += cost;
        this.selectedTower.stats = this.towerStats(this.selectedTower.kind, this.selectedTower.level);
        this.selectedTower.label.string = `Lv${this.selectedTower.level}`;
        this.noticeLabel.string = `${TOWER_DEFINITIONS[this.selectedTower.kind].name} upgraded to Lv${this.selectedTower.level}.`;
        this.playSfx("upgrade", 0.5);
        this.redrawTower(this.selectedTower);
        this.showRange();
    }

    private sellTower(): void {
        if (this.paused || !this.selectedTower) {
            return;
        }
        const tower = this.selectedTower;
        const refund = this.sellValue(tower);
        this.gold += refund;
        tower.slot.tower = null;
        tower.node.destroy();
        this.selectedTower = null;
        this.noticeLabel.string = `Tower sold for ${refund} gold.`;
        this.playSfx("sell", 0.45);
        this.showRange();
    }

    private spawnEnemy(kind: EnemyKind, idx = 0, startPos?: Vec3, travel = 0): void {
        const definition = ENEMY_DEFINITIONS[kind];
        const radius = 16 * definition.scale;
        const pos = startPos ? startPos.clone() : this.path[0].clone();
        const node = this.makeNode(`enemy-${this.nextEntityId}`, this.enemiesRoot, pos.x, pos.y, 56, 56);
        const hpBg = this.makeNode(`enemy-hpbg-${this.nextEntityId}`, node, 0, radius + 14, 40, 6).addComponent(Graphics);
        this.rect(hpBg, 40, 6, new Color(24, 31, 45, 170));
        const enemy: Enemy = {
            id: this.nextEntityId++,
            kind,
            node,
            g: node.addComponent(Graphics),
            sprite: this.makeSprite(node, "art", 0, 0, 54, 54),
            bar: this.makeNode(`enemy-hp-${this.nextEntityId}`, node, 0, radius + 14, 40, 6).addComponent(Graphics),
            pos,
            hp: definition.health,
            max: definition.health,
            speed: definition.speed,
            reward: definition.reward,
            radius,
            idx,
            travel,
            alive: true,
            slow: 1,
            slowTimer: 0,
            damage: definition.damage,
            tint: cloneColor(definition.tint),
            armor: definition.armor ?? 0,
            slowResist: definition.slowResist ?? 0,
            healPower: definition.healPower ?? 0,
            healRadius: definition.healRadius ?? 0,
            healInterval: definition.healInterval ?? 0,
            healTimer: definition.healInterval ?? 0,
            splitInto: definition.splitInto,
            splitCount: definition.splitCount ?? 0,
        };

        this.redrawEnemy(enemy);
        this.enemies.push(enemy);
    }

    private towerStats(kind: TowerKind, level: number): Stats {
        const definition = TOWER_DEFINITIONS[kind];
        const extra = level - 1;
        return {
            damage: Math.round(definition.baseDamage * (1 + extra * 0.55)),
            range: Math.round(definition.baseRange + extra * 12),
            interval: Math.max(0.28, definition.baseFireInterval * (1 - extra * 0.08)),
            speed: definition.projectileSpeed + extra * 28,
            splash: (definition.splashRadius ?? 0) + extra * 8,
            slow: definition.slowAmount ?? 0,
            slowTime: (definition.slowDuration ?? 0) + extra * 0.15,
            armorPierce: (definition.baseArmorPierce ?? 0) + extra * 4,
            chainCount: (definition.chainCount ?? 0) + (level >= 3 && definition.chainCount ? 1 : 0),
            chainRange: (definition.chainRange ?? 0) + extra * 10,
        };
    }

    private towerSpecialText(kind: TowerKind, stats: Stats): string {
        if (kind === "cannon") {
            return `Splash ${stats.splash}`;
        }
        if (kind === "frost") {
            return `Slow ${Math.round(stats.slow * 100)}%`;
        }
        if (kind === "laser") {
            return `Pierce ${stats.armorPierce}`;
        }
        if (kind === "tesla") {
            return `Chain ${stats.chainCount + 1}`;
        }
        return `Rate ${(1 / stats.interval).toFixed(1)}/s`;
    }

    private upgradeCost(tower: Tower): number {
        return Math.round(TOWER_DEFINITIONS[tower.kind].cost * (0.85 + tower.level * 0.65));
    }

    private sellValue(tower: Tower): number {
        return Math.round(tower.invested * SELL_RATE);
    }

    private hitEnemy(enemy: Enemy, damage: number, slow: number, slowTime: number, armorPierce = 0): void {
        if (!enemy.alive) {
            return;
        }
        const finalDamage = Math.max(1, Math.round(damage - Math.max(0, enemy.armor - armorPierce)));
        enemy.hp = Math.max(0, enemy.hp - finalDamage);
        if (slow > 0) {
            const appliedSlow = slow * (1 - enemy.slowResist);
            if (appliedSlow > 0.02) {
                enemy.slow = Math.min(enemy.slow, Math.max(0.38, 1 - appliedSlow));
            }
            enemy.slowTimer = Math.max(enemy.slowTimer, slowTime);
        }
        this.drawHpBar(enemy.bar, enemy.hp / enemy.max, 40);
        if (enemy.hp <= 0) {
            enemy.alive = false;
            enemy.node.destroy();
            this.gold += enemy.reward;
            this.kills += 1;
            this.spawnSplitters(enemy);
            if (this.kills % 4 === 0) {
                this.playSfx("reward", 0.25, 0.08);
            }
            return;
        }
        this.redrawEnemy(enemy);
    }

    private pulseHeal(source: Enemy): void {
        let healedAny = false;
        for (const enemy of this.enemies) {
            if (!enemy.alive || Vec3.distance(enemy.pos, source.pos) > source.healRadius || enemy.hp >= enemy.max) {
                continue;
            }

            enemy.hp = Math.min(enemy.max, enemy.hp + source.healPower);
            this.drawHpBar(enemy.bar, enemy.hp / enemy.max, 40);
            this.redrawEnemy(enemy);
            healedAny = true;
        }

        if (!healedAny) {
            return;
        }

        this.spawnImpact(source.pos, "impact_small", 0.9, PALETTE.success);
        this.pulse(source.node, 1.08);
    }

    private spawnSplitters(enemy: Enemy): void {
        if (!enemy.splitInto || enemy.splitCount <= 0) {
            return;
        }

        for (let index = 0; index < enemy.splitCount; index++) {
            const angle = (Math.PI * 2 * index) / enemy.splitCount;
            const offset = 12;
            const childPos = new Vec3(
                enemy.pos.x + Math.cos(angle) * offset,
                enemy.pos.y + Math.sin(angle) * offset,
                0,
            );
            this.spawnEnemy(enemy.splitInto, enemy.idx, childPos, enemy.travel);
        }

        this.spawnImpact(enemy.pos, "impact_small", 1.1, new Color(236, 188, 255, 255));
    }

    private damageObstacle(obstacle: Obstacle, damage: number): void {
        if (!obstacle.alive) {
            return;
        }
        obstacle.hp = Math.max(0, obstacle.hp - damage);
        this.drawHpBar(obstacle.bar, obstacle.hp / obstacle.max, 38);
        if (obstacle.hp > 0) {
            this.redrawObstacle(obstacle);
            return;
        }

        obstacle.alive = false;
        obstacle.slot.obstacle = null;
        obstacle.node.destroy();
        this.gold += obstacle.reward;
        this.playSfx("clear", 0.5, 0.08);
        this.noticeLabel.string = `${obstacle.label} cleared for ${obstacle.reward} gold.`;

        if (obstacle.dropMode) {
            const towerKind = obstacle.towerKind ?? this.randomTowerKind();
            if (obstacle.dropMode === "freeBuild") {
                this.freeBuilds[towerKind] += 1;
                this.noticeLabel.string = `${obstacle.label} dropped a free ${TOWER_DEFINITIONS[towerKind].name}.`;
                this.playSfx("reward", 0.55, 0.05);
            } else if (!obstacle.slot.tower) {
                this.createTower(obstacle.slot, towerKind, true);
                this.noticeLabel.string = `${obstacle.label} revealed a ${TOWER_DEFINITIONS[towerKind].name}.`;
                this.playSfx("reward", 0.55, 0.05);
            }
        }
    }

    private leakEnemy(enemy: Enemy): void {
        enemy.alive = false;
        enemy.node.destroy();
        this.lives = 0;
        this.noticeLabel.string = "An enemy reached the carrot. This run failed immediately.";
        this.pulse(this.effectsRoot.getChildByName("base")!, 1.18);
        this.endGame(false);
    }

    private endGame(victory: boolean): void {
        this.phase = "ended";
        this.closeBuildMenu();
        this.paused = false;
        this.resultLabel.string = victory
            ? "Victory"
            : "Defeat";
        this.resultLabel.color = victory ? PALETTE.success : PALETTE.warning;
        this.resultDetailLabel.string = victory
            ? `Cleared all ${WAVE_DEFINITIONS.length} waves\nKills ${this.kills}  Lives ${this.lives}`
            : `Kills ${this.kills}\nAn enemy reached the carrot.\nRestart this run or exit the game.`;
        this.noticeLabel.string = victory ? "You kept the carrot safe." : "The carrot was overwhelmed. Choose restart or exit.";
        this.resultRetryBtn.label.string = victory ? "Play Again" : "Restart";
        this.resultCloseBtn.label.string = victory ? "Exit" : "Exit";
        this.refreshButton(this.resultRetryBtn, true);
        this.refreshButton(this.resultCloseBtn, true);
        this.resultOverlay.active = true;
        this.playSfx(victory ? "win" : "lose", 0.6, 0);
        this.showRange();
    }

    private closeResultOverlay(): void {
        this.resultOverlay.active = false;
        if (this.phase === "ended") {
            this.noticeLabel.string = "Current run ended. Use the top Restart button to begin a new game.";
        }
    }

    private startEarly(): void {
        if (this.phase !== "prep" || this.paused) {
            return;
        }
        const bonus = this.earlyStartBonus();
        this.gold += bonus;
        this.prep = 0;
        this.noticeLabel.string = `Early start bonus: +${bonus} gold.`;
        this.playSfx("reward", 0.45, 0.08);
    }

    private earlyStartBonus(): number {
        return Math.max(6, Math.ceil(this.prep * 4));
    }

    private togglePause(): void {
        if (this.phase === "ended") {
            return;
        }
        this.paused = !this.paused;
        if (this.paused) {
            this.closeBuildMenu();
        }
        this.noticeLabel.string = this.paused ? "Game paused." : "Game resumed.";
    }

    private refreshHud(): void {
        this.goldLabel.string = `${this.gold}`;
        this.killsLabel.string = `${this.kills}`;
        const waveDisplay = this.phase === "battle" || this.phase === "ended" ? Math.max(1, this.waveIndex + 1) : Math.max(1, this.waveIndex + 2);
        const waveName = this.phase === "battle" && this.waveIndex >= 0
            ? WAVE_DEFINITIONS[this.waveIndex].name
            : (this.waveIndex + 1 < WAVE_DEFINITIONS.length ? WAVE_DEFINITIONS[this.waveIndex + 1].name : "Completed");
        const prepText = this.phase === "prep" ? `  Prep ${this.prep.toFixed(1)}s` : "";
        this.waveLabel.string = `${Math.min(waveDisplay, WAVE_DEFINITIONS.length)}/${WAVE_DEFINITIONS.length}`;
        this.livesLabel.string = this.phase === "ended"
            ? "Ended"
            : (this.paused ? "Paused" : (this.phase === "battle" ? "Battle" : `Prep ${this.prep.toFixed(0)}s`));

        if (this.selectedTower) {
            const definition = TOWER_DEFINITIONS[this.selectedTower.kind];
            const upgrade = this.selectedTower.level >= MAX_TOWER_LEVEL ? "MAX" : `${this.upgradeCost(this.selectedTower)}G`;
            this.infoLabel.string = `${definition.name} Lv${this.selectedTower.level}  DMG ${this.selectedTower.stats.damage}  RNG ${this.selectedTower.stats.range}  ${this.towerSpecialText(this.selectedTower.kind, this.selectedTower.stats)}  Upgrade ${upgrade}  Sell ${this.sellValue(this.selectedTower)}`;
        } else if (this.pendingBuildSlot) {
            this.infoLabel.string = `Selected tile ${this.pendingBuildSlot.cell.col + 1}-${this.pendingBuildSlot.cell.row + 1}. Choose a tower from the floating build wheel.`;
        } else if (this.focusedObstacle) {
            this.infoLabel.string = `${this.focusedObstacle.label}  HP ${this.focusedObstacle.hp}/${this.focusedObstacle.max}  Reward ${this.focusedObstacle.reward}G  Towers clear obstacles when no enemies are in range.`;
        } else {
            const definition = TOWER_DEFINITIONS[this.selectedKind];
            const freeText = this.freeBuilds[this.selectedKind] > 0 ? `  FREE x${this.freeBuilds[this.selectedKind]}` : "";
            this.infoLabel.string = `${definition.name}: ${definition.description}  ${this.towerSpecialText(this.selectedKind, this.towerStats(this.selectedKind, 1))}${freeText}  Next wave: ${waveName}`;
        }

        this.upgradeBtn.label.string = this.selectedTower ? (this.selectedTower.level >= MAX_TOWER_LEVEL ? "Maxed" : `Upgrade ${this.upgradeCost(this.selectedTower)}`) : "Upgrade";
        this.sellBtn.label.string = this.selectedTower ? `Sell ${this.sellValue(this.selectedTower)}` : "Sell";
        this.waveBtn.label.string = this.phase === "prep" ? `Rush +${this.earlyStartBonus()}` : (this.phase === "battle" ? "Battling" : "Finished");
        this.pauseBtn.label.string = this.paused ? "Resume" : "Pause";

        const canManage = !this.paused && this.phase !== "ended";
        this.refreshButton(this.upgradeBtn, canManage && !!this.selectedTower && this.selectedTower.level < MAX_TOWER_LEVEL && this.gold >= this.upgradeCost(this.selectedTower));
        this.refreshButton(this.sellBtn, canManage && !!this.selectedTower);
        this.refreshButton(this.waveBtn, !this.paused && this.phase === "prep" && this.waveIndex + 1 < WAVE_DEFINITIONS.length);
        this.refreshButton(this.restartBtn, true);
        this.refreshButton(this.pauseBtn, this.phase !== "ended");
        this.refreshButton(this.topRestartBtn, true);

        this.cards.forEach((card) => this.redrawCard(card));
        this.slots.forEach((slot) => this.redrawSlot(slot));
        this.refreshBuildMenu();
        this.showRange();
    }

    private redrawSlot(slot: Slot): void {
        const selected = this.selectedTower?.slot === slot;
        const pending = this.pendingBuildSlot === slot;
        const blocked = !!slot.obstacle;
        const affordable = TOWER_ORDER.some((kind) => this.gold >= TOWER_DEFINITIONS[kind].cost || this.freeBuilds[kind] > 0);
        const fill = slot.tower
            ? new Color(77, 96, 65, 150)
            : blocked
                ? new Color(120, 78, 61, 120)
                : (affordable ? PALETTE.buildSlot : PALETTE.buildSlotDim);
        const stroke = pending ? PALETTE.wave : (selected ? PALETTE.notice : new Color(90, 122, 72, 255));
        this.rect(slot.g, CELL_SIZE - 10, CELL_SIZE - 10, fill, stroke, pending || selected ? 4 : 2);
        slot.marker.clear();
        if (!slot.tower && !blocked) {
            slot.marker.lineWidth = 4;
            slot.marker.strokeColor = pending
                ? cloneColor(PALETTE.wave)
                : affordable
                    ? cloneColor(TOWER_DEFINITIONS[this.selectedKind].primaryColor)
                    : new Color(170, 170, 170, 140);
            slot.marker.moveTo(-8, 0);
            slot.marker.lineTo(8, 0);
            slot.marker.moveTo(0, -8);
            slot.marker.lineTo(0, 8);
            slot.marker.stroke();
        }
    }

    private redrawCard(card: CardView): void {
        const definition = TOWER_DEFINITIONS[card.kind];
        const active = this.selectedKind === card.kind;
        const freeBuild = this.freeBuilds[card.kind] > 0;
        const affordable = this.gold >= definition.cost || freeBuild;
        const fill = affordable ? definition.primaryColor : new Color(94, 102, 110, 255);

        this.rect(card.g, card.w, card.h, active ? fill : new Color(fill.r, fill.g, fill.b, 180), active ? PALETTE.notice : definition.accentColor, active ? 4 : 2);
        card.name.color = active ? PALETTE.darkText : PALETTE.lightText;
        card.cost.color = freeBuild ? PALETTE.success : (affordable ? PALETTE.gold : PALETTE.warning);
        card.desc.color = active ? PALETTE.darkText : PALETTE.lightText;
        card.cost.string = freeBuild ? `FREE x${this.freeBuilds[card.kind]}` : `${definition.cost}G`;
        this.applyArt(card.icon, definition.artKey, 40, 40, definition.artTint);
    }

    private redrawTower(tower: Tower): void {
        const definition = TOWER_DEFINITIONS[tower.kind];
        tower.g.clear();
        tower.g.fillColor = new Color(0, 0, 0, 80);
        tower.g.ellipse(0, -18, 20, 8);
        tower.g.fill();
        const hasSprite = this.applyArt(tower.sprite, definition.artKey, 48 + tower.level * 4, 48 + tower.level * 4, definition.artTint);
        tower.sprite.node.setPosition(0, 4, 0);
        if (hasSprite) {
            tower.g.fillColor = new Color(255, 255, 255, 30);
            tower.g.circle(0, -4, 12 + tower.level);
            tower.g.fill();
            return;
        }

        tower.g.fillColor = cloneColor(definition.primaryColor);
        tower.g.strokeColor = cloneColor(definition.accentColor);
        tower.g.lineWidth = 3;
        if (tower.kind === "pea") {
            tower.g.circle(0, 0, 15 + tower.level);
            tower.g.fill();
            tower.g.circle(9, 0, 5);
            tower.g.stroke();
        } else if (tower.kind === "cannon") {
            tower.g.rect(-16, -16, 32, 32);
            tower.g.fill();
            tower.g.fillColor = cloneColor(definition.accentColor);
            tower.g.rect(6, -4, 16, 8);
            tower.g.fill();
        } else if (tower.kind === "frost") {
            tower.g.moveTo(0, 20);
            tower.g.lineTo(20, 0);
            tower.g.lineTo(0, -20);
            tower.g.lineTo(-20, 0);
            tower.g.close();
            tower.g.fill();
        } else if (tower.kind === "laser") {
            tower.g.moveTo(-18, 0);
            tower.g.lineTo(0, 18);
            tower.g.lineTo(18, 0);
            tower.g.lineTo(0, -18);
            tower.g.close();
            tower.g.fill();
            tower.g.stroke();
            tower.g.fillColor = cloneColor(definition.accentColor);
            tower.g.rect(2, -4, 18, 8);
            tower.g.fill();
        } else {
            tower.g.circle(0, 0, 14 + tower.level);
            tower.g.fill();
            tower.g.stroke();
            tower.g.strokeColor = cloneColor(definition.accentColor);
            tower.g.lineWidth = 4;
            tower.g.moveTo(-16, -4);
            tower.g.lineTo(-2, 10);
            tower.g.lineTo(10, -12);
            tower.g.lineTo(18, 2);
            tower.g.stroke();
        }
    }

    private redrawEnemy(enemy: Enemy): void {
        enemy.g.clear();
        enemy.g.fillColor = new Color(0, 0, 0, 78);
        enemy.g.ellipse(0, -18, 18, 8);
        enemy.g.fill();
        const tint = enemy.slow < 1 ? new Color(168, 222, 255, 255) : enemy.tint;
        const hasSprite = this.applyArt(enemy.sprite, ENEMY_DEFINITIONS[enemy.kind].artKey, 42 * ENEMY_DEFINITIONS[enemy.kind].scale, 42 * ENEMY_DEFINITIONS[enemy.kind].scale, tint);
        enemy.sprite.node.setPosition(0, 0, 0);
        if (!hasSprite) {
            enemy.g.fillColor = new Color(enemy.tint.r, enemy.tint.g, enemy.tint.b, 255);
            enemy.g.strokeColor = new Color(72, 52, 48, 160);
            enemy.g.lineWidth = 3;
            enemy.g.circle(0, 0, enemy.radius);
            enemy.g.fill();
            enemy.g.circle(0, 0, enemy.radius);
            enemy.g.stroke();
        }
        this.drawHpBar(enemy.bar, enemy.hp / enemy.max, 40);
    }

    private redrawObstacle(obstacle: Obstacle): void {
        obstacle.g.clear();
        obstacle.g.fillColor = new Color(0, 0, 0, 72);
        obstacle.g.ellipse(0, -18, 20, 8);
        obstacle.g.fill();
        const hasSprite = this.applyArt(obstacle.sprite, obstacle.artKey, 52, 52);
        obstacle.sprite.node.setPosition(0, 2, 0);
        if (!hasSprite) {
            obstacle.g.fillColor = new Color(152, 164, 182, 255);
            obstacle.g.rect(-16, -16, 32, 32);
            obstacle.g.fill();
        }
        this.drawHpBar(obstacle.bar, obstacle.hp / obstacle.max, 38);
    }

    private redrawBullet(bullet: Bullet): void {
        bullet.g.clear();
        const definition = TOWER_DEFINITIONS[bullet.kind];
        const size = bullet.kind === "cannon" ? 18 : 16;
        const hasSprite = this.applyArt(bullet.sprite, definition.projectileArt, size, size, bullet.tint);
        bullet.sprite.node.setPosition(0, 0, 0);
        if (!hasSprite) {
            this.circle(bullet.g, bullet.kind === "cannon" ? 8 : 6, bullet.tint);
        }
    }

    private drawHpBar(graphics: Graphics, ratio: number, width: number): void {
        graphics.clear();
        const actual = Math.max(0, width * ratio);
        if (actual <= 0) {
            return;
        }
        const fill = ratio > 0.55 ? PALETTE.success : (ratio > 0.28 ? PALETTE.notice : PALETTE.warning);
        graphics.fillColor = cloneColor(fill);
        graphics.rect(-width / 2, -3, actual, 6);
        graphics.fill();
    }

    private showRange(): void {
        this.rangePreview.clear();
        this.rangePreview.node.active = !!this.selectedTower;
        if (!this.selectedTower) {
            return;
        }
        this.rangePreview.node.setPosition(this.selectedTower.node.position);
        this.circle(this.rangePreview, this.selectedTower.stats.range, new Color(255, 255, 255, 18), PALETTE.range, 2);
    }

    private buildChainTargets(origin: Enemy, count: number, range: number): Enemy[] {
        const chained: Enemy[] = [];
        const visited = new Set<number>([origin.id]);
        let current = origin;

        while (chained.length < count) {
            let next: Enemy | null = null;
            let bestDistance = Number.POSITIVE_INFINITY;

            for (const enemy of this.enemies) {
                if (!enemy.alive || visited.has(enemy.id)) {
                    continue;
                }
                const distance = Vec3.distance(current.pos, enemy.pos);
                if (distance > range || distance >= bestDistance) {
                    continue;
                }
                bestDistance = distance;
                next = enemy;
            }

            if (!next) {
                break;
            }

            visited.add(next.id);
            chained.push(next);
            current = next;
        }

        return chained;
    }

    private spawnArc(from: Vec3, to: Vec3, tint: Color): void {
        const node = this.makeNode(`arc-${this.nextEntityId++}`, this.effectsRoot, 0, 0, 1, 1);
        const g = node.addComponent(Graphics);
        g.lineWidth = 3;
        g.strokeColor = cloneColor(tint);
        g.moveTo(from.x, from.y);
        g.lineTo((from.x + to.x) * 0.5 + 6, (from.y + to.y) * 0.5 + 10);
        g.lineTo(to.x, to.y);
        g.stroke();
        tween(node)
            .delay(0.08)
            .call(() => {
                node.destroy();
            })
            .start();
    }

    private spawnImpact(position: Vec3, artKey: ArtKey, scale: number, tint: Color): void {
        const node = this.makeNode(`impact-${this.nextEntityId}`, this.effectsRoot, position.x, position.y, 36, 36);
        const g = node.addComponent(Graphics);
        const sprite = this.makeSprite(node, "art", 0, 0, 26, 26);
        const hasSprite = this.applyArt(sprite, artKey, 26 * scale, 26 * scale, tint);
        if (!hasSprite) {
            this.circle(g, 12 * scale, new Color(tint.r, tint.g, tint.b, 80), tint, 2);
        }
        tween(node)
            .to(0.16, { scale: v3(1.2, 1.2, 1) })
            .call(() => {
                node.destroy();
            })
            .start();
    }

    private makeBuildOption(parent: Node, x: number, y: number, kind: TowerKind): BuildOptionView {
        const node = this.makeNode(`build-option-${kind}`, parent, x, y, 88, 88);
        const option: BuildOptionView = {
            node,
            g: node.addComponent(Graphics),
            icon: this.makeSprite(node, "icon", 0, 10, 34, 34),
            name: this.makeLabel(`name-${kind}`, node, this.shortTowerName(kind), 0, 32, 12, PALETTE.lightText, 78, 14),
            cost: this.makeLabel(`cost-${kind}`, node, "", 0, -26, 12, PALETTE.gold, 78, 14),
            kind,
        };

        option.name.horizontalAlign = HorizontalTextAlignment.CENTER;
        option.cost.horizontalAlign = HorizontalTextAlignment.CENTER;
        node.on(Node.EventType.TOUCH_END, () => {
            if (!this.pendingBuildSlot) {
                return;
            }
            this.tryBuildTower(this.pendingBuildSlot, kind);
        }, this);

        this.redrawBuildOption(option);
        return option;
    }

    private redrawBuildOption(option: BuildOptionView): void {
        const definition = TOWER_DEFINITIONS[option.kind];
        const freeBuild = this.freeBuilds[option.kind] > 0;
        const affordable = this.gold >= definition.cost || freeBuild;
        const active = this.selectedKind === option.kind;
        const fill = affordable ? definition.primaryColor : new Color(92, 98, 106, 255);
        const stroke = freeBuild ? PALETTE.success : (active ? PALETTE.notice : definition.accentColor);

        this.circle(option.g, 38, active ? fill : new Color(fill.r, fill.g, fill.b, 210), stroke, active || freeBuild ? 4 : 3);
        this.applyArt(option.icon, definition.artKey, 32, 32, definition.artTint);
        option.name.string = this.shortTowerName(option.kind);
        option.name.color = active ? PALETTE.darkText : PALETTE.lightText;
        option.cost.string = freeBuild ? `FREE x${this.freeBuilds[option.kind]}` : `${definition.cost}G`;
        option.cost.color = freeBuild ? PALETTE.success : (affordable ? PALETTE.gold : PALETTE.warning);
    }

    private shortTowerName(kind: TowerKind): string {
        if (kind === "pea") {
            return "Bottle";
        }
        if (kind === "cannon") {
            return "Bomb";
        }
        if (kind === "frost") {
            return "Ice";
        }
        if (kind === "laser") {
            return "Prism";
        }
        return "Arc";
    }

    private makeCard(parent: Node, x: number, y: number, kind: TowerKind): CardView {
        const definition = TOWER_DEFINITIONS[kind];
        const width = 146;
        const height = 72;
        const node = this.makeNode(`card-${kind}`, parent, x, y, width, height);
        const card: CardView = {
            node,
            g: node.addComponent(Graphics),
            icon: this.makeSprite(node, "icon", -45, 0, 40, 40),
            name: this.makeLabel(`name-${kind}`, node, definition.name, 18, 20, 17, PALETTE.lightText, 100, 20),
            cost: this.makeLabel(`cost-${kind}`, node, `${definition.cost}G`, 18, 2, 15, PALETTE.gold, 100, 18),
            desc: this.makeLabel(`desc-${kind}`, node, definition.description, 18, -18, 12, PALETTE.lightText, 106, 26),
            kind,
            w: width,
            h: height,
        };

        card.name.horizontalAlign = HorizontalTextAlignment.CENTER;
        card.cost.horizontalAlign = HorizontalTextAlignment.CENTER;
        card.desc.horizontalAlign = HorizontalTextAlignment.CENTER;
        card.desc.lineHeight = 14;
        node.on(Node.EventType.TOUCH_END, () => {
            this.selectedKind = kind;
            if (this.pendingBuildSlot) {
                this.tryBuildTower(this.pendingBuildSlot, kind);
                return;
            }
            this.selectedTower = null;
            this.focusedObstacle = null;
            this.noticeLabel.string = `${definition.name} selected.`;
            this.playSfx("build", 0.25, 0.05);
            this.showRange();
        }, this);

        this.redrawCard(card);
        return card;
    }

    private makeButton(parent: Node, x: number, y: number, w: number, h: number, text: string, color: Color, action: () => void): ButtonView {
        const node = this.makeNode(`button-${text}`, parent, x, y, w, h);
        const button: ButtonView = {
            node,
            g: node.addComponent(Graphics),
            label: this.makeLabel(`label-${text}`, node, text, 0, 0, 20, PALETTE.lightText, w - 10, h - 4),
            w,
            h,
            color: cloneColor(color),
            enabled: true,
        };

        button.label.horizontalAlign = HorizontalTextAlignment.CENTER;
        button.label.verticalAlign = VerticalTextAlignment.CENTER;
        node.on(Node.EventType.TOUCH_END, () => {
            if (button.enabled) {
                action();
            }
        }, this);
        this.refreshButton(button, true);
        return button;
    }

    private refreshButton(button: ButtonView, enabled: boolean): void {
        button.enabled = enabled;
        this.rect(button.g, button.w, button.h, enabled ? button.color : PALETTE.buttonDim, enabled ? PALETTE.notice : new Color(139, 146, 155, 180), enabled ? 3 : 2);
        button.label.color = enabled ? PALETTE.lightText : new Color(214, 214, 214, 200);
    }

    private makeNode(name: string, parent: Node, x: number, y: number, width: number, height: number): Node {
        const node = new Node(name);
        node.layer = this.uiLayer;
        parent.addChild(node);
        node.setPosition(x, y, 0);
        node.addComponent(UITransform).setContentSize(width, height);
        return node;
    }

    private makeLabel(name: string, parent: Node, text: string, x: number, y: number, size: number, color: Color, width: number, height: number): Label {
        const node = this.makeNode(name, parent, x, y, width, height);
        const label = node.addComponent(Label);
        label.string = text;
        label.fontSize = size;
        label.lineHeight = size + 4;
        label.color = cloneColor(color);
        label.horizontalAlign = HorizontalTextAlignment.LEFT;
        label.verticalAlign = VerticalTextAlignment.CENTER;
        return label;
    }

    private makeStatBox(parent: Node, name: string, x: number, y: number, title: string, accent: Color): Label {
        const box = this.makeNode(`${name}-box`, parent, x, y, 132, 38);
        this.rect(box.addComponent(Graphics), 132, 38, new Color(28, 39, 54, 215), accent, 2);
        const titleLabel = this.makeLabel(`${name}-title`, box, title, -30, 0, 14, PALETTE.lightText, 56, 18);
        titleLabel.horizontalAlign = HorizontalTextAlignment.CENTER;
        const value = this.makeLabel(`${name}-value`, box, "--", 26, 0, 18, accent, 66, 22);
        value.horizontalAlign = HorizontalTextAlignment.CENTER;
        return value;
    }

    private makeSprite(parent: Node, name: string, x: number, y: number, width: number, height: number): Sprite {
        const node = this.makeNode(name, parent, x, y, width, height);
        return node.addComponent(Sprite);
    }

    private applyArt(sprite: Sprite, artKey: ArtKey, width: number, height: number, tint?: Color): boolean {
        const frame = this.spriteFrames.get(artKey);
        if (!frame) {
            sprite.node.active = false;
            return false;
        }
        sprite.node.active = true;
        sprite.spriteFrame = frame;
        sprite.color = tint ? cloneColor(tint) : new Color(255, 255, 255, 255);
        sprite.node.getComponent(UITransform)!.setContentSize(width, height);
        return true;
    }

    private playSfx(key: string, volume: number, minGap = 0.08): void {
        const clip = this.audioClips.get(key);
        if (!clip) {
            return;
        }
        const last = this.sfxStamps.get(key) ?? -999;
        if (this.elapsed - last < minGap) {
            return;
        }
        this.sfxStamps.set(key, this.elapsed);
        this.audioSource.playOneShot(clip, volume);
    }

    private pulse(node: Node, scale = 1.1): void {
        Tween.stopAllByTarget(node);
        node.setScale(1, 1, 1);
        tween(node)
            .to(0.08, { scale: v3(scale, scale, 1) })
            .to(0.08, { scale: v3(1, 1, 1) })
            .start();
    }

    private grid(col: number, row: number): Vec3 {
        return new Vec3((col - (BOARD_COLS - 1) / 2) * CELL_SIZE, ((BOARD_ROWS - 1) / 2 - row) * CELL_SIZE, 0);
    }

    private rect(graphics: Graphics, width: number, height: number, fill: Color, stroke?: Color, lineWidth = 0): void {
        graphics.clear();
        graphics.fillColor = cloneColor(fill);
        graphics.rect(-width / 2, -height / 2, width, height);
        graphics.fill();
        if (stroke) {
            graphics.lineWidth = lineWidth;
            graphics.strokeColor = cloneColor(stroke);
            graphics.rect(-width / 2, -height / 2, width, height);
            graphics.stroke();
        }
    }

    private circle(graphics: Graphics, radius: number, fill: Color, stroke?: Color, lineWidth = 0): void {
        graphics.clear();
        graphics.fillColor = cloneColor(fill);
        graphics.circle(0, 0, radius);
        graphics.fill();
        if (stroke) {
            graphics.lineWidth = lineWidth;
            graphics.strokeColor = cloneColor(stroke);
            graphics.circle(0, 0, radius);
            graphics.stroke();
        }
    }

    private randomTowerKind(): TowerKind {
        return TOWER_ORDER[Math.floor(Math.random() * TOWER_ORDER.length)];
    }

    private isObstacle(target: Target): target is Obstacle {
        return "slot" in target;
    }
}
