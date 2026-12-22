import { lib } from "noname";
const Character = lib.element.Character;

import standard from "../../../../character/standard/character.js";
import sja from "../../../shuangjiang/src/character/sja.js";
import { characterSort } from "../../../../character/standard/sort.js";

/** @type {Record<string, Character>} */
export const pack = {
	gz_shibing1wei: new Character({
		sex: "male",
		group: "wei",
		hp: 0,
		maxHp: 0,
		skills: [],
		isUnseen: true,
	}),
	gz_shibing2wei: new Character({
		sex: "female",
		group: "wei",
		hp: 0,
		maxHp: 0,
		skills: [],
		isUnseen: true,
	}),
	gz_shibing1shu: new Character({
		sex: "male",
		group: "shu",
		hp: 0,
		maxHp: 0,
		skills: [],
		isUnseen: true,
	}),
	gz_shibing2shu: new Character({
		sex: "female",
		group: "shu",
		hp: 0,
		maxHp: 0,
		skills: [],
		isUnseen: true,
	}),
	gz_shibing1wu: new Character({
		sex: "male",
		group: "wu",
		hp: 0,
		maxHp: 0,
		skills: [],
		isUnseen: true,
	}),
	gz_shibing2wu: new Character({
		sex: "female",
		group: "wu",
		hp: 0,
		maxHp: 0,
		skills: [],
		isUnseen: true,
	}),
	gz_shibing1qun: new Character({
		sex: "male",
		group: "qun",
		hp: 0,
		maxHp: 0,
		skills: [],
		isUnseen: true,
	}),
	gz_shibing2qun: new Character({
		sex: "female",
		group: "qun",
		hp: 0,
		maxHp: 0,
		skills: [],
		isUnseen: true,
	}),
	gz_shibing1jin: new Character({
		sex: "male",
		group: "jin",
		hp: 0,
		maxHp: 0,
		skills: [],
		isUnseen: true,
	}),
	gz_shibing2jin: new Character({
		sex: "female",
		group: "jin",
		hp: 0,
		maxHp: 0,
		skills: [],
		isUnseen: true,
	}),
	gz_shibing1ye: new Character({
		sex: "male",
		group: "ye",
		hp: 0,
		maxHp: 0,
		skills: [],
		isUnseen: true,
	}),
	gz_shibing2ye: new Character({
		sex: "female",
		group: "ye",
		hp: 0,
		maxHp: 0,
		skills: [],
		isUnseen: true,
	}),
	gz_shibing1key: new Character({
		sex: "male",
		group: "key",
		hp: 0,
		maxHp: 0,
		skills: [],
		isUnseen: true,
	}),
	gz_shibing2key: new Character({
		sex: "female",
		group: "key",
		hp: 0,
		maxHp: 0,
		skills: [],
		isUnseen: true,
	}),

	...Object.fromEntries(Object.entries(standard).map(([id, info]) => [id, new Character({ ...info, img: `image/character/${id}.jpg` })])),
	...sja,
};

export const sort = { ...characterSort, sja_exclusive: Object.keys(sja) };
