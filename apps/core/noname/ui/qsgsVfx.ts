import { lib } from "noname";

/** 太阳神三国杀序列帧清单：特效名 -> 帧数（0.png .. (count-1).png） */
export const QSGS_VFX_FRAMES: Record<string, number> = {
	slash_red: 24,
	slash_black: 18,
	fire_slash: 24,
	thunder_slash: 24,
	jink: 23,
	peach: 17,
	analeptic: 17,
	duel: 26,
	chain: 11,
	damage: 6,
	killer: 14,
	judgegood: 17,
	judgebad: 19,
	revive: 18,
	skill_nullify: 15,
	"weapon/blade": 23,
	"weapon/halberd": 25,
	"weapon/crossbow": 25,
	"weapon/spear": 25,
	"weapon/axe": 26,
	"weapon/fan": 24,
	"weapon/ice_sword": 25,
	"weapon/guding_blade": 25,
	"weapon/qinggang_sword": 24,
	"weapon/kylin_bow": 26,
	"weapon/double_sword": 25,
	"armor/eight_diagram": 24,
	"armor/renwang_shield": 24,
	"armor/silver_lion": 24,
	"armor/vine": 24,
	"armor/vineburn": 24,
};

/** 装备技能 ID 到太阳神序列帧的映射 */
const QSGS_SKILL_VFX_MAP: Record<string, string> = {
	qinglong_skill: "weapon/blade",
	qinglong_guozhan: "weapon/blade",
	fangtian_skill: "weapon/halberd",
	fangtian_guozhan: "weapon/halberd",
	zhuge_skill: "weapon/crossbow",
	zhangba_skill: "weapon/spear",
	guanshi_skill: "weapon/axe",
	zhuque_skill: "weapon/fan",
	zhuque_skill2: "weapon/fan",
	hanbing_skill: "weapon/ice_sword",
	guding_skill: "weapon/guding_blade",
	qinggang_skill: "weapon/qinggang_sword",
	qinggang2: "weapon/qinggang_sword",
	qilin_skill: "weapon/kylin_bow",
	cixiong_skill: "weapon/double_sword",
	bagua_skill: "armor/eight_diagram",
	renwang_skill: "armor/renwang_shield",
	baiyin_skill: "armor/silver_lion",
	tengjia1: "armor/vine",
	tengjia3: "armor/vine",
	tengjia2: "armor/vineburn",
};

export interface QsgsVfxOptions {
	fps?: number;
	scale?: number;
	center?: boolean;
}

export interface QsgsCardDescriptor {
	name: string;
	nature?: string;
	color?: string;
}

interface ActiveSpriteEffect {
	frames: HTMLImageElement[];
	x: number;
	y: number;
	fps: number;
	scale: number;
	elapsed: number;
}

class QsgsVfxPlayer {
	private canvas: HTMLCanvasElement | null = null;
	private ctx: CanvasRenderingContext2D | null = null;
	private cache = new Map<string, Promise<HTMLImageElement[]>>();
	private active: ActiveSpriteEffect[] = [];
	private rafId: number | null = null;
	private lastTime = 0;
	private width = 1;
	private height = 1;
	private dpr = 1;
	private boundResize = false;

	private ensureCanvas(): boolean {
		if (typeof document === "undefined" || !document.body) {
			return false;
		}
		if (!this.canvas) {
			const canvas = document.createElement("canvas");
			canvas.id = "qsgs-vfx-canvas";
			canvas.style.position = "fixed";
			canvas.style.left = "0";
			canvas.style.top = "0";
			canvas.style.width = "100vw";
			canvas.style.height = "100vh";
			canvas.style.pointerEvents = "none";
			canvas.style.zIndex = "60";
			document.body.appendChild(canvas);
			this.canvas = canvas;
			this.ctx = canvas.getContext("2d");
			this.resize();
		}
		if (!this.boundResize) {
			this.boundResize = true;
			window.addEventListener("resize", () => this.resize());
		}
		return Boolean(this.ctx);
	}

	private resize(): void {
		if (!this.canvas) {
			return;
		}
		const rect = this.canvas.getBoundingClientRect();
		this.width = Math.max(1, Math.floor(rect.width || window.innerWidth));
		this.height = Math.max(1, Math.floor(rect.height || window.innerHeight));
		this.dpr = Math.min(window.devicePixelRatio || 1, 2);
		this.canvas.width = Math.floor(this.width * this.dpr);
		this.canvas.height = Math.floor(this.height * this.dpr);
	}

	private resolvePosition(target?: HTMLElement | null, forceCenter?: boolean): { x: number; y: number } {
		if (!this.canvas) {
			return { x: window.innerWidth * 0.5, y: window.innerHeight * 0.5 };
		}
		const canvasRect = this.canvas.getBoundingClientRect();
		if (forceCenter || !target || !(target instanceof HTMLElement)) {
			return { x: this.width * 0.5, y: this.height * 0.5 };
		}
		const targetRect = target.getBoundingClientRect();
		if (targetRect.width === 0 && targetRect.height === 0) {
			return { x: this.width * 0.5, y: this.height * 0.5 };
		}
		// 通过 canvas 自身包围盒换算，自动兼容 body zoom 或容器缩放
		const scaleX = canvasRect.width > 0 ? this.width / canvasRect.width : 1;
		const scaleY = canvasRect.height > 0 ? this.height / canvasRect.height : 1;
		return {
			x: (targetRect.left + targetRect.width * 0.5 - canvasRect.left) * scaleX,
			y: (targetRect.top + targetRect.height * 0.5 - canvasRect.top) * scaleY,
		};
	}

	private loadFrames(name: string): Promise<HTMLImageElement[]> {
		const cached = this.cache.get(name);
		if (cached) {
			return cached;
		}
		const count = QSGS_VFX_FRAMES[name];
		if (!count) {
			return Promise.resolve([]);
		}
		const baseUrl = `${lib.assetURL}image/qsgs_vfx/${name}`;
		const jobs: Promise<HTMLImageElement | null>[] = [];
		for (let i = 0; i < count; i++) {
			jobs.push(
				new Promise(resolve => {
					const img = new Image();
					img.onload = () => resolve(img);
					img.onerror = () => resolve(null);
					img.src = `${baseUrl}/${i}.png`;
				})
			);
		}
		const promise = Promise.all(jobs).then(list => list.filter((img): img is HTMLImageElement => img !== null));
		this.cache.set(name, promise);
		return promise;
	}

	play(name: string, target?: HTMLElement | null, options: QsgsVfxOptions = {}): void {
		if (lib.config.qsgs_vfx === false || lib.config.low_performance) {
			return;
		}
		if (!QSGS_VFX_FRAMES[name]) {
			return;
		}
		if (!this.ensureCanvas()) {
			return;
		}
		this.resize();
		const pos = this.resolvePosition(target, options.center);
		const fps = options.fps ?? 18;
		const scale = options.scale ?? 1.05;

		void this.loadFrames(name).then(frames => {
			if (!frames.length) {
				return;
			}
			this.active.push({
				frames,
				x: pos.x,
				y: pos.y,
				fps,
				scale,
				elapsed: 0,
			});
			this.ensureLoop();
		});
	}

	private ensureLoop(): void {
		if (this.rafId !== null) {
			return;
		}
		this.lastTime = performance.now();
		const tick = (now: number) => {
			const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
			this.lastTime = now;
			this.render(dt);
			if (this.active.length > 0) {
				this.rafId = requestAnimationFrame(tick);
			} else {
				this.rafId = null;
			}
		};
		this.rafId = requestAnimationFrame(tick);
	}

	private render(dt: number): void {
		if (!this.ctx) {
			return;
		}
		const ctx = this.ctx;
		ctx.save();
		ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
		ctx.clearRect(0, 0, this.width, this.height);

		for (let i = this.active.length - 1; i >= 0; i--) {
			const item = this.active[i];
			item.elapsed += dt;
			const frameIndex = Math.floor(item.elapsed * item.fps);
			if (frameIndex >= item.frames.length) {
				this.active.splice(i, 1);
				continue;
			}
			const img = item.frames[frameIndex];
			const w = img.naturalWidth * item.scale;
			const h = img.naturalHeight * item.scale;
			ctx.drawImage(img, item.x - w * 0.5, item.y - h * 0.5, w, h);
		}
		ctx.restore();
	}
}

const playerInstance = new QsgsVfxPlayer();

/**
 * 播放指定名称的太阳神序列帧特效
 * @param { string } name - `QSGS_VFX_FRAMES` 中注册的特效名
 * @param { HTMLElement | null } [target] - 目标角色元素（缺省时在屏幕中央播放）
 * @param { QsgsVfxOptions } [options] - 帧率、缩放和定位参数
 */
export function playQsgsVfx(name: string, target?: HTMLElement | null, options?: QsgsVfxOptions): void {
	playerInstance.play(name, target, options);
}

/**
 * 根据卡牌信息与目标列表播放太阳神出牌/响应特效
 * @param { HTMLElement | null } player - 出牌或响应的角色
 * @param { QsgsCardDescriptor } card - 可联机序列化的卡牌描述
 * @param { HTMLElement[] } [targets] - 卡牌目标列表
 */
export function playQsgsCardVfx(player: HTMLElement | null, card: QsgsCardDescriptor, targets?: HTMLElement[]): void {
	if (!card || !card.name) {
		return;
	}
	const targetList = Array.isArray(targets) && targets.length > 0 ? targets : null;

	switch (card.name) {
		case "sha": {
			const natures = (card.nature || "").split(lib.natureSeparator);
			let effectName = card.color === "red" ? "slash_red" : "slash_black";
			if (natures.includes("fire")) {
				effectName = "fire_slash";
			} else if (natures.includes("thunder")) {
				effectName = "thunder_slash";
			}
			if (targetList) {
				for (const target of targetList) {
					playerInstance.play(effectName, target);
				}
			} else {
				playerInstance.play(effectName, player);
			}
			break;
		}
		case "shan":
			playerInstance.play("jink", player);
			break;
		case "tao":
			if (targetList) {
				for (const target of targetList) {
					playerInstance.play("peach", target);
				}
			} else {
				playerInstance.play("peach", player);
			}
			break;
		case "jiu":
			playerInstance.play("analeptic", player);
			break;
		case "juedou":
			playerInstance.play("duel", targetList ? targetList[0] : player, { center: !targetList, scale: 1.15 });
			break;
		default:
			break;
	}
}

/**
 * 根据装备技能名播放太阳神武器/防具触发特效
 * @param { HTMLElement | null } player - 触发装备技能的角色
 * @param { string } skillName - 技能 ID
 */
export function playQsgsSkillVfx(player: HTMLElement | null, skillName: string): void {
	const effectName = QSGS_SKILL_VFX_MAP[skillName];
	if (effectName) {
		playerInstance.play(effectName, player, { scale: 1.0 });
	}
}
