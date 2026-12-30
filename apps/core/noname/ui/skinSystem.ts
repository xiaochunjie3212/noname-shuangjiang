import { lib, game, get, ui } from "noname";

export interface SkinEntry {
	id: string;
	name: string;
	image: string;
	skills?: Record<string, string[]>;
	die?: string[];
	builtin?: boolean;
}

export interface SkinManifest {
	version: number;
	generatedAt: string;
	maxPerHero: number;
	heroes: Record<string, SkinEntry[]>;
}

export type PlayerAvatarSlot = "avatar" | "avatar2";

interface ActiveSkinMap {
	avatar?: SkinEntry | null;
	avatar2?: SkinEntry | null;
}

interface SkinAwarePlayer extends HTMLElement {
	name?: string;
	name1?: string;
	name2?: string;
	node: {
		avatar?: HTMLElement;
		avatar2?: HTMLElement;
		[key: string]: HTMLElement | undefined;
	};
	_activeSkins?: ActiveSkinMap;
}

interface RenderSkinButtonsOptions {
	player?: SkinAwarePlayer;
	slot?: PlayerAvatarSlot;
	avatarSetter: (src: string) => void;
	onSectionCreate?: () => void;
}

let manifestCache: SkinManifest | null = null;
let manifestPromise: Promise<SkinManifest> | null = null;
let styleInjected = false;

/**
 * 归一化基础武将 ID，使标准武将（如 guanyu）与双将暗三三（sja_guanyu）共享皮肤与语音目录
 * @param { string } characterName
 * @returns { string }
 */
export function getBaseHeroId(characterName: string): string {
	return characterName.replace(/^gz_/, "").replace(/^sja_/, "");
}

/**
 * 将相对资源路径解析为可访问 URL（支持通过 lib.config.skin_base_url 切换至外链 CDN/OSS）
 * @param { string } relPath
 * @returns { string }
 */
export function resolveSkinAssetUrl(relPath: string): string {
	if (/^https?:\/\//i.test(relPath)) {
		return encodeURI(relPath);
	}
	const encoded = relPath
		.split("/")
		.map(seg => encodeURIComponent(seg))
		.join("/");
	const customBase = typeof lib.config.skin_base_url === "string" ? lib.config.skin_base_url.trim() : "";
	if (customBase && (relPath.startsWith("image/skin/") || relPath.startsWith("audio/skin/"))) {
		const base = customBase.endsWith("/") ? customBase : `${customBase}/`;
		return `${base}${encoded}`;
	}
	return `${lib.assetURL}${encoded}`;
}

function resolveSkinAudioPath(relPath: string): string {
	if (/^https?:\/\//i.test(relPath)) {
		return encodeURI(relPath);
	}
	const customBase = typeof lib.config.skin_base_url === "string" ? lib.config.skin_base_url.trim() : "";
	if (customBase && relPath.startsWith("audio/skin/")) {
		return resolveSkinAssetUrl(relPath);
	}
	return relPath
		.replace(/^audio\//, "")
		.split("/")
		.map(seg => encodeURIComponent(seg))
		.join("/");
}

/**
 * 注入立绘微动态与换肤闪光样式（仅注入一次）
 */
function ensureSkinStyle(): void {
	if (styleInjected || typeof document === "undefined" || !document.head) {
		return;
	}
	styleInjected = true;
	const style = document.createElement("style");
	style.id = "sgs-skin-system-style";
	style.textContent = `
		.sgs-skin-flash {
			animation: sgsSkinSwitchFlash 0.55s ease-out !important;
		}
		@keyframes sgsSkinSwitchFlash {
			0% {
				filter: brightness(2.2) saturate(1.4);
			}
			45% {
				filter: brightness(1.35) drop-shadow(0 0 14px rgba(253, 230, 138, 0.9));
			}
			100% {
				filter: none;
			}
		}
		.sgs-skin-audio-badge {
			position: absolute;
			top: 3px;
			right: 3px;
			padding: 1px 4px;
			border-radius: 4px;
			background: rgba(15, 23, 42, 0.82);
			border: 1px solid rgba(253, 230, 138, 0.65);
			color: #fde68a;
			font-size: 10px;
			line-height: 1.2;
			pointer-events: none;
		}
		.button.character.sgs-skin-selected {
			box-shadow: 0 0 0 2px #fbbf24, 0 0 14px rgba(251, 191, 36, 0.75) !important;
		}
		.sgs-skin-modal-backdrop {
			position: fixed;
			inset: 0;
			z-index: 120;
			display: flex;
			align-items: center;
			justify-content: center;
			background: rgba(6, 10, 18, 0.72);
			backdrop-filter: blur(4px);
			padding: 18px;
			box-sizing: border-box;
		}
		.sgs-skin-modal {
			width: min(680px, 94vw);
			max-height: min(82vh, 660px);
			display: flex;
			flex-direction: column;
			border-radius: 12px;
			background: linear-gradient(165deg, rgba(28, 22, 18, 0.97), rgba(16, 14, 15, 0.98));
			border: 1px solid rgba(212, 175, 55, 0.55);
			box-shadow: 0 18px 48px rgba(0, 0, 0, 0.72), inset 0 1px 0 rgba(255, 232, 170, 0.18);
			color: #f5ebd6;
			overflow: hidden;
			font-family: "Microsoft YaHei", "PingFang SC", sans-serif;
		}
		.sgs-skin-modal-header {
			display: flex;
			align-items: center;
			justify-content: space-between;
			gap: 12px;
			padding: 14px 18px;
			background: linear-gradient(90deg, rgba(120, 74, 24, 0.38), rgba(40, 28, 18, 0.2));
			border-bottom: 1px solid rgba(212, 175, 55, 0.28);
		}
		.sgs-skin-modal-title {
			font-size: 17px;
			font-weight: 700;
			letter-spacing: 1px;
			color: #fde68a;
		}
		.sgs-skin-modal-sub {
			font-size: 12px;
			color: rgba(245, 235, 214, 0.72);
			margin-top: 2px;
		}
		.sgs-skin-modal-close {
			width: 30px;
			height: 30px;
			border-radius: 8px;
			border: 1px solid rgba(212, 175, 55, 0.38);
			background: rgba(255, 255, 255, 0.06);
			color: #fde68a;
			font-size: 18px;
			line-height: 1;
			cursor: pointer;
			display: flex;
			align-items: center;
			justify-content: center;
		}
		.sgs-skin-modal-close:hover {
			background: rgba(212, 175, 55, 0.22);
		}
		.sgs-skin-modal-body {
			padding: 16px 18px;
			overflow-y: auto;
			display: flex;
			flex-direction: column;
			gap: 16px;
		}
		.sgs-skin-section-title {
			font-size: 14px;
			font-weight: 600;
			color: #fcd34d;
			margin-bottom: 10px;
			display: flex;
			align-items: center;
			gap: 8px;
		}
		.sgs-skin-section-badge {
			font-size: 11px;
			font-weight: 500;
			padding: 1px 6px;
			border-radius: 999px;
			background: rgba(251, 191, 36, 0.16);
			border: 1px solid rgba(251, 191, 36, 0.38);
			color: #fde68a;
		}
		.sgs-skin-grid {
			display: flex;
			flex-wrap: wrap;
			gap: 12px;
		}
		.sgs-skin-card {
			position: relative;
			width: 112px;
			height: 148px;
			border-radius: 8px;
			overflow: hidden;
			background-color: #1c1917;
			background-size: cover;
			background-position: center top;
			border: 2px solid rgba(212, 175, 55, 0.28);
			cursor: pointer;
			transition: transform 0.16s ease, border-color 0.16s ease, box-shadow 0.16s ease;
			flex-shrink: 0;
		}
		.sgs-skin-card:hover {
			transform: translateY(-2px);
			border-color: rgba(253, 230, 138, 0.78);
		}
		.sgs-skin-card.sgs-skin-active {
			border-color: #fbbf24;
			box-shadow: 0 0 0 1px #fbbf24, 0 0 16px rgba(251, 191, 36, 0.55);
		}
		.sgs-skin-card-label {
			position: absolute;
			left: 0;
			right: 0;
			bottom: 0;
			padding: 18px 6px 5px;
			background: linear-gradient(to top, rgba(0, 0, 0, 0.88), rgba(0, 0, 0, 0.38) 65%, transparent);
			color: #fff7e6;
			font-size: 12px;
			text-align: center;
			white-space: nowrap;
			overflow: hidden;
			text-overflow: ellipsis;
		}
		.sgs-skin-card-tag {
			position: absolute;
			top: 4px;
			left: 4px;
			padding: 1px 5px;
			border-radius: 4px;
			background: rgba(217, 119, 6, 0.92);
			color: #fffbeb;
			font-size: 10px;
			font-weight: 600;
			display: none;
		}
		.sgs-skin-card.sgs-skin-active .sgs-skin-card-tag {
			display: inline-block;
		}
		.sgs-skin-empty {
			padding: 12px 14px;
			border-radius: 8px;
			background: rgba(255, 255, 255, 0.04);
			border: 1px dashed rgba(212, 175, 55, 0.3);
			font-size: 12px;
			line-height: 1.6;
			color: rgba(245, 235, 214, 0.76);
		}
		.sgs-skin-modal-footer {
			padding: 10px 18px;
			border-top: 1px solid rgba(212, 175, 55, 0.22);
			font-size: 12px;
			color: rgba(245, 235, 214, 0.68);
			display: flex;
			justify-content: space-between;
			align-items: center;
			gap: 8px;
		}
		.sgs-decade-skin-wrap {
			position: relative !important;
			z-index: 6;
			display: flex;
			flex-direction: column;
			gap: 8px;
			padding: 4px 2px 10px;
			pointer-events: auto !important;
		}
		.sgs-decade-skin-row-title {
			font-size: 12px;
			color: #fde68a;
			margin: 2px 0;
		}
		.sgs-decade-skin-grid {
			display: flex;
			flex-wrap: wrap;
			gap: 8px;
			pointer-events: auto !important;
		}
		.sgs-decade-skin-card {
			position: relative !important;
			width: 68px;
			height: 90px;
			border-radius: 6px;
			overflow: hidden;
			background-color: #1c1917;
			background-size: cover;
			background-position: center top;
			border: 2px solid rgba(212, 175, 55, 0.35);
			cursor: pointer !important;
			pointer-events: auto !important;
			transition: transform 0.14s ease, border-color 0.14s ease, box-shadow 0.14s ease;
			flex-shrink: 0;
		}
		.sgs-decade-skin-card:hover {
			transform: translateY(-1px);
			border-color: rgba(253, 230, 138, 0.85);
		}
		.sgs-decade-skin-card.sgs-skin-active {
			border-color: #fbbf24;
			box-shadow: 0 0 0 1px #fbbf24, 0 0 10px rgba(251, 191, 36, 0.6);
		}
		.sgs-decade-skin-card-label {
			position: absolute !important;
			left: 0 !important;
			right: 0 !important;
			bottom: 0 !important;
			padding: 12px 3px 3px;
			background: linear-gradient(to top, rgba(0, 0, 0, 0.88), transparent);
			color: #fff7e6;
			font-size: 10px;
			text-align: center;
			white-space: nowrap;
			overflow: hidden;
			text-overflow: ellipsis;
			pointer-events: none !important;
		}
		.sgs-decade-skin-more {
			align-self: flex-start;
			margin-top: 2px;
			padding: 4px 10px;
			border-radius: 6px;
			border: 1px solid rgba(251, 191, 36, 0.55);
			background: rgba(120, 74, 24, 0.55);
			color: #fde68a;
			font-size: 12px;
			cursor: pointer !important;
			pointer-events: auto !important;
		}
		.sgs-decade-skin-more:hover {
			background: rgba(180, 110, 30, 0.72);
		}
	`;
	document.head.appendChild(style);
}

/**
 * 同步立绘微动态开关状态到 body
 */
export function syncLiveSkinStyle(): void {
	if (typeof document === "undefined" || !document.body) {
		return;
	}
	ensureSkinStyle();
	document.body.classList.remove("sgs-live-skin");
}

/**
 * 异步加载并缓存皮肤与语音清单 game/skinManifest.json
 * @returns { Promise<SkinManifest> }
 */
export function loadSkinManifest(): Promise<SkinManifest> {
	syncLiveSkinStyle();
	if (manifestCache) {
		return Promise.resolve(manifestCache);
	}
	if (manifestPromise) {
		return manifestPromise;
	}
	const fallback: SkinManifest = {
		version: 1,
		generatedAt: "",
		maxPerHero: 3,
		heroes: {},
	};
	manifestPromise = fetch(`${lib.assetURL}game/skinManifest.json`)
		.then(res => (res.ok ? (res.json() as Promise<SkinManifest>) : fallback))
		.then(data => {
			manifestCache = data && data.heroes ? data : fallback;
			return manifestCache;
		})
		.catch(() => {
			manifestCache = fallback;
			return fallback;
		});
	return manifestPromise;
}

/**
 * 查询某武将的可切换皮肤列表（过滤掉与该武将默认原画重复的内置项）
 * @param { string } characterName
 * @returns { SkinEntry[] }
 */
export function getCharacterSkins(characterName: string): SkinEntry[] {
	if (!manifestCache || !characterName) {
		return [];
	}
	const baseId = getBaseHeroId(characterName);
	const list = manifestCache.heroes[baseId] || [];
	const isSja = characterName.startsWith("sja_") || characterName.startsWith("gz_sja_");

	return list.filter(entry => {
		if (!entry.builtin) {
			return true;
		}
		// 暗三三武将默认已是 sja 立绘，过滤 builtin/sja；标准武将默认已是 std 原画，过滤 builtin/std
		if (isSja && entry.id.endsWith("/sja")) {
			return false;
		}
		if (!isSja && entry.id.endsWith("/std")) {
			return false;
		}
		return true;
	});
}

function findSkinById(characterName: string, skinId: string): SkinEntry | null {
	if (!manifestCache || !characterName || !skinId || skinId === "origin") {
		return null;
	}
	const baseId = getBaseHeroId(characterName);
	const list = manifestCache.heroes[baseId] || [];
	return list.find(item => item.id === skinId || item.name === skinId || item.image === skinId) || null;
}

function getSavedSkinEntry(characterName?: string): SkinEntry | null {
	if (!characterName || !lib.config.skin) {
		return null;
	}
	const saved = lib.config.skin[characterName];
	if (!Array.isArray(saved) || saved.length < 2) {
		return null;
	}
	const skinId = typeof saved[2] === "string" ? saved[2] : saved[1];
	return findSkinById(characterName, skinId);
}

function hasAnyVoice(entry: SkinEntry): boolean {
	const hasSkills = Boolean(entry.skills && Object.keys(entry.skills).length > 0);
	const hasDie = Boolean(entry.die && entry.die.length > 0);
	return hasSkills || hasDie;
}

/**
 * 在本地或联机客户端将指定皮肤应用到角色卡面并记录运行时语音映射
 * @param { SkinAwarePlayer } player
 * @param { PlayerAvatarSlot } slot
 * @param { string } characterName
 * @param { string } skinId
 */
export function applyPlayerSkin(player: SkinAwarePlayer, slot: PlayerAvatarSlot, characterName: string, skinId: string): void {
	if (!player || !player.node) {
		return;
	}
	ensureSkinStyle();
	const run = () => {
		const avatar = player.node[slot];
		player._activeSkins ??= {};

		if (!skinId || skinId === "origin") {
			player._activeSkins[slot] = null;
			if (avatar && characterName) {
				avatar.classList.remove("has-outcrop");
				avatar.style.removeProperty("background-image");
				// @ts-expect-error setBackground is defined on HTMLElement via polyfill
				avatar.setBackground(characterName, "character", "noskin");
				avatar.classList.remove("sgs-skin-flash");
				void avatar.offsetWidth;
				avatar.classList.add("sgs-skin-flash");
			}
			return;
		}

		const entry = findSkinById(characterName, skinId);
		if (!entry) {
			return;
		}
		player._activeSkins[slot] = entry;
		if (avatar) {
			const url = resolveSkinAssetUrl(entry.image);
			avatar.classList.remove("has-outcrop");
			avatar.style.setProperty("background-image", `url("${url}")`, "important");
			avatar.style.backgroundSize = "cover";
			avatar.classList.remove("sgs-skin-flash");
			void avatar.offsetWidth;
			avatar.classList.add("sgs-skin-flash");
		}
	};

	if (manifestCache) {
		run();
	} else {
		void loadSkinManifest().then(run);
	}
}

/**
 * 玩家主动切换皮肤：持久化本地配置 + 联机广播同步（支持房主与访客双向发起）
 * @param { SkinAwarePlayer | undefined } player
 * @param { PlayerAvatarSlot } slot
 * @param { string } characterName
 * @param { string } skinId
 * @param { (src: string) => void } [avatarSetter]
 */
export function requestSwitchPlayerSkin(player: SkinAwarePlayer | undefined, slot: PlayerAvatarSlot, characterName: string, skinId: string, avatarSetter?: (src: string) => void): void {
	const entry = skinId === "origin" ? null : findSkinById(characterName, skinId);
	const shouldPersist = !player || player === (game.me as unknown as SkinAwarePlayer);

	if (shouldPersist) {
		lib.config.skin ??= {};
		if (!entry) {
			delete lib.config.skin[characterName];
		} else {
			const customBase = typeof lib.config.skin_base_url === "string" ? lib.config.skin_base_url.trim() : "";
			const storedSrc = customBase ? resolveSkinAssetUrl(entry.image) : entry.image;
			lib.config.skin[characterName] = [entry.name, storedSrc, entry.id];
		}
		game.saveConfig("skin", lib.config.skin);
	}

	if (player) {
		if (game.online) {
			applyPlayerSkin(player, slot, characterName, skinId);
			game.send("syncSkin", slot, characterName, skinId);
		} else {
			game.broadcastAll(
				(targetPlayer: SkinAwarePlayer, targetSlot: PlayerAvatarSlot, charName: string, targetSkinId: string) => {
					ui.applyPlayerSkin(targetPlayer, targetSlot, charName, targetSkinId);
				},
				player,
				slot,
				characterName,
				skinId
			);
		}
	} else if (avatarSetter) {
		avatarSetter(entry ? resolveSkinAssetUrl(entry.image) : "origin");
	}

	// 切到带语音的皮肤时，本地即时试听一条技能语音
	if (entry && lib.config.background_speak && entry.skills) {
		const skillLists = Object.values(entry.skills).filter(list => list.length > 0);
		if (skillLists.length > 0) {
			const sampleList = skillLists[0].map(rel => resolveSkinAudioPath(rel));
			game.tryAudio({ audioList: sampleList, addVideo: false });
		}
	}
}

function resolveActiveSkin(player: SkinAwarePlayer | string | undefined, slot: PlayerAvatarSlot): SkinEntry | null {
	if (!player || typeof player === "string") {
		return typeof player === "string" ? getSavedSkinEntry(player) : null;
	}
	if (player._activeSkins && slot in player._activeSkins) {
		return player._activeSkins[slot] ?? null;
	}
	const charName = slot === "avatar" ? player.name1 || player.name : player.name2;
	return getSavedSkinEntry(charName);
}

/**
 * 获取当前佩戴皮肤对应的技能专属语音列表（无专属语音时返回空数组，自动回退原皮语音）
 * @param { SkinAwarePlayer | string } player
 * @param { string } skillName
 * @returns { string[] }
 */
export function getSkinSkillAudioList(player: SkinAwarePlayer | string, skillName: string): string[] {
	if (!manifestCache || !player || !skillName) {
		return [];
	}
	const normalized = skillName.replace(/^sja_/, "");
	const slots: PlayerAvatarSlot[] = ["avatar", "avatar2"];

	// 优先定位拥有该技能的主/副将槽位
	if (typeof player !== "string") {
		const mainSkills = player.name1 ? lib.character[player.name1]?.skills : null;
		const viceSkills = player.name2 ? lib.character[player.name2]?.skills : null;
		if (Array.isArray(viceSkills) && viceSkills.includes(skillName) && !(Array.isArray(mainSkills) && mainSkills.includes(skillName))) {
			slots.reverse();
		}
	}

	for (const slot of slots) {
		const skin = resolveActiveSkin(player, slot);
		if (!skin || !skin.skills) {
			continue;
		}
		const files = skin.skills[skillName] || skin.skills[normalized];
		if (files && files.length > 0) {
			return files.map(rel => resolveSkinAudioPath(rel));
		}
	}
	return [];
}

/**
 * 获取当前佩戴皮肤对应的阵亡专属语音列表
 * @param { SkinAwarePlayer | string } player
 * @returns { string[] }
 */
export function getSkinDieAudioList(player: SkinAwarePlayer | string): string[] {
	if (!manifestCache || !player) {
		return [];
	}
	const slots: PlayerAvatarSlot[] = ["avatar", "avatar2"];
	for (const slot of slots) {
		const skin = resolveActiveSkin(player, slot);
		if (skin && skin.die && skin.die.length > 0) {
			return skin.die.map(rel => resolveSkinAudioPath(rel));
		}
	}
	return [];
}

/**
 * 在武将资料卡弹窗中渲染换肤列表（替代依赖本地文件列举的旧实现，静态网页与联机全端可用）
 * @param { HTMLElement & { add: (el: HTMLElement | string) => void } } uiintro
 * @param { string } characterName
 * @param { RenderSkinButtonsOptions } options
 */
export function renderSkinButtons(uiintro: HTMLElement & { add: (el: HTMLElement | string) => void }, characterName: string, options: RenderSkinButtonsOptions): void {
	if (!characterName) {
		return;
	}
	const { player, slot = "avatar", avatarSetter, onSectionCreate } = options;

	void loadSkinManifest().then(() => {
		const skins = getCharacterSkins(characterName);
		if (!skins.length) {
			return;
		}
		if (onSectionCreate) {
			onSectionCreate();
		}
		const avatars = ui.create.div(".buttons.smallzoom.scrollbuttons");
		lib.setMousewheel(avatars);
		uiintro.add(avatars);

		const activeEntry = player ? resolveActiveSkin(player, slot) : getSavedSkinEntry(characterName);
		const allBtns: HTMLElement[] = [];
		const markSelected = (targetBtn: HTMLElement) => {
			for (const b of allBtns) {
				b.classList.remove("sgs-skin-selected");
			}
			targetBtn.classList.add("sgs-skin-selected");
		};

		const originButton = ui.create.div(".button.character.pointerdiv", avatars, () => {
			requestSwitchPlayerSkin(player, slot, characterName, "origin", avatarSetter);
			markSelected(originButton);
		});
		// @ts-expect-error setBackground is defined via polyfill
		originButton.setBackground(characterName, "character", "noskin");
		const originCaption = ui.create.caption(`<div class="text" data-nature=shenmm style="font-size: 12px">默认原画</div>`, originButton);
		originCaption.style.left = "1px";
		originCaption.style.bottom = "-1px";
		allBtns.push(originButton);
		if (!activeEntry) {
			originButton.classList.add("sgs-skin-selected");
		}

		for (const skin of skins) {
			const button = ui.create.div(".button.character.pointerdiv", avatars, () => {
				requestSwitchPlayerSkin(player, slot, characterName, skin.id, avatarSetter);
				markSelected(button);
			});
			const imgUrl = resolveSkinAssetUrl(skin.image);
			button.style.backgroundImage = `url('${imgUrl}')`;
			button.style.backgroundSize = "cover";
			const caption = ui.create.caption(`<div class="text" data-nature=shenmm style="font-size: 12px">${get.translation(skin.name)}</div>`, button);
			caption.style.left = "1px";
			caption.style.bottom = "-1px";
			if (hasAnyVoice(skin)) {
				const badge = document.createElement("span");
				badge.className = "sgs-skin-audio-badge";
				badge.textContent = "🔊";
				badge.title = "包含皮肤专属语音";
				button.appendChild(badge);
			}
			allBtns.push(button);
			if (activeEntry && activeEntry.id === skin.id) {
				button.classList.add("sgs-skin-selected");
			}
		}
	});
}

interface PlayerSkinSlotInfo {
	slot: PlayerAvatarSlot;
	label: string;
	charName: string;
}

function getVisibleSkinSlots(player: SkinAwarePlayer | undefined): PlayerSkinSlotInfo[] {
	if (!player) {
		return [];
	}
	const isMe = player === (game.me as unknown as SkinAwarePlayer);
	const slots: PlayerSkinSlotInfo[] = [];

	const mainName = player.name1 || player.name;
	const mainHidden = !isMe && player.classList?.contains("unseen");
	if (mainName && mainName !== "unknown" && !mainHidden) {
		slots.push({
			slot: "avatar",
			label: player.name2 ? "主将" : "当前武将",
			charName: mainName,
		});
	}

	const viceName = player.name2;
	const viceHidden = !isMe && player.classList?.contains("unseen2");
	if (viceName && viceName !== "unknown" && !viceHidden) {
		slots.push({
			slot: "avatar2",
			label: "副将",
			charName: viceName,
		});
	}

	return slots;
}

function syncDecadeDialogPortrait(container: HTMLElement, player: SkinAwarePlayer, slot: PlayerAvatarSlot, charName: string, entry: SkinEntry | null): void {
	const dialog = container.closest(".popped");
	if (!dialog) {
		return;
	}
	const bgValue = entry ? `url("${resolveSkinAssetUrl(entry.image)}")` : player.node?.[slot]?.style.backgroundImage || "";
	const selectors = slot === "avatar" ? [".skin1", ".biankuang > .left", ".biankuang > .left2", ".biankuang > .left3"] : [".skin2", ".biankuang2 > .left", ".biankuang2 > .left2", ".biankuang2 > .left3"];

	for (const selector of selectors) {
		const target = dialog.querySelector(selector) as HTMLElement | null;
		if (!target) {
			continue;
		}
		if (bgValue) {
			target.style.setProperty("background-image", bgValue, "important");
		} else if (charName) {
			target.style.removeProperty("background-image");
			// @ts-expect-error setBackground is defined via polyfill
			target.setBackground(charName, "character", "noskin");
		}
	}
}

let activeSkinModal: HTMLElement | null = null;

/**
 * 打开局内换肤弹窗（支持单将与双将主/副将切换，联机自动同步）
 * @param { SkinAwarePlayer } [player]
 */
export function openSkinDialog(player?: SkinAwarePlayer): void {
	if (typeof document === "undefined") {
		return;
	}
	ensureSkinStyle();
	if (activeSkinModal) {
		activeSkinModal.remove();
		activeSkinModal = null;
	}

	const targetPlayer = player || (game.me as unknown as SkinAwarePlayer | undefined);
	const backdrop = document.createElement("div");
	backdrop.className = "sgs-skin-modal-backdrop";
	activeSkinModal = backdrop;

	const closeModal = () => {
		window.removeEventListener("keydown", onKeyDown);
		backdrop.remove();
		if (activeSkinModal === backdrop) {
			activeSkinModal = null;
		}
	};

	const onKeyDown = (ev: KeyboardEvent) => {
		if (ev.key === "Escape") {
			closeModal();
		}
	};
	window.addEventListener("keydown", onKeyDown);

	backdrop.addEventListener("click", ev => {
		ev.stopPropagation();
		if (ev.target === backdrop) {
			closeModal();
		}
	});

	const modal = document.createElement("div");
	modal.className = "sgs-skin-modal";
	modal.addEventListener("click", ev => ev.stopPropagation());
	backdrop.appendChild(modal);

	const header = document.createElement("div");
	header.className = "sgs-skin-modal-header";
	const titleWrap = document.createElement("div");
	const title = document.createElement("div");
	title.className = "sgs-skin-modal-title";
	title.textContent = "局内换肤";
	const subtitle = document.createElement("div");
	subtitle.className = "sgs-skin-modal-sub";
	subtitle.textContent = "点击立绘立即切换皮肤与专属语音，联机自动同步";
	titleWrap.appendChild(title);
	titleWrap.appendChild(subtitle);

	const closeBtn = document.createElement("button");
	closeBtn.type = "button";
	closeBtn.className = "sgs-skin-modal-close";
	closeBtn.textContent = "×";
	closeBtn.title = "关闭";
	closeBtn.addEventListener("click", closeModal);

	header.appendChild(titleWrap);
	header.appendChild(closeBtn);
	modal.appendChild(header);

	const body = document.createElement("div");
	body.className = "sgs-skin-modal-body";
	modal.appendChild(body);

	const footer = document.createElement("div");
	footer.className = "sgs-skin-modal-footer";
	modal.appendChild(footer);

	const mountRoot = (ui.window as HTMLElement | undefined) || document.body;
	mountRoot.appendChild(backdrop);

	void loadSkinManifest().then(manifest => {
		if (activeSkinModal !== backdrop) {
			return;
		}
		const slots = getVisibleSkinSlots(targetPlayer);
		const totalHeroSkins = Object.keys(manifest.heroes || {}).length;

		if (!targetPlayer || !slots.length) {
			const empty = document.createElement("div");
			empty.className = "sgs-skin-empty";
			empty.textContent = `进入对局并选定武将后，即可在此随时切换主将 / 副将皮肤（当前皮肤清单已收录 ${totalHeroSkins} 位武将）。`;
			body.appendChild(empty);
			footer.textContent = "提示：对局中也可以右键点击自己头像在详情弹窗内换肤";
			return;
		}

		let totalAvailable = 0;

		for (const slotInfo of slots) {
			const section = document.createElement("div");
			const sectionTitle = document.createElement("div");
			sectionTitle.className = "sgs-skin-section-title";

			const badge = document.createElement("span");
			badge.className = "sgs-skin-section-badge";
			badge.textContent = slotInfo.label;
			sectionTitle.appendChild(badge);

			const heroTitle = document.createElement("span");
			heroTitle.textContent = get.translation(slotInfo.charName) || slotInfo.charName;
			sectionTitle.appendChild(heroTitle);
			section.appendChild(sectionTitle);

			const skins = getCharacterSkins(slotInfo.charName);
			totalAvailable += skins.length;

			const grid = document.createElement("div");
			grid.className = "sgs-skin-grid";
			const activeEntry = resolveActiveSkin(targetPlayer, slotInfo.slot);
			const cards: HTMLElement[] = [];

			const markActive = (card: HTMLElement) => {
				for (const item of cards) {
					item.classList.remove("sgs-skin-active");
				}
				card.classList.add("sgs-skin-active");
			};

			const originCard = document.createElement("div");
			originCard.className = "sgs-skin-card";
			// @ts-expect-error setBackground is defined via polyfill
			originCard.setBackground(slotInfo.charName, "character", "noskin");
			originCard.innerHTML = `<span class="sgs-skin-card-tag">使用中</span><div class="sgs-skin-card-label">默认原画</div>`;
			originCard.addEventListener("click", () => {
				requestSwitchPlayerSkin(targetPlayer, slotInfo.slot, slotInfo.charName, "origin");
				markActive(originCard);
			});
			if (!activeEntry) {
				originCard.classList.add("sgs-skin-active");
			}
			cards.push(originCard);
			grid.appendChild(originCard);

			for (const skin of skins) {
				const card = document.createElement("div");
				card.className = "sgs-skin-card";
				card.style.backgroundImage = `url('${resolveSkinAssetUrl(skin.image)}')`;

				const tag = document.createElement("span");
				tag.className = "sgs-skin-card-tag";
				tag.textContent = "使用中";
				card.appendChild(tag);

				if (hasAnyVoice(skin)) {
					const audioBadge = document.createElement("span");
					audioBadge.className = "sgs-skin-audio-badge";
					audioBadge.textContent = "🔊";
					audioBadge.title = "包含皮肤专属语音";
					card.appendChild(audioBadge);
				}

				const label = document.createElement("div");
				label.className = "sgs-skin-card-label";
				label.textContent = get.translation(skin.name) || skin.name;
				card.appendChild(label);

				card.addEventListener("click", () => {
					requestSwitchPlayerSkin(targetPlayer, slotInfo.slot, slotInfo.charName, skin.id);
					markActive(card);
				});

				if (activeEntry && activeEntry.id === skin.id) {
					card.classList.add("sgs-skin-active");
				}
				cards.push(card);
				grid.appendChild(card);
			}

			section.appendChild(grid);

			if (!skins.length) {
				const tip = document.createElement("div");
				tip.className = "sgs-skin-empty";
				tip.style.marginTop = "10px";
				tip.textContent = `当前武将暂无额外皮肤。可将皮肤图放入 apps/core/image/skin/${getBaseHeroId(slotInfo.charName)}/ 目录并运行 pnpm build 自动接入。`;
				section.appendChild(tip);
			}

			body.appendChild(section);
		}

		footer.textContent = totalAvailable > 0 ? `已为当前武将找到 ${totalAvailable} 套可切换皮肤 · 右键头像同样可快捷换肤` : `已内置 ${totalHeroSkins} 位双立绘武将皮肤（如曹操/关羽/周瑜/郭嘉/司马懿等），其余武将可随时放入 image/skin/<武将ID>/ 扩展`;
	});
}

/**
 * 在十周年UI（全风格）角色详情弹窗右侧栏内嵌换肤区域
 * @param { HTMLElement } container
 * @param { SkinAwarePlayer } player
 */
export function renderDecadePopupSkins(container: HTMLElement, player: SkinAwarePlayer): void {
	if (!container || !player || lib.config.change_skin === false) {
		return;
	}
	const isMe = player === (game.me as unknown as SkinAwarePlayer);
	if (!isMe && game.online) {
		return;
	}
	const slots = getVisibleSkinSlots(player);
	if (!slots.length) {
		return;
	}
	ensureSkinStyle();

	void loadSkinManifest().then(() => {
		if (!container.isConnected) {
			return;
		}
		const availableSlots = slots
			.map(info => ({
				...info,
				skins: getCharacterSkins(info.charName),
			}))
			.filter(item => item.skins.length > 0);

		if (!availableSlots.length) {
			return;
		}

		ui.create.div(".xcaption", "更换皮肤", container);
		const wrap = ui.create.div(".sgs-decade-skin-wrap", container);

		const openFullBtn = document.createElement("button");
		openFullBtn.type = "button";
		openFullBtn.className = "sgs-decade-skin-more";
		openFullBtn.textContent = "打开完整换肤面板";
		openFullBtn.addEventListener("click", ev => {
			ev.stopPropagation();
			openSkinDialog(player);
		});
		wrap.appendChild(openFullBtn);

		for (const item of availableSlots) {
			if (availableSlots.length > 1 || player.name2) {
				const rowTitle = document.createElement("div");
				rowTitle.className = "sgs-decade-skin-row-title";
				rowTitle.textContent = `${item.label} · ${get.translation(item.charName) || item.charName}`;
				wrap.appendChild(rowTitle);
			}

			const grid = document.createElement("div");
			grid.className = "sgs-decade-skin-grid";
			wrap.appendChild(grid);

			const activeEntry = resolveActiveSkin(player, item.slot);
			const cards: HTMLElement[] = [];
			const markActive = (card: HTMLElement) => {
				for (const c of cards) {
					c.classList.remove("sgs-skin-active");
				}
				card.classList.add("sgs-skin-active");
			};

			const originCard = document.createElement("div");
			originCard.className = "sgs-decade-skin-card";
			// @ts-expect-error setBackground is defined via polyfill
			originCard.setBackground(item.charName, "character", "noskin");
			const originLabel = document.createElement("div");
			originLabel.className = "sgs-decade-skin-card-label";
			originLabel.textContent = "默认原画";
			originCard.appendChild(originLabel);
			originCard.addEventListener("click", ev => {
				ev.stopPropagation();
				requestSwitchPlayerSkin(player, item.slot, item.charName, "origin");
				syncDecadeDialogPortrait(container, player, item.slot, item.charName, null);
				markActive(originCard);
			});
			if (!activeEntry) {
				originCard.classList.add("sgs-skin-active");
			}
			cards.push(originCard);
			grid.appendChild(originCard);

			for (const skin of item.skins) {
				const card = document.createElement("div");
				card.className = "sgs-decade-skin-card";
				card.style.backgroundImage = `url('${resolveSkinAssetUrl(skin.image)}')`;

				if (hasAnyVoice(skin)) {
					const audioBadge = document.createElement("span");
					audioBadge.className = "sgs-skin-audio-badge";
					audioBadge.textContent = "🔊";
					audioBadge.title = "包含皮肤专属语音";
					card.appendChild(audioBadge);
				}

				const label = document.createElement("div");
				label.className = "sgs-decade-skin-card-label";
				label.textContent = get.translation(skin.name) || skin.name;
				card.appendChild(label);

				card.addEventListener("click", ev => {
					ev.stopPropagation();
					requestSwitchPlayerSkin(player, item.slot, item.charName, skin.id);
					syncDecadeDialogPortrait(container, player, item.slot, item.charName, skin);
					markActive(card);
				});
				if (activeEntry && activeEntry.id === skin.id) {
					card.classList.add("sgs-skin-active");
				}
				cards.push(card);
				grid.appendChild(card);
			}
		}
	});
}
