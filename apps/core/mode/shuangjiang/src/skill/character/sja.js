import { game, get } from "noname";
import { learnIdentity } from "../../flow/identity.js";

/** 双将暗三三模式规则技 */
export default {
	sja_temp_horse: {
		mark: true,
		marktext: "马",
		charlotte: true,
		intro: {
			name: "临时防御马",
			content: "其他角色与你计算距离时 +1，直到你的回合开始。",
		},
		mod: {
			globalTo(from, to, distance) {
				if (to.hasSkill("sja_temp_horse") && from !== to) {
					return distance + 1;
				}
			},
		},
		trigger: { player: "phaseBegin" },
		forced: true,
		popup: false,
		async content(event, trigger, player) {
			player.removeSkill("sja_temp_horse");
			game.log(player, "失去了临时防御马");
		},
	},

	/** 被杀到 1 血：仅伤害来源得知身份 */
	_sja_reveal_at_1hp: {
		ruleSkill: true,
		trigger: { player: "damageEnd" },
		forced: true,
		popup: false,
		filter(event, player) {
			if (player.identityShown) {
				return false;
			}
			if (!["zhu", "zhong", "nei", "fan"].includes(player.identity)) {
				return false;
			}
			if (!event.source || event.source === player || !event.source.isIn?.()) {
				return false;
			}
			return player.hp === 1 && player.isAlive();
		},
		async content(event, trigger, player) {
			learnIdentity(trigger.source, player);
		},
	},

	/** 被桃救回：仅出桃者得知身份 */
	_sja_reveal_by_tao: {
		ruleSkill: true,
		trigger: { target: "useCardToTargeted" },
		forced: true,
		popup: false,
		filter(event, player) {
			if (player.identityShown) {
				return false;
			}
			if (!["zhu", "zhong", "nei", "fan"].includes(player.identity)) {
				return false;
			}
			if (get.name(event.card) !== "tao") {
				return false;
			}
			const savior = event.player;
			if (!savior || savior === player || !savior.isIn?.()) {
				return false;
			}
			// 濒死中，或体力已 ≤0/1（含救到一血）
			const dyingEvt = event.getParent?.("dying");
			return Boolean(dyingEvt) || player.hp <= 1;
		},
		async content(event, trigger, player) {
			learnIdentity(trigger.player, player);
		},
	},
};
