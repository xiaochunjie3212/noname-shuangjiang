import sja, { sort as sjaSort } from "./sja.js";

export default {
	[sjaSort[0]]: sjaSort[1],
	...sja,
};
