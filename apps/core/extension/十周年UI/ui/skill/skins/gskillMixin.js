/**
 * @fileoverview gskill 通用工具函数
 * 提供触屏布局下 gskill 缓存和状态更新的通用逻辑
 */
import { lib, game, ui, get } from "noname";

/**
 * 获取可用技能列表
 * @param {Object} ui - UI对象
 * @returns {Array} 可用技能ID列表
 */
export function getAvailableSkills(ui) {
	const skills = [];
	[ui.skills, ui.skills2, ui.skills3].forEach(s => {
		if (s?.skills) skills.addArray(s.skills);
	});
	return skills;
}

/**
 * 他人暗置技能不展示按钮/标记；自己仍可见可点（发动时会明置对应武将）
 * @param {Object} player
 * @param {string} skillId
 * @returns {boolean}
 */
export function shouldHideUnseenSkill(player, skillId) {
	if (!player || !skillId || !player.hiddenSkills?.includes(skillId)) {
		return false;
	}
	return player !== game.me;
}

/**
 * @param {string} charId
 * @returns {string[]}
 */
function getCharacterExpandedSkills(charId) {
	if (!charId) {
		return [];
	}
	const info = lib.character?.[charId] || get.character?.(charId);
	if (!info) {
		return [];
	}
	const skills = (info.skills || info[3] || []).slice();
	return game.expandSkills(skills);
}

/**
 * 判断技能归属主将 / 副将 / 额外
 * @param {Object} player
 * @param {string} skillId
 * @returns {"primary"|"deputy"|"extra"}
 */
export function resolveSkillGeneralSlot(player, skillId) {
	if (!player || !skillId) {
		return "extra";
	}
	if (!player.name2) {
		return "primary";
	}
	const main = getCharacterExpandedSkills(player.name1);
	const vice = getCharacterExpandedSkills(player.name2);
	const inMain = main.includes(skillId);
	const inVice = vice.includes(skillId);
	if (inMain && !inVice) {
		return "primary";
	}
	if (inVice && !inMain) {
		return "deputy";
	}
	if (inMain && inVice) {
		return "primary";
	}
	return "extra";
}

/**
 * 自己是否为双将座位
 * @param {Object} [player]
 * @returns {boolean}
 */
export function isDualGeneralMe(player = game.me) {
	if (!player || player !== game.me || !player.name2) {
		return false;
	}
	if (typeof get !== "undefined" && get.mode?.() === "shuangjiang") {
		return true;
	}
	return !!(player.classList?.contains("fullskin2") || player.classList?.contains("double-character") || player.dataset?.double === "1");
}

/**
 * 收集容器下的技能按钮（必须是 enable/trigger 的直接子节点，保证皮肤 CSS 的 `>` 选择器生效）
 * @param {HTMLElement} container
 * @returns {HTMLElement[]}
 */
export function collectSkillNodes(container) {
	if (!container) {
		return [];
	}
	// 兼容热更新残留的行包裹：先拆回直接子节点
	container.querySelectorAll(":scope > .sj-skill-row").forEach(row => {
		while (row.firstChild) {
			container.insertBefore(row.firstChild, row);
		}
		row.remove();
	});
	return Array.from(container.children).filter(node => node?.dataset?.id);
}

/**
 * 双将：主将技能在左、副将在右，整行横排；不包额外 DOM（否则十年 UI 按钮样式/点击失效）
 * @param {HTMLElement} skillControl
 */
export function layoutDualGeneralSkills(skillControl) {
	if (!skillControl) {
		return;
	}
	const dual = isDualGeneralMe();
	skillControl.classList.toggle("dual-general-skills", dual);
	ui.arena?.classList.toggle("sj-dual-skills", dual);

	const containers = [skillControl.node?.combined, skillControl.node?.enable, skillControl.node?.trigger].filter(Boolean);
	const slotOrder = { primary: 0, extra: 1, deputy: 2 };

	for (const container of containers) {
		const items = collectSkillNodes(container);
		if (!dual) {
			items.forEach(node => {
				delete node.dataset.general;
			});
			continue;
		}
		items.forEach(node => {
			node.dataset.general = resolveSkillGeneralSlot(game.me, node.dataset.id);
		});
		items
			.slice()
			.sort((a, b) => (slotOrder[a.dataset.general] ?? 1) - (slotOrder[b.dataset.general] ?? 1))
			.forEach(node => container.appendChild(node));
	}
}

/**
 * 更新技能可用状态
 * @param {NodeList|Array} nodes 技能节点列表
 * @param {Array} availableSkills 可用技能ID列表
 * @param {Object} context { lib, game, ui, get, ai, _status }
 */
export function updateSkillUsability(nodes, availableSkills, context) {
	const { lib, game, ui, get, ai, _status } = context;

	Array.from(nodes).forEach(item => {
		const skillId = item.dataset.id;
		let isUsable = availableSkills.includes(skillId);
		if (isUsable && game.me && !lib.skill[skillId]?.enable && get.is.locked(skillId, game.me)) isUsable = false;

		item.classList.toggle("usable", isUsable);
		item.classList.toggle("select", _status.event.skill === skillId);
	});
}

/**
 * 检查 gskill 缓存是否需要更新
 * @param {Array} cachedSkills 当前缓存
 * @param {Array} newSkills 新技能列表
 * @returns {boolean} 是否相同
 */
export function isGSkillCacheSame(cachedSkills, newSkills) {
	if (!newSkills?.length) return !cachedSkills?.length;
	if (!cachedSkills?.length) return false;
	if (cachedSkills.length !== newSkills.length) return false;
	return cachedSkills.every((s, i) => s === newSkills[i]);
}

/**
 * 检查技能是否应该跳过（装备技能过滤）
 * @param {string} skillId 技能ID
 * @param {Array} eSkills 装备技能列表
 * @param {Object} context { lib, game, ui, get, ai, _status }
 * @returns {boolean}
 */
export function shouldSkipEquipSkill(skillId, eSkills, context) {
	const { lib, game, ui, get, ai, _status } = context;
	if (lib.config["extension_十周年UI_aloneEquip"] && eSkills?.length) {
		return game.expandSkills(eSkills.slice()).includes(skillId);
	}
	return false;
}
