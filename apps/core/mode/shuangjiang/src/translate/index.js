import card from "./card/index.js";
import character from "./character/index.js";
import skill from "./skill/index.js";
import rest from "./rest.js";

export default {
	yexinjia_mark: "野心家",

	bumingzhi: "不明置",
	mingzhizhujiang: "明置主将",
	mingzhifujiang: "明置副将",
	tongshimingzhi: "同时明置",
	mode_guozhan_character_config: "暗三三武将",
	_zhenfazhaohuan: "阵法召唤",
	_zhenfazhaohuan_info: "由拥有阵法技的角色发起，满足此阵法技条件的未确定势力角色均可按逆时针顺序依次明置其一张武将牌(响应阵法召唤)，以发挥阵法技的效果。",

	sja_temp_horse: "临时马",
	sja_temp_horse_info: "其他角色与你计算距离时 +1，直到你的回合开始。",
	_sja_reveal_at_1hp: "1血知情",
	_sja_reveal_at_1hp_info: "当你受到伤害后体力值为 1 时，仅伤害来源得知你的身份。",
	_sja_reveal_by_tao: "桃救知情",
	_sja_reveal_by_tao_info: "当其他角色对濒危的你使用【桃】时，仅该角色得知你的身份。",

	...rest,
	...card,
	...character,
	...skill,
};

export { default as dynamic } from "./dynamic.js";
