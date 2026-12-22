import { game } from "noname";
import characters, { sort } from "../../mode/shuangjiang/src/character/sja.js";
import intro from "../../mode/shuangjiang/src/character/intro.js";
import skills from "../../mode/shuangjiang/src/skill/character/sja_chars.js";
import names, { sort as label } from "../../mode/shuangjiang/src/translate/character/sja.js";
import descriptions from "../../mode/shuangjiang/src/translate/skill/character/sja_chars.js";

game.import("character", function () {
	return {
		name: "sja",
		connect: true,
		character: { ...characters },
		characterSort: { sja: { [sort]: Object.keys(characters) } },
		characterIntro: { ...intro },
		skill: { ...skills },
		translate: { ...names, ...descriptions, [sort]: label[1] },
	};
});
