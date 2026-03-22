import { _decorator, Animation, Camera, Component } from "cc";
import { BackPackUI } from "./BackPackUI";
import { ChallengeUI } from "./ChallengeUI";
import { PanelType } from "./PanelType";
import { ShopUI } from "./ShopUI";
import { TowerDefenseGame } from "./tower-defense/TowerDefenseGame";

const { ccclass, property } = _decorator;

@ccclass("HomeUI")
export class HomeUI extends Component {
    @property(Animation)
    menuAnim: Animation | null = null;

    @property(BackPackUI)
    backPackUI: BackPackUI | null = null;

    @property(ShopUI)
    shopUI: ShopUI | null = null;

    @property(ChallengeUI)
    challengeUI: ChallengeUI | null = null;

    public curPanel = PanelType.Home;
    private bootstrapped = false;

    onLoad(): void {
        if (this.bootstrapped) {
            return;
        }

        this.curPanel = PanelType.Home;
        this.clearLegacyContent();

        let game = this.getComponent(TowerDefenseGame);
        if (!game) {
            game = this.addComponent(TowerDefenseGame);
        }
        if (!game) {
            return;
        }
        game.bootstrap();
        this.bootstrapped = true;
    }

    gotoShop(): void {
        this.curPanel = PanelType.Home;
    }

    gotoHome(): void {
        this.curPanel = PanelType.Home;
    }

    private clearLegacyContent(): void {
        for (const child of [...this.node.children]) {
            if (child.getComponent(Camera)) {
                continue;
            }
            child.destroy();
        }
    }
}
