import { lib, game, get } from "noname";

function readHp(info) {
	if (!info) {
		return { hp: 4, maxHp: 4 };
	}
	const raw = info.hp ?? info[2] ?? 4;
	const maxRaw = info.maxHp ?? info.hp ?? info[2] ?? 4;
	return {
		hp: get.infoHp(raw),
		maxHp: get.infoMaxHp(maxRaw),
	};
}

/**
 * 双将体力：主将 + 副将 - 3（主公不加血）
 * @param {Player} player
 */
export function calcDualHp(player) {
	const name1 = player?.name1;
	const name2 = player?.name2;
	if (!name1 || !lib.character[name1]) {
		return null;
	}

	const a = readHp(get.character(name1) || lib.character[name1]);
	if (!name2 || !lib.character[name2]) {
		return { hp: a.hp, maxHp: a.maxHp };
	}
	const b = readHp(get.character(name2) || lib.character[name2]);

	return {
		hp: a.hp + b.hp - 3,
		maxHp: a.maxHp + b.maxHp - 3,
	};
}

/**
 * 在身份分配后、发牌前应用双将体力
 */
export function applyDualHp() {
	for (const player of game.players) {
		const calc = calcDualHp(player);
		if (!calc) {
			continue;
		}

		player.maxHp = Math.max(1, calc.maxHp);
		player.hp = Math.max(1, Math.min(calc.hp, player.maxHp));
		player.singleHp = false;

		if (player.storage?.rawMaxHp != null) {
			player.storage.rawMaxHp = player.maxHp;
			player.storage.rawHp = player.hp;
		}

		player.update?.();
	}

	console.log(
		"[shuangjiang] dualHp:",
		game.players.map(p => ({
			id: p.playerid,
			identity: p.identity,
			name1: p.name1,
			name2: p.name2,
			hp: `${p.hp}/${p.maxHp}`,
		}))
	);
}
