import { lib, game, get, _status } from "noname";

/**
 * 随机决定先手（无掷点动画）
 * @returns {Promise<Player>}
 */
export async function rollForFirst() {
	const first = game.players.randomGet();
	const label = first === game.me ? "你" : get.translation(first) || "一名角色";
	game.log(label, "成为先手");
	first.popup?.("先手");
	_status.sjaFirst = first;
	return first;
}

/**
 * 末置位（先手的上家）补偿：多摸 1 或临时防御马
 * 须在 gameDraw 之后调用
 * @param {Player} first
 */
export async function offerLastSeatBonus(first) {
	if (!first || !game.players.includes(first)) {
		return;
	}
	const last = first.previous;
	if (!last || last === first || !last.isIn?.()) {
		return;
	}

	_status.sjaLast = last;
	const who = last === game.me ? "你" : get.translation(last) || "末置位";
	game.log(who, "为末置位，获得开局补偿");

	let choice;
	if (last === game.me && !_status.auto) {
		const result = await last
			.chooseControl("多摸一张牌", "获得临时防御马")
			.set("prompt", "末置位补偿：请选择一项")
			.set("ai", () => (Math.random() < 0.5 ? "多摸一张牌" : "获得临时防御马"))
			.forResult();
		choice = result?.control;
	} else {
		choice = Math.random() < 0.5 ? "多摸一张牌" : "获得临时防御马";
	}

	if (choice === "获得临时防御马") {
		last.addSkill("sja_temp_horse");
		last.popup("临时马");
		game.log(who, "获得了临时防御马（直到其回合开始）");
	} else {
		await last.draw(1);
		game.log(who, "额外摸了一张牌");
	}
}
