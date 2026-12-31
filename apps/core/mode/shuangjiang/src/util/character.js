import { lib, get } from "noname";

/**
 * 兼容 Character 实例与旧数组：取武将技能列表
 * @param {string|object} nameOrInfo
 * @returns {string[]}
 */
export function getCharSkills(nameOrInfo) {
	const info = typeof nameOrInfo === "string" ? lib.character[nameOrInfo] || get.character(nameOrInfo) : nameOrInfo;
	if (!info) {
		return [];
	}
	const skills = info.skills || info[3];
	return Array.isArray(skills) ? skills.slice() : [];
}

/**
 * 兼容 Character 实例与旧数组：取武将势力
 * @param {string|object} nameOrInfo
 * @returns {string}
 */
export function getCharGroup(nameOrInfo) {
	const info = typeof nameOrInfo === "string" ? lib.character[nameOrInfo] || get.character(nameOrInfo) : nameOrInfo;
	if (!info) {
		return "unknown";
	}
	return info.group || info[1] || "unknown";
}
