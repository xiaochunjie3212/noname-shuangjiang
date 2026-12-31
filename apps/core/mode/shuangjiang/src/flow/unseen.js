import { lib, game, get } from "noname";

/**
 * 确保开局暗将状态：双将背面 + hiddenSkills 触发器仍在
 *（身份分配/体力应用后调用，防止被冲掉）
 */
export function ensureUnseenState() {
	for (const player of game.players) {
		if (!player?.name1 || !lib.character[player.name1]) {
			continue;
		}

		if (!player._sjaUnseenEnsured) {
			if (!player.classList.contains("unseen") && !player.classList.contains("unseen2")) {
				// 选将流程应已加；若丢失则补回（仅尚未明置过）
				if (!player._mingzhied) {
					player.classList.add("unseen");
					player.classList.add("unseen2");
				}
			}
			player._sjaUnseenEnsured = true;
		}

		// 未明置时强制保持 unknown 势力外观（身份是主忠内反，与势力无关）
		if (!player._mingzhied && (player.isUnseen?.(0) || player.isUnseen?.(1))) {
			if (player.group !== "unknown") {
				player.group = "unknown";
			}
			if (player.node?.campWrap) {
				player.node.campWrap.dataset.camp = "unknown";
			}
			if (player !== game.me) {
				player.stopDynamic?.();
				player.classList.remove("d-skin", "d-skin2");
			}
		}

		const info1 = get.character(player.name1) || lib.character[player.name1];
		const info2 = player.name2 ? get.character(player.name2) || lib.character[player.name2] : null;
		const skills1 = info1?.skills || info1?.[3] || [];
		const skills2 = info2?.skills || info2?.[3] || [];

		if (!Array.isArray(player.hiddenSkills)) {
			player.hiddenSkills = [];
		}

		if (player.isUnseen?.(0)) {
			for (const sk of skills1) {
				if (lib.skill[sk] && !player.hiddenSkills.includes(sk) && !player.hasSkill(sk, null, false, false)) {
					player.hiddenSkills.add(sk);
					player.addSkillTrigger?.(sk, true);
				}
			}
		}
		if (player.name2 && player.isUnseen?.(1)) {
			for (const sk of skills2) {
				if (lib.skill[sk] && !player.hiddenSkills.includes(sk) && !player.hasSkill(sk, null, false, false)) {
					player.hiddenSkills.add(sk);
					player.addSkillTrigger?.(sk, true);
				}
			}
		}
	}
}
