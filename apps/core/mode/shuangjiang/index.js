import { start, startBefore, onreinit } from "./src/main.js";
import { pack, sort } from "./src/character/index.js";
import card from "./src/card/index.js";
import skill from "./src/skill/index.js";
import translate from "./src/translate/index.js";
import * as info from "./src/info/index.js";
import { gamePatch, getPatch, contentPatch, playerPatch } from "./src/patch/index.js";
import help from "./src/help/index.js";
import { identityTranslate } from "./src/flow/identity.js";

export const type = "mode";

/**
 * 双将暗三三
 * @type {importModeConfig}
 */
export default {
	name: "shuangjiang",

	start,
	startBefore,
	onreinit,

	// 沿用暗将机制的武将包键，限制为暗三三的专属名单。
	characterSort: {
		mode_guozhan: sort,
	},
	characterPack: {
		mode_guozhan: pack,
	},

	card,
	// 牌堆仍挂到 lib.guozhanPile*，供 start() 现有逻辑读取
	guozhanPile: info.pile.normal,
	skill,
	translate: {
		...translate,

		...identityTranslate,
		shuangjiang: "双将暗三三",
	},

	aozhanRank: info.rank.aozhan,
	guozhanRank: info.rank.guozhan,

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
