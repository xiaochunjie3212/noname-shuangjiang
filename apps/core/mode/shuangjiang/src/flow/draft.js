import { lib, game, ui, get, _status } from "noname";

const DEAL_NUM = 6;
const KEEP_NUM = 2;
const PASS_EACH = 2;

/**
 * 构建可选武将池
 * @returns {string[]}
 */
export function buildCharacterPool() {
	const chosen = lib.config.continue_name || [];
	const list = [];
	for (const name in lib.character) {
		// 暗三三专属将池：仅 sja_*
		if (!name.startsWith("sja_")) {
			continue;
		}
		if (chosen.includes(name)) {
			continue;
		}
		if (lib.filter.characterDisabled(name)) {
			continue;
		}
		if (get.is.jun?.(name)) {
			continue;
		}
		if (lib.character[name].hasHiddenSkill) {
			continue;
		}
		list.push(name);
	}
	// 专属包尚未凑满时，按发牌量循环填充，避免 6 人×6 候选抽空
	const sorted = list.randomSort();
	const need = Math.max(game.players?.length || 6, 1) * DEAL_NUM;
	if (!sorted.length || sorted.length >= need) {
		return sorted;
	}
	const filled = [];
	while (filled.length < need) {
		filled.push(...sorted);
	}
	return filled.slice(0, need).randomSort();
}

/**
 * @param {string[]} pool
 * @param {number} n
 */
function dealFromPool(pool, n) {
	const hand = [];
	while (hand.length < n && pool.length) {
		hand.push(pool.shift());
	}
	return hand;
}

/**
 * @param {Player} player
 */
function setupUnseen(player) {
	try {
		player.classList.add("unseen");
		player.classList.add("unseen2");

		const info1 = lib.character[player.name1] || get.character(player.name1);
		const info2 = lib.character[player.name2] || get.character(player.name2);
		if (!info1 || !info2) {
			console.warn("[shuangjiang] draft: missing character", player.name1, player.name2);
			return;
		}

		const skills1 = info1.skills || info1[3] || [];
		const skills2 = info2.skills || info2[3] || [];
		player.hiddenSkills = skills1.slice(0);
		for (const sk of skills2) {
			player.hiddenSkills.add(sk);
		}
		for (let j = 0; j < player.hiddenSkills.length; j++) {
			if (!lib.skill[player.hiddenSkills[j]]) {
				player.hiddenSkills.splice(j--, 1);
			}
		}

		// 先清公开名再改势力，避免 camp 仍按原武将势力着色
		player.name1 = player.name1 || player.name;
		player.name = "unknown";
		player.sex = "unknown";
		player.identity = "unknown";
		player.group = "unknown";
		if (player.node?.campWrap) {
			player.node.campWrap.dataset.camp = "unknown";
			const campName = player.node.campWrap.node?.campName;
			if (campName) {
				campName.innerHTML = "";
				campName.style.backgroundImage = "";
			}
		}
		// 他人暗将：停掉动皮；武将名交给 CSS（.unseen）隐藏，明置时再 show，避免一直 .hidden
		if (player !== game.me) {
			player.stopDynamic?.();
			player.classList.remove("d-skin", "d-skin2");
		}
		// 名字节点保持可显示；暗将靠 layout.css 的 visibility 藏，亮将后无需再解 hide
		player.node.name?.show?.();
		player.node.name2?.show?.();

		for (const sk of player.hiddenSkills) {
			try {
				player.addSkillTrigger?.(sk, true);
			} catch (err) {
				console.warn("[shuangjiang] draft: addSkillTrigger failed", player.name1, sk, err);
			}
		}
	} catch (err) {
		console.warn("[shuangjiang] draft: setupUnseen failed", player?.name1, player?.name2, err);
	}
}

/**
 * @param {string[]} list
 * @param {number} n
 */
function randomPick(list, n) {
	return list.slice().randomSort().slice(0, Math.min(n, list.length));
}

/**
 * @param {Player} player
 * @param {string} prompt
 * @param {string[]} list
 * @param {number} num
 * @param {any[]} [extraDialog]
 */
async function chooseChars(player, prompt, list, num, extraDialog) {
	if (!list.length) {
		return [];
	}
	if (player !== game.me || _status.auto) {
		return randomPick(list, num);
	}
	const need = Math.min(num, list.length);
	const createDialog = extraDialog?.length ? extraDialog : [prompt, [list, "character"]];
	const result = await player
		.chooseButton({
			forced: true,
			selectButton: need,
			createDialog,
			ai: () => Math.random(),
		})
		.forResult();
	const links = result?.links || [];
	if (links.length >= need) {
		return links.slice(0, need);
	}
	return randomPick(list, need);
}

/**
 * 终选对话框：分栏标注自己留下 / 上家传来 / 下家传来
 * @param {Player} player
 * @param {string[]} mine
 * @param {string[]} fromPrev 上家传来
 * @param {string[]} fromNext 下家传来
 */
async function chooseFinalWithSources(player, mine, fromPrev, fromNext) {
	const all = [...mine, ...fromPrev, ...fromNext];
	if (player !== game.me || _status.auto) {
		return randomPick(all, KEEP_NUM);
	}

	const dialogParts = ["请选择两张作为主将 / 副将（已按来源分组）"];
	if (mine.length) {
		dialogParts.push("【自己留下】");
		dialogParts.push([mine, "character"]);
	}
	if (fromPrev.length) {
		dialogParts.push("【上家传来】");
		dialogParts.push([fromPrev, "character"]);
	}
	if (fromNext.length) {
		dialogParts.push("【下家传来】");
		dialogParts.push([fromNext, "character"]);
	}

	return chooseChars(player, "", all, KEEP_NUM, dialogParts);
}

function finishDraft() {
	Reflect.set(_status, "_startPlayerNames", {
		name: game.me.name1 || game.me.name,
		name1: game.me.name1,
		name2: game.me.name2,
	});
	for (const player of game.players) {
		try {
			_status.characterlist?.remove?.(player.name1);
			_status.characterlist?.remove?.(player.name2);
			setupUnseen(player);
		} catch (err) {
			console.warn("[shuangjiang] draft: finish player failed", player?.name1, err);
		}
	}
	console.log(
		"[shuangjiang] draft done:",
		game.players.map(p => ({
			id: p.playerid,
			name1: p.name1,
			name2: p.name2,
			unseen: p.classList?.contains("unseen"),
			group: p.group,
		}))
	);
}

/**
 * 完整轮抽：deal(6) → keep(2) → pass(上下家各2) → final(标注来源选2)
 * @param {GameEvent} _event
 */
export async function simpleChooseCharacterContent(_event) {
	ui.arena.classList.add("choose-character");
	game.saveConfig("continue_name");
	lib.init.onfree?.();

	let pool = buildCharacterPool();
	if (_status.brawl?.chooseCharacterFilter) {
		pool = _status.brawl.chooseCharacterFilter(pool);
	}
	Reflect.set(_status, "characterlist", pool.slice(0));
	Reflect.set(_status, "yeidentity", []);

	// 专属将池未齐时允许重复发将，保证每人能发满 DEAL_NUM
	const need = game.players.length * DEAL_NUM;
	if (pool.length && pool.length < need) {
		const base = pool.slice();
		while (pool.length < need) {
			pool = pool.concat(base);
		}
		pool = pool.randomSort();
	}

	const continueNames = lib.config.continue_name || [];
	if (continueNames.length >= 2 && !_status.auto) {
		game.me.init(continueNames[0], continueNames[1], false);
		for (const player of game.players) {
			if (player === game.me) {
				continue;
			}
			const hand = dealFromPool(pool, DEAL_NUM);
			const pick = randomPick(hand, KEEP_NUM);
			if (pick[0] && pick[1]) {
				player.init(pick[0], pick[1], false);
			}
		}
		finishDraft();
		await new Promise(r => setTimeout(r, 400));
		ui.arena.classList.remove("choose-character");
		return;
	}

	const players = game.players.slice();
	/** @type {Map<Player, string[]>} */
	const hands = new Map();
	for (const p of players) {
		hands.set(p, dealFromPool(pool, DEAL_NUM));
	}

	// —— 1) KEEP ——
	/** @type {Map<Player, string[]>} */
	const kept = new Map();
	/** @type {Map<Player, string[]>} */
	const remain = new Map();

	for (const p of players) {
		const hand = hands.get(p) || [];
		const keep = await chooseChars(p, "请留下两张武将牌（其余将传给上下家）", hand, KEEP_NUM);
		kept.set(p, keep);
		remain.set(
			p,
			hand.filter(n => !keep.includes(n))
		);
		if (p === game.me) {
			game.log("你留下了", keep.map(n => `#g${get.translation(n)}`).join("、"));
		}
	}

	// —— 2) PASS：2→上家，2→下家 ——
	/** @type {Map<Player, string[]>} */
	const toPrev = new Map();
	/** @type {Map<Player, string[]>} */
	const toNext = new Map();

	for (const p of players) {
		const rest = remain.get(p) || [];
		let forPrev;
		let forNext;
		if (rest.length <= PASS_EACH) {
			forPrev = rest.slice();
			forNext = [];
		} else if (p === game.me && !_status.auto) {
			forPrev = await chooseChars(p, "请选择两张【传给上家】（其余传给下家）", rest, PASS_EACH);
			forNext = rest.filter(n => !forPrev.includes(n)).slice(0, PASS_EACH);
		} else {
			const shuffled = rest.slice().randomSort();
			forPrev = shuffled.slice(0, PASS_EACH);
			forNext = shuffled.slice(PASS_EACH, PASS_EACH * 2);
		}
		toPrev.set(p, forPrev);
		toNext.set(p, forNext);
		if (p === game.me) {
			game.log(
				"传给上家：",
				forPrev.map(n => `#b${get.translation(n)}`).join("、") || "无",
				"；传给下家：",
				forNext.map(n => `#r${get.translation(n)}`).join("、") || "无"
			);
		}
	}

	// 每人收到：下家→上家 的牌、上家→下家 的牌
	/** @type {Map<Player, { mine: string[], fromPrev: string[], fromNext: string[] }>} */
	const bags = new Map();
	for (const p of players) {
		const fromNext = toPrev.get(p.next) || [];
		const fromPrev = toNext.get(p.previous) || [];
		const mine = kept.get(p) || [];
		bags.set(p, { mine, fromPrev, fromNext });
		if (p === game.me) {
			game.log(
				"收到上家：",
				fromPrev.map(n => `#b${get.translation(n)}`).join("、") || "无",
				"；收到下家：",
				fromNext.map(n => `#r${get.translation(n)}`).join("、") || "无"
			);
		}
	}

	// —— 3) FINAL：分栏选 2 ——
	for (const p of players) {
		const bag = bags.get(p) || { mine: [], fromPrev: [], fromNext: [] };
		const pick = await chooseFinalWithSources(p, bag.mine, bag.fromPrev, bag.fromNext);
		const cand = [...bag.mine, ...bag.fromPrev, ...bag.fromNext];
		const a = pick[0] || cand[0];
		const b = pick[1] || cand[1] || a;
		if (a && b && lib.character[a] && lib.character[b]) {
			p.init(a, b, false);
			if (p === game.me) {
				game.addRecentCharacter?.(a, b);
			}
		}
	}

	finishDraft();
	await new Promise(r => setTimeout(r, 400));
	ui.arena.classList.remove("choose-character");
}
