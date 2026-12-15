import { start, startBefore, onreinit } from "./src/main.js";
import { pack, intro, sort, yingbian } from "./src/character/index.js";
import card from "./src/card/index.js";
import skill from "./src/skill/index.js";
import translate, { dynamic } from "./src/translate/index.js";
import voices from "./src/voices/index.js";
import * as info from "./src/info/index.js";
import { gamePatch, getPatch, contentPatch, playerPatch } from "./src/patch/index.js";
import help from "./src/help/index.js";
import { identityTranslate } from "./src/flow/identity.js";

export const type = "mode";

/**
 * 双将暗三三 · M0 骨架（暂复用国战武将/牌堆/patch，后续逐步替换）
 * @type {importModeConfig}
 */
export default {
	name: "shuangjiang",

	start,
	startBefore,
	onreinit,

	// P1 暂沿用国战武将包键名，保证选将/开局可跑通
	characterSort: {
		mode_guozhan: sort,
	},
	characterPack: {
		mode_guozhan: pack,
	},
	characterIntro: intro,
	card,
	// 牌堆仍挂到 lib.guozhanPile*，供 start() 现有逻辑读取
	guozhanPile: info.pile.normal,
	skill,
	translate: {
		...translate,
		...voices,
		...identityTranslate,
		shuangjiang: "双将暗三三",
	},
	dynamicTranslate: dynamic,
	characterSubstitute: info.substitute,

	aozhanRank: info.rank.aozhan,
	guozhanRank: info.rank.guozhan,

	junList: info.junList,
	yingbian_guozhan: yingbian,
	guozhanPile_yingbian: info.pile.yingbian,
	guozhanPile_old: info.pile.old,
	guozhanPile_jiubian: info.pile.jiubian,

	game: gamePatch,
	element: {
		content: contentPatch,
		player: playerPatch,
	},
	get: getPatch,

	help,
};
