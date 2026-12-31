import { lib, game, ui, get, ai, _status } from "noname";

/** 6 人固定配比：1主公 2忠臣 1内奸 2反贼 */
export const IDENTITY_LIST = ["zhu", "zhong", "zhong", "nei", "fan", "fan"];

/** 身份 → 阵营 */
export const CAMP = {
	zhu: "lord",
	zhong: "lord",
	nei: "rebel",
	fan: "rebel",
};

/** 核心身份 */
export const CORE = {
	zhu: true,
	nei: true,
};

export const identityTranslate = {
	zhu: "主",
	zhong: "忠",
	nei: "内",
	fan: "反",
	cai: "猜",
	lord: "主方",
	rebel: "反方",
};

const ROLE_IDS = ["zhu", "zhong", "nei", "fan"];

function ensureTranslate() {
	Object.assign(lib.translate, identityTranslate);
}

/** 清理可能残留的猜身份遮罩，避免挡住出牌 */
function clearGuessOverlay() {
	if (_status.sjaGuessLayer) {
		_status.sjaGuessLayer.remove();
		delete _status.sjaGuessLayer;
	}
	document.querySelectorAll(".popup-container .sja-guess-dialog").forEach(node => {
		node.parentElement?.remove();
	});
	_status.clicked = false;
}

/** 注入样式：暗将头像不挡点击，身份牌置顶可点（走引擎原生 ui.click.identity） */
function ensureIdentityCss() {
	if (document.getElementById("sja-identity-css")) {
		return;
	}
	const style = document.createElement("style");
	style.id = "sja-identity-css";
	style.textContent = `
		#arena.sja .player > .identity {
			z-index: 30 !important;
			pointer-events: auto !important;
			cursor: pointer;
		}
		#arena.sja .player.unseen > .avatar,
		#arena.sja .player.unseen2 > .avatar2 {
			pointer-events: none !important;
		}
		#arena.sja .player[data-position="0"] > .avatar,
		#arena.sja .player[data-position="0"] > .avatar2,
		#arena.sja .player[data-position="0"] > .equips,
		#arena.sja .player[data-position="0"] > .identity {
			pointer-events: auto !important;
		}
	`;
	document.head.appendChild(style);
}

/**
 * 刷新场上身份牌 UI（自己亮真实身份，他人未亮则显示「猜」）
 * 猜身份直接用引擎原生标记，不再自建全屏弹层（避免卡住点击）
 */
export function refreshIdentityMarks() {
	ensureTranslate();
	ensureIdentityCss();
	clearGuessOverlay();
	ui.arena?.classList.add("sja");

	const known = game.me?.storage?.sjaKnown || {};
	const list = (game.players || []).concat(game.dead || []);
	for (const p of list) {
		if (!p?.node?.identity) {
			continue;
		}
		p.node.identity.style.zIndex = "30";
		p.node.identity.style.pointerEvents = "auto";
		const knownId = known[p.playerid];
		if (p === game.me || p.identityShown) {
			p.setIdentity(p.identity);
			p.node.identity.classList.remove("guessing");
			p.node.identity.dataset.color = p.identity;
		} else if (knownId && ROLE_IDS.includes(knownId)) {
			// 仅本地：你已知情的人显示真实身份，不全场公开（含阵亡）
			p.node.identity.firstChild.innerHTML = get.translation(knownId);
			p.node.identity.dataset.color = knownId;
			p.node.identity.classList.remove("guessing");
		} else {
			p.setIdentity("cai");
			p.node.identity.classList.add("guessing");
			p.node.identity.dataset.color = "cai";
		}
	}
}

/**
 * 随机分配身份（全员暗置；自己可见自己的身份）
 * 时机：选将之后、gameStart 之前
 */
export async function assignIdentities() {
	ensureTranslate();

	if (!game.players?.length) {
		console.warn("[shuangjiang] assignIdentities: no players");
		return;
	}

	const list = IDENTITY_LIST.slice().randomSort();

	for (let i = 0; i < game.players.length; i++) {
		const p = game.players[i];
		const identity = list[i] || "fan";
		p.identity = identity;
		p.camp = CAMP[identity];
		p.identityShown = false;
		p.isZhu = false;
	}

	game.zhu = game.players.find(p => p.identity === "zhu") || null;
	game.nei = game.players.find(p => p.identity === "nei") || null;

	if (game.zhu) {
		game.zhu.isZhu = true;
	}

	refreshIdentityMarks();

	if (game.me?.identity) {
		game.log("你的身份是", `#b${get.translation(game.me.identity)}`);
	}

	console.log(
		"[shuangjiang] identities:",
		game.players.map(p => ({
			seat: p.seatNum || p.dataset?.position,
			id: p.playerid,
			identity: p.identity,
			camp: p.camp,
			isMe: p === game.me,
			mark: p.node?.identity?.firstChild?.innerHTML,
		}))
	);
}

/**
 * 对全场公开某玩家身份
 */
export function revealIdentity(player) {
	if (!player || player.identityShown) {
		return;
	}
	if (!ROLE_IDS.includes(player.identity)) {
		return;
	}
	player.identityShown = true;
	player.node.identity.classList.remove("guessing");
	player.setIdentity(player.identity);
	player.node.identity.dataset.color = player.identity;
	game.log(player, "的身份是", `#b${get.translation(player.identity)}`);
}

/**
 * 仅告知 knower：victim 的真实身份（不全场公开）
 * 知情者本地身份牌改为真实身份，其他人仍显示「猜」
 * @param {Player} knower
 * @param {Player} victim
 */
export function learnIdentity(knower, victim) {
	if (!knower || !victim || knower === victim) {
		return;
	}
	if (!ROLE_IDS.includes(victim.identity) || victim.identityShown) {
		return;
	}
	if (!knower.storage.sjaKnown) {
		knower.storage.sjaKnown = {};
	}
	if (knower.storage.sjaKnown[victim.playerid] === victim.identity) {
		return;
	}
	knower.storage.sjaKnown[victim.playerid] = victim.identity;

	game.broadcastAll(
		(k, v, id) => {
			if (game.me !== k) {
				return;
			}
			if (!k.storage.sjaKnown) {
				k.storage.sjaKnown = {};
			}
			k.storage.sjaKnown[v.playerid] = id;
			if (v.node?.identity) {
				v.node.identity.firstChild.innerHTML = get.translation(id);
				v.node.identity.dataset.color = id;
				v.node.identity.classList.remove("guessing");
			}
			game.log(v, "的身份是", `#b${get.translation(id)}`, "（仅你可见）");
			k.popup?.(`得知${get.translation(id)}`);
		},
		knower,
		victim,
		victim.identity
	);
}

/**
 * 亮出所有身份（终局用）
 */
export function showAllIdentities() {
	for (const p of game.players.concat(game.dead || [])) {
		if (!p.identity || !ROLE_IDS.includes(p.identity)) {
			continue;
		}
		p.identityShown = true;
		p.node.identity?.classList.remove("guessing");
		p.setIdentity?.(p.identity);
		if (p.node?.identity) {
			p.node.identity.dataset.color = p.identity;
		}
	}
}

/**
 * 核心胜负：内奸死→主方胜；主公死→反方胜；同死→平局
 * @returns {"lord" | "rebel" | "draw" | null}
 */
export function getCoreWinResult() {
	const zhuAlive = game.hasPlayer(p => p.identity === "zhu");
	const neiAlive = game.hasPlayer(p => p.identity === "nei");
	if (zhuAlive && neiAlive) {
		return null;
	}
	if (!zhuAlive && !neiAlive) {
		return "draw";
	}
	if (!neiAlive) {
		return "lord";
	}
	return "rebel";
}

/**
 * @param {"lord" | "rebel" | "draw"} side
 * @param {Player} [player]
 * @returns {boolean | null} true胜 / false负 / null平局
 */
export function isCampWinner(side, player) {
	const me = player || game.me?._trueMe || game.me;
	if (!me || side === "draw") {
		return null;
	}
	return me.camp === side;
}

/**
 * 标记他人身份用的列表（主忠内反），替代国战猜势力
 * @param {Player} player
 */
export function getRoleIdentityList(player) {
	if (!player || player === game.me) {
		return;
	}
	if (player.identityShown) {
		return;
	}
	// 已通过技能等得知真实身份：不可再改猜标记
	const knownId = game.me?.storage?.sjaKnown?.[player.playerid];
	if (knownId && ROLE_IDS.includes(knownId)) {
		return;
	}
	return {
		zhu: "主",
		zhong: "忠",
		nei: "内",
		fan: "反",
		cai: "猜",
	};
}

/**
 * @param {Record<string, string>} list
 */
export function getRoleIdentityList2(list) {
	for (const i in list) {
		switch (i) {
			case "zhu":
				list[i] = "主公";
				break;
			case "zhong":
				list[i] = "忠臣";
				break;
			case "nei":
				list[i] = "内奸";
				break;
			case "fan":
				list[i] = "反贼";
				break;
			case "cai":
				list[i] = "未知";
				break;
		}
	}
}
