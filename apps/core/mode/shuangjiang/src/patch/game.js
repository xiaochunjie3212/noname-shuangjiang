import { lib, game, Game, ui, get, ai, _status } from "noname";
import { showYexingsContent, chooseCharacterOLContent } from "./content.js";
import { getCoreWinResult, isCampWinner, showAllIdentities } from "../flow/identity.js";
import { simpleChooseCharacterContent } from "../flow/draft.js";

/** 仅为国战创建录像处理表，不修改通用处理表。 */
export function createGuozhanVideoContent(base) {
	return {
		...base,
		init(players) {
			base.init.call(this, players);
			for (const [index, player] of game.players.entries()) {
				const seat = /^unknown(\d+)$/.exec(players[index].name);
				player.seatNum = players[index].seatNum ?? (seat ? Number(seat[1]) + 1 : 0);
			}
		},
		swapSeat(content) {
			const player1 = game.playerMap[content[0]];
			const player2 = game.playerMap[content[1]];
			if (player1 && player2) {
				[player1.seatNum, player2.seatNum] = [player2.seatNum, player1.seatNum];
			}
			return base.swapSeat.call(this, content);
		},
		reinit3(source, content) {
			if (source && content && !content.avatar2) {
				source.name1 = content.to;
			}
			return base.reinit3.call(source, source, content);
		},
	};
}

const withoutGouniResultEffect = callback => {
	const old = _status.gz_gouni_checkingResult;
	_status.gz_gouni_checkingResult = true;
	try {
		return callback();
	} finally {
		if (old) {
			_status.gz_gouni_checkingResult = old;
		} else {
			delete _status.gz_gouni_checkingResult;
		}
	}
};

export class GameGuozhan extends Game {
	swapSeat(player1, player2, prompt, behind, noanimate) {
		super.swapSeat(player1, player2, prompt, behind, noanimate);
		for (const player of [player1, player2]) {
			if (player.node.name_seat) {
				player.node.name_seat.innerHTML = get.seatTranslation(player.getSeatNum() - 1);
			}
		}
	}

	/**
	 * 不确定是干啥的，反正恒返回真
	 *
	 * @returns {boolean}
	 */
	canReplaceViewpoint() {
		return true;
	}

	/**
	 * 当野心家未明置主将，且场上只剩副将所属阵容时，野心家可明置主将，并进行”拉拢人心“
	 *
	 * 详情请参阅规则集
	 *
	 * @returns {GameEvent}
	 */
	showYexings() {
		const next = game.createEvent("showYexings", false);

		// 如果已存在展示野心的野心家，则不做处理
		// @ts-expect-error 祖宗之法就是这么写的
		if (_status.showYexings) {
			next.setContent(async () => {
				return;
			});

			return next;
		}

		// @ts-expect-error 祖宗之法就是这么写的
		_status.showYexings = true;
		next.setContent(showYexingsContent);

		return next;
	}

	/**
	 * 获取武将选择
	 *
	 * @author Spmario233
	 * @param {string[]} list - 所有武将的数组
	 * @param {number} num - 选择武将的数量
	 * @returns {string[]} - 最终武将的数组
	 */
	getCharacterChoice(list, num) {
		// 双将暗三三：候选将不按同势力凑对，任意两张都可组合
		const n = Math.max(2, num | 0);
		const choice = list.splice(0, Math.min(n, list.length));
		return choice.randomSort();
	}

	/**
	 * 联机时获取当前玩家的信息
	 *
	 * @returns {Record<string, { identity: string, shown?: number }>} - 玩家信息的对象
	 */
	getState() {
		/** @type {Record<string, { identity: string, shown?: number }>} */
		const state = {};
		for (const playerId in lib.playerOL) {
			var player = lib.playerOL[playerId];
			state[playerId] = {
				identity: player.identity,
				//group:player.group,
				shown: player.ai.shown,
			};
		}
		return state;
	}

	/**
	 * 联机时更新玩家信息
	 *
	 * @param {Record<string, { identity: string, shown?: number }>} state - 玩家信息的对象
	 */
	updateState(state) {
		for (const playerId in state) {
			const player = lib.playerOL[playerId];
			if (player) {
				player.identity = state[playerId].identity;
				//player.group=state[i].group;
				player.ai.shown = state[playerId].shown;
			}
		}
	}

	/**
	 * 联机时获取当前房间的信息
	 *
	 * @param {Dialog} uiintro
	 */
	getRoomInfo(uiintro) {
		var num, last;
		if (lib.configOL.initshow_draw == "off") {
			num = "关闭";
		} else {
			num = { mark: "标记", draw: "摸牌" }[lib.configOL.initshow_draw];
		}
		uiintro.add('<div class="text chat">群雄割据：' + (lib.configOL.separatism ? "开启" : "关闭"));
		uiintro.add('<div class="text chat">首亮奖励：' + num);
		uiintro.add('<div class="text chat">珠联璧合：' + (lib.configOL.zhulian ? "开启" : "关闭"));
		uiintro.add('<div class="text chat">出牌时限：' + lib.configOL.choose_timeout + "秒");
		uiintro.add('<div class="text chat">国战牌堆：' + (lib.configOL.guozhanpile ? "开启" : "关闭"));
		uiintro.add('<div class="text chat">鏖战模式：' + ({ off: "关闭", normal: "原鏖战", jiubian: "九变鏖战" }[lib.configOL.aozhan] || (lib.configOL.aozhan ? "原鏖战" : "关闭")));
		last = uiintro.add('<div class="text chat">观看下家副将：' + (lib.configOL.viewnext ? "开启" : "关闭"));

		// @ts-expect-error 祖宗之法就是这么写的
		last.style.paddingBottom = "8px";
	}

	/**
	 * 为当前对局增加战绩记录
	 *
	 * @param {Boolean} bool - 当前对局是否胜利
	 */
	async addRecord(bool) {
		if (typeof bool !== "boolean") {
			return;
		}

		const data = lib.config.gameRecord.guozhan.data;

		const identity = game.me.identity;
		if (!data[identity]) {
			data[identity] = [0, 0];
		}

		if (bool) {
			++data[identity][0];
		} else {
			++data[identity][1];
		}

		/// 构建战绩记录字符串
		let group = [...lib.group, "ye"];
		// 过滤神和外服势力，以及没有战绩的势力
		group = group.filter(group => group !== "shen" && group !== "western" && data[group]);
		// 将战绩记录转换为字符串
		const strs = group.map(id => {
			const name = get.translation(`${id}2`);
			const [win, lose] = data[id];

			return `${name}: ${win}胜 ${lose}负`;
		});
		const str = strs.join("<br />");

		lib.config.gameRecord.guozhan.str = `${str}<br />`;

		await game.promises.saveConfig("gameRecord", lib.config.gameRecord);
	}

	/**
	 * 获取可标记的身份列表（双将暗三三：主忠内反）
	 * 不依赖暗将状态——未公开身份的玩家都可以猜
	 *
	 * @param {Player} player
	 * @returns {Record<string, string> | void}
	 */
	getIdentityList(player) {
		if (!player || player === game.me) {
			return;
		}
		if (player.identityShown) {
			return;
		}
		return {
			zhu: "主",
			zhong: "忠",
			nei: "内",
			fan: "反",
			cai: "猜",
		};
	}

	/**
	 * @param {Record<string, string>} list
	 */
	getIdentityList2(list) {
		for (const i in list) {
			switch (i) {
				case "zhu":
					list[i] = "主公";
					break;
				case "zhong":
					list[i] = "忠臣";
					break;
				case "nei":
					list[i] = "内奸";
					break;
				case "fan":
					list[i] = "反贼";
					break;
				case "cai":
					list[i] = "未知";
					break;
			}
		}
	}

	/**
	 * 获取当前对局对应录像的名称
	 *
	 * @returns {[name: string, situation: string]}
	 */
	getVideoName() {
		var str = get.translation(game.me.name1) + "/" + get.translation(game.me.name2);
		// @ts-expect-error 祖宗之法就是这么写的
		var str2 = _status.separatism
			? get.modetrans({
					mode: lib.config.mode,
					separatism: true,
				})
			: get.cnNumber(parseInt(get.config("player_number"))) + "人" + get.translation(lib.config.mode);
		if (game.me.identity == "ye") {
			str2 += " - 野心家";
		}
		return [str, str2];
	}

	/**
	 * 显示所有玩家的身份（终局）
	 *
	 * @param {boolean} started
	 */
	showIdentity(started) {
		if (game.phaseNumber == 0 && !started) {
			return;
		}
		showAllIdentities();
		for (const p of game.players.concat(game.dead || [])) {
			p.showCharacter?.(2, false);
		}
	}

	/**
	 * 死亡后检查是否已分出核心胜负
	 */
	tryResult() {
		return withoutGouniResultEffect(() => {
			const result = getCoreWinResult();
			if (!result) {
				return;
			}
			// @ts-expect-error 祖宗之法就是这么写的
			_status.sjaWinSide = result;
			game.checkResult();
		});
	}

	/**
	 * 核心胜负结算：内奸死→主方；主公死→反方；同死→平局
	 */
	checkResult() {
		return withoutGouniResultEffect(() => {
			// @ts-expect-error 祖宗之法就是这么写的
			const result = _status.sjaWinSide || getCoreWinResult();
			if (!result) {
				return;
			}
			// @ts-expect-error 祖宗之法就是这么写的
			_status.overing = true;
			game.showIdentity(true);

			const win = isCampWinner(result);
			if (result === "draw" || win === null) {
				game.over("游戏平局");
			} else {
				game.over(win);
			}
		});
	}

	/**
	 * 联机：指定玩家是否胜利
	 * @param {Player} player
	 * @returns {boolean}
	 */
	checkOnlineResult(player) {
		return withoutGouniResultEffect(() => {
			// @ts-expect-error 祖宗之法就是这么写的
			const result = _status.sjaWinSide || getCoreWinResult();
			if (!result || result === "draw") {
				return false;
			}
			return isCampWinner(result, player) === true;
		});
	}

	chooseCharacter() {
		const next = game.createEvent("chooseCharacter");
		next.set("showConfig", true);
		next.setContent(simpleChooseCharacterContent);
		return next;
	}

	chooseCharacterOL() {
		var next = game.createEvent("chooseCharacter");
		next.setContent(chooseCharacterOLContent);
		return next;
	}

	/**
	 * 类型兼容版本
	 *
	 * @param {string} type
	 * @param {Player?} player
	 * @param {any} [content]
	 * @returns
	 */
	// @ts-expect-error 祖宗之法就是这么写的
	addVideo(type, player, content) {
		// @ts-expect-error 祖宗之法就是这么写的
		return super.addVideo(type, player, content);
	}
}

/**
 * `Game#broadcast`的类型兼容版本
 *
 * 未来或许会移动到别的地方，但目前先直接放国战里
 *
 * @template {(...args: any[]) => unknown} T
 * @param {T} func
 * @param {Parameters<T>} args
 */
export function broadcast(func, ...args) {
	// @ts-expect-error 类型就是这么写的
	return game.broadcast(func, ...args);
}

/**
 * `Game#broadcastAll`的类型兼容版本
 *
 * 未来或许会移动到别的地方，但目前先直接放国战里
 *
 * @template {(...args: any[]) => unknown} T
 * @param {T} func
 * @param {Parameters<T>} args
 */
export function broadcastAll(func, ...args) {
	// @ts-expect-error 类型就是这么写的
	return game.broadcastAll(func, ...args);
}
