import { lib, game, ui, get, ai, _status } from "noname";

const jiubianQizhenNames = ["zhanshejian", "yangsuiqiang", "huohuanyi", "baiqilin", "tianlu", "yingwubei", "dunjiatianshu", "jiuzhouding"];
const isJiubianQizhen = card => get.cardtag(card, "qizhen") || get.cardtag(card, "gz_qizhen");
const markJiubianQizhen = card => {
	if (!card || !jiubianQizhenNames.includes(card.name)) return;
	if (!Array.isArray(card.cardtags)) card.cardtags = [];
	if (!card.cardtags.includes("qizhen")) card.cardtags.push("qizhen");
	if (!card.cardtags.includes("gz_qizhen")) card.cardtags.push("gz_qizhen");
};
const syncJiubianQizhenTags = () => {
	for (const node of [ui.cardPile, ui.discardPile, ui.ordering]) {
		if (!node) continue;
		for (const card of Array.from(node.childNodes)) {
			markJiubianQizhen(card);
		}
	}
	for (const player of game.players || []) {
		for (const card of player.getCards("hej")) {
			markJiubianQizhen(card);
		}
	}
};
const guozhanAozhanEvents = ["_aozhan_event_bujinzetui", "_aozhan_event_shengzheweiwang", "_aozhan_event_jili", "_aozhan_event_huoqi", "_aozhan_event_luoshi", "_aozhan_event_jianli"];
const initGuozhanAozhanEvents = () => {
	if (!Array.isArray(_status.gzAozhanEventDeck)) {
		_status.gzAozhanEventDeck = guozhanAozhanEvents.slice().randomSort();
	}
	if (!Array.isArray(_status.gzAozhanEventDiscard)) {
		_status.gzAozhanEventDiscard = [];
	}
};
const drawGuozhanAozhanEvent = () => {
	initGuozhanAozhanEvents();
	if (_status.gzAozhanCurrentEvent) {
		_status.gzAozhanEventDiscard.add(_status.gzAozhanCurrentEvent);
		delete _status.gzAozhanCurrentEvent;
	}
	if (!_status.gzAozhanEventDeck.length) {
		_status.gzAozhanEventDeck = _status.gzAozhanEventDiscard.slice().randomSort();
		_status.gzAozhanEventDiscard.length = 0;
	}
	if (!_status.gzAozhanEventDeck.length) {
		return null;
	}
	return (_status.gzAozhanCurrentEvent = _status.gzAozhanEventDeck.shift());
};
const getGuozhanAozhanMode = () => {
	const config = _status.connectMode ? lib.configOL.aozhan : get.config("aozhan");
	if (config === true) return "normal";
	if (config === false || config == "off" || config == "disabled") return "off";
	return config || "off";
};
const isJiubianAozhan = () => _status._aozhan && _status._aozhanMode == "jiubian";
const isJiubianCardRuleActive = () => _status.mode == "jiubian" || isJiubianAozhan() || (get.mode() == "guozhan" && jiubianQizhenNames.some(name => lib.card[name]));
const isGuozhanAozhanEvent = name => isJiubianAozhan() && _status.gzAozhanCurrentEvent == name;
const guozhanZhenfaEnabled = () => game.players.length >= (_status.mode == "jiubian" ? 3 : 4);
const getGuozhanAozhanTreasureCards = () => {
	const cards = [];
	for (let i = 0; i < ui.discardPile.childElementCount; i++) {
		const card = ui.discardPile.childNodes[i];
		if (isJiubianQizhen(card)) {
			cards.push(card);
		}
	}
	return cards;
};

export default {
	_mingzhisuodingji: {
		mode: ["guozhan", "shuangjiang"],
		enable: "phaseUse",
		filter(event, player) {
			if (player.hasSkillTag("nomingzhi", false, null, true)) {
				return false;
			}
			// 双将暗三三：改用顶部「亮将」按钮随时明置，不再走技能栏
			if (get.mode() === "shuangjiang") {
				return false;
			}
			let bool = false;
			const skillm = lib.character[player.name1]?.skills || lib.character[player.name1]?.[3] || [];
			const skillv = lib.character[player.name2]?.skills || lib.character[player.name2]?.[3] || [];
			if (player.isUnseen(0)) {
				for (const skillName of skillm) {
					if (get.is.locked(skillName)) {
						bool = true;
					}
				}
			}
			if (player.isUnseen(1)) {
				for (const skillName of skillv) {
					if (get.is.locked(skillName)) {
						bool = true;
					}
				}
			}
			return bool;
		},
		popup: false,
		async content(event, trigger, player) {
			const choice = [];
			if (get.mode() === "shuangjiang") {
				if (player.isUnseen(0)) {
					choice.push("明置主将");
				}
				if (player.isUnseen(1)) {
					choice.push("明置副将");
				}
			} else {
				const skillm = lib.character[player.name1]?.skills || lib.character[player.name1]?.[3] || [];
				const skillv = lib.character[player.name2]?.skills || lib.character[player.name2]?.[3] || [];
				if (player.isUnseen(0)) {
					for (const skillName of skillm) {
						if (get.is.locked(skillName) && !choice.includes("明置主将")) {
							choice.push("明置主将");
						}
					}
				}
				if (player.isUnseen(1)) {
					for (const skillName of skillv) {
						if (get.is.locked(skillName) && !choice.includes("明置副将")) {
							choice.push("明置副将");
						}
					}
				}
			}
			if (choice.length === 2) {
				choice.push("全部明置");
			}
			if (!choice.length) {
				return;
			}
			const result = await player.chooseControl({ controls: choice }).forResult();
			if (result.control) {
				switch (result.control) {
					case "取消":
						break;
					case "明置主将":
						player.showCharacter(0);
						break;
					case "明置副将":
						player.showCharacter(1);
						break;
					case "全部明置":
						player.showCharacter(2);
						break;
				}
			}
		},
		ai: {
			order: 11,
			result: {
				player: -99,
			},
		},
	},
	_viewnext: {
		trigger: {
			global: "gameDrawBefore",
		},
		silent: true,
		popup: false,
		forced: true,
		filter() {
			if (_status.connectMode && !lib.configOL.viewnext) {
				return false;
			} else if (!_status.connectMode && !get.config("viewnext")) {
				return false;
			}
			return game.players.length > 1;
		},
		async content(event, trigger, player) {
			const target = player.getNext();
			await player.viewCharacter(target, 1);
		},
	},
	_aozhan_judge: {
		trigger: {
			player: "phaseBefore",
		},
		forced: true,
		priority: 22,
		filter(event, player) {
			if (get.mode() !== "guozhan") {
				return false;
			}
			if (getGuozhanAozhanMode() == "off") {
				return false;
			}
			if (_status._aozhan) {
				return false;
			}
			if (game.players.length > 4) {
				return false;
			}
			if (game.players.length > 3 && game.players.length + game.dead.length <= 7) {
				return false;
			}
			for (let i = 0; i < game.players.length; i++) {
				for (let j = i + 1; j < game.players.length; j++) {
					if (game.players[i].isFriendOf(game.players[j])) {
						return false;
					}
				}
			}
			return true;
		},
		async content(event, trigger, player) {
			let color = get.groupnature(player.group, "raw");
			if (player.isUnseen()) {
				color = "fire";
			}
			player.$fullscreenpop("鏖战模式", color);
			const config = _status.connectMode ? lib.configOL.aozhan : get.config("aozhan");
			const mode = config === true ? "normal" : config === false || config == "off" || config == "disabled" ? "off" : config || "off";
			game.broadcastAll(function (mode) {
				const getAozhanBox = () => {
					if (!ui.aozhan) ui.aozhan = ui.create.div("", ui.window);
					ui.aozhan.classList.remove("touchinfo", "left");
					ui.aozhan.classList.add("gz-aozhan-box");
					const currentLeft = ui.aozhan.style.left;
					const currentTop = ui.aozhan.style.top;
					ui.aozhan.style.cssText = "position:absolute;z-index:12;left:24px;top:118px;box-sizing:border-box;width:270px;height:auto;min-height:0;padding:0;color:#f5e9cf;text-align:left;line-height:1.45;font-size:14px;font-family:xinwei,serif;text-shadow:0 1px 2px #000,0 0 4px #000;white-space:normal;overflow:visible;pointer-events:auto;cursor:move;user-select:none;touch-action:none;background:transparent;border:0;box-shadow:none;";
					if (currentLeft) ui.aozhan.style.left = currentLeft;
					if (currentTop) ui.aozhan.style.top = currentTop;
					if (!ui.aozhan._gzAozhanDraggable) {
						ui.aozhan._gzAozhanDraggable = true;
						let dragInfo = null;
						const setPosition = (left, top) => {
							const maxLeft = Math.max(0, ui.window.offsetWidth - ui.aozhan.offsetWidth - 4);
							const maxTop = Math.max(0, ui.window.offsetHeight - ui.aozhan.offsetHeight - 4);
							ui.aozhan.style.transition = "none";
							ui.aozhan.style.animation = "none";
							ui.aozhan.style.transform = "none";
							ui.aozhan.style.left = `${Math.max(4, Math.min(maxLeft, left))}px`;
							ui.aozhan.style.top = `${Math.max(4, Math.min(maxTop, top))}px`;
						};
						const saved = (() => {
							try {
								return JSON.parse(localStorage.getItem("jiubian_aozhan_box_position") || "null");
							} catch (e) {
								return null;
							}
						})();
						requestAnimationFrame(() => {
							if (saved && typeof saved.left == "number" && typeof saved.top == "number") {
								setPosition(saved.left, saved.top);
							}
						});
						const stopDrag = () => {
							document.removeEventListener("pointermove", onMove);
							document.removeEventListener("pointerup", onUp);
							document.removeEventListener("pointercancel", stopDrag);
						};
						const onMove = e => {
							if (!dragInfo) return;
							setPosition(dragInfo.left + e.clientX - dragInfo.x, dragInfo.top + e.clientY - dragInfo.y);
							e.preventDefault();
							e.stopPropagation();
						};
						const onUp = e => {
							if (!dragInfo) return;
							dragInfo = null;
							stopDrag();
							ui.aozhan.releasePointerCapture?.(e.pointerId);
							try {
								localStorage.setItem("jiubian_aozhan_box_position", JSON.stringify({ left: parseFloat(ui.aozhan.style.left) || 0, top: parseFloat(ui.aozhan.style.top) || 0 }));
							} catch (e) {}
							e.preventDefault();
							e.stopPropagation();
						};
						ui.aozhan.addEventListener("pointerdown", e => {
							if (e.button && e.button != 0) return;
							ui.aozhan.setPointerCapture?.(e.pointerId);
							ui.aozhan.style.transition = "none";
							ui.aozhan.style.animation = "none";
							ui.aozhan.style.transform = "none";
							dragInfo = {
								x: e.clientX,
								y: e.clientY,
								left: parseFloat(ui.aozhan.style.left) || ui.aozhan.offsetLeft,
								top: parseFloat(ui.aozhan.style.top) || ui.aozhan.offsetTop,
							};
							document.addEventListener("pointermove", onMove);
							document.addEventListener("pointerup", onUp);
							document.addEventListener("pointercancel", stopDrag);
							e.preventDefault();
							e.stopPropagation();
						});
					}
					return ui.aozhan;
				};
				const setInfo = name => {
					if (ui.gzAozhanRefresh) clearInterval(ui.gzAozhanRefresh);
					delete ui.gzAozhanRefresh;
					if (ui.gzAozhanMask) ui.gzAozhanMask.delete();
					if (ui.gzAozhanEventInfo) ui.gzAozhanEventInfo.delete();
					const node = getAozhanBox();
					const title = name ? get.translation(name) : "未翻开";
					const info = name ? lib.translate[name + "_info"] || "" : "";
					ui.aozhan.style.display = "";
					ui.aozhan.style.visibility = "";
					node.innerHTML = '<div style="position:static;margin:0 0 6px 0;font-weight:bold;color:#ffe0a0;text-align:center;line-height:1.35;">场景牌：' + title + "</div>" + (info ? '<div style="position:static;margin-top:5px;font-size:13px;line-height:1.45;white-space:normal;">' + info + "</div>" : "");
				};
				_status._aozhan = true;
				_status._aozhanMode = mode;
				getAozhanBox().innerHTML = '<div style="position:static;margin:0;font-weight:bold;color:#ffe0a0;text-align:center;line-height:1.35;">' + (mode == "jiubian" ? "九变鏖战" : "鏖战模式") + "</div>";
				if (mode == "jiubian" || _status.gzAozhanCurrentEvent) {
					setInfo(_status.gzAozhanCurrentEvent);
				}
				if (ui.time3) {
					ui.time3.style.display = "none";
				}
				ui.aozhanInfo = ui.create.system(mode == "jiubian" ? "九变鏖战" : "鏖战模式", null, true);
				lib.setPopped(
					ui.aozhanInfo,
					() => {
						var uiintro = ui.create.dialog("hidden");
						uiintro.add(mode == "jiubian" ? "九变鏖战" : "鏖战模式");
						var list = ["当游戏中仅剩四名或更少角色时（七人以下游戏时改为三名或更少），若此时全场没有超过一名势力相同的角色，则从一个新的回合开始，游戏进入鏖战模式直至游戏结束。"];
						if (mode == "jiubian") {
							list.push("在九变鏖战下，任何角色均不是非转化的【桃】的合法目标。【桃】可以被当做【酒】使用或打出。");
							list.push("每轮开始时，翻开一张鏖战事件牌并执行对应效果。事件牌堆全部翻开后，重新洗混。");
						} else {
							list.push("在鏖战模式下，【桃】只能当做【杀】或【闪】使用或打出，不能用来回复体力。");
						}
						list.push("进入鏖战模式后，即使之后有两名或者更多势力相同的角色出现，仍然不会取消鏖战模式。");
						var intro = '<ul style="text-align:left;margin-top:0;width:450px">';
						for (var i = 0; i < list.length; i++) {
							intro += "<li>" + list[i];
						}
						intro += "</ul>";
						uiintro.add(`<div class="text center">${intro}</div>`);
						let ul = uiintro.querySelector("ul");
						if (ul) {
							ul.style.width = "180px";
						}
						uiintro.add(ui.create.div(".placeholder"));
						return uiintro;
					},
					250
				);
				game.playBackgroundMusic();
				if (mode == "jiubian") {
					lib.init.sheet(`
						.card[data-card-name = "tao"]>.image {
							background-image: url(${lib.assetURL}image/card/jiu.png) !important;
						}
					`);
				}
			}, mode);
			game.addGlobalSkill(mode == "jiubian" ? "aozhan_jiubian" : "aozhan");
			if (mode == "jiubian") {
				lib.skill._aozhan_event_round.initEvents();
			}
		},
	},
	_aozhan_event_round: {
		ruleSkill: true,
		trigger: { global: "roundStart" },
		forced: true,
		popup: false,
		filter(event) {
			return isJiubianAozhan() && !event._aozhan_event_round_effected;
		},
		initEvents: initGuozhanAozhanEvents,
		drawEvent: drawGuozhanAozhanEvent,
		isEvent: isGuozhanAozhanEvent,
		getTreasureCards: getGuozhanAozhanTreasureCards,
		async content(event, trigger, player) {
			if (trigger._aozhan_event_round_effected) return;
			trigger._aozhan_event_round_effected = true;
			const name = lib.skill._aozhan_event_round.drawEvent();
			if (!name) {
				return;
			}
			game.log("鏖战事件", "#y" + get.translation(name));
			game.broadcastAll(name => {
				const eventInfo = lib.translate[name + "_info"] || "";
				const getAozhanBox = () => {
					if (!ui.aozhan) ui.aozhan = ui.create.div("", ui.window);
					ui.aozhan.classList.remove("touchinfo", "left");
					ui.aozhan.classList.add("gz-aozhan-box");
					const currentLeft = ui.aozhan.style.left;
					const currentTop = ui.aozhan.style.top;
					ui.aozhan.style.cssText = "position:absolute;z-index:12;left:24px;top:118px;box-sizing:border-box;width:270px;height:auto;min-height:0;padding:0;color:#f5e9cf;text-align:left;line-height:1.45;font-size:14px;font-family:xinwei,serif;text-shadow:0 1px 2px #000,0 0 4px #000;white-space:normal;overflow:visible;pointer-events:auto;cursor:move;user-select:none;touch-action:none;background:transparent;border:0;box-shadow:none;";
					if (currentLeft) ui.aozhan.style.left = currentLeft;
					if (currentTop) ui.aozhan.style.top = currentTop;
					if (!ui.aozhan._gzAozhanDraggable) {
						ui.aozhan._gzAozhanDraggable = true;
						let dragInfo = null;
						const setPosition = (left, top) => {
							const maxLeft = Math.max(0, ui.window.offsetWidth - ui.aozhan.offsetWidth - 4);
							const maxTop = Math.max(0, ui.window.offsetHeight - ui.aozhan.offsetHeight - 4);
							ui.aozhan.style.transition = "none";
							ui.aozhan.style.animation = "none";
							ui.aozhan.style.transform = "none";
							ui.aozhan.style.left = `${Math.max(4, Math.min(maxLeft, left))}px`;
							ui.aozhan.style.top = `${Math.max(4, Math.min(maxTop, top))}px`;
						};
						const saved = (() => {
							try {
								return JSON.parse(localStorage.getItem("jiubian_aozhan_box_position") || "null");
							} catch (e) {
								return null;
							}
						})();
						requestAnimationFrame(() => {
							if (saved && typeof saved.left == "number" && typeof saved.top == "number") {
								setPosition(saved.left, saved.top);
							}
						});
						const stopDrag = () => {
							document.removeEventListener("pointermove", onMove);
							document.removeEventListener("pointerup", onUp);
							document.removeEventListener("pointercancel", stopDrag);
						};
						const onMove = e => {
							if (!dragInfo) return;
							setPosition(dragInfo.left + e.clientX - dragInfo.x, dragInfo.top + e.clientY - dragInfo.y);
							e.preventDefault();
							e.stopPropagation();
						};
						const onUp = e => {
							if (!dragInfo) return;
							dragInfo = null;
							stopDrag();
							ui.aozhan.releasePointerCapture?.(e.pointerId);
							try {
								localStorage.setItem("jiubian_aozhan_box_position", JSON.stringify({ left: parseFloat(ui.aozhan.style.left) || 0, top: parseFloat(ui.aozhan.style.top) || 0 }));
							} catch (e) {}
							e.preventDefault();
							e.stopPropagation();
						};
						ui.aozhan.addEventListener("pointerdown", e => {
							if (e.button && e.button != 0) return;
							ui.aozhan.setPointerCapture?.(e.pointerId);
							ui.aozhan.style.transition = "none";
							ui.aozhan.style.animation = "none";
							ui.aozhan.style.transform = "none";
							dragInfo = {
								x: e.clientX,
								y: e.clientY,
								left: parseFloat(ui.aozhan.style.left) || ui.aozhan.offsetLeft,
								top: parseFloat(ui.aozhan.style.top) || ui.aozhan.offsetTop,
							};
							document.addEventListener("pointermove", onMove);
							document.addEventListener("pointerup", onUp);
							document.addEventListener("pointercancel", stopDrag);
							e.preventDefault();
							e.stopPropagation();
						});
					}
					return ui.aozhan;
				};
				const setInfo = name => {
					if (ui.gzAozhanRefresh) clearInterval(ui.gzAozhanRefresh);
					delete ui.gzAozhanRefresh;
					if (ui.gzAozhanMask) ui.gzAozhanMask.delete();
					if (ui.gzAozhanEventInfo) ui.gzAozhanEventInfo.delete();
					const node = getAozhanBox();
					ui.aozhan.style.display = "";
					ui.aozhan.style.visibility = "";
					node.innerHTML = '<div style="position:static;margin:0 0 6px 0;font-weight:bold;color:#ffe0a0;text-align:center;line-height:1.35;">场景牌：' + get.translation(name) + "</div>" + (eventInfo ? '<div style="position:static;margin-top:5px;font-size:13px;line-height:1.45;white-space:normal;">' + eventInfo + "</div>" : "");
				};
				if (ui.aozhanInfo) {
					ui.aozhanInfo.innerHTML = get.translation(name);
				}
				if (ui.aozhan) {
					ui.aozhan.style.display = "";
				}
				setInfo(name);
			}, name);
			await game.delayx();
			if (name == "_aozhan_event_luoshi") {
				const targets = game.filterPlayer(current => current.isAlive() && !current.isUnseen());
				for (const target of targets) {
					await target.changeVice().set("repeat", true);
				}
			}
		},
	},
	_aozhan_event_bujinzetui_effect: {
		ruleSkill: true,
		trigger: { global: "phaseJieshuBegin" },
		forced: true,
		filter(event, player) {
			return lib.skill._aozhan_event_round.isEvent("_aozhan_event_bujinzetui") && event.player.isAlive() && !event.player.hasHistory("sourceDamage") && !event._aozhan_event_bujinzetui_effected;
		},
		async content(event, trigger, player) {
			if (trigger._aozhan_event_bujinzetui_effected) return;
			trigger._aozhan_event_bujinzetui_effected = true;
			await trigger.player.loseHp();
		},
	},
	_aozhan_event_shengzheweiwang_effect: {
		ruleSkill: true,
		trigger: { global: "dieAfter" },
		forced: true,
		filter(event, player) {
			return lib.skill._aozhan_event_round.isEvent("_aozhan_event_shengzheweiwang") && event.source && event.source.isAlive() && !event._aozhan_event_shengzheweiwang_effected;
		},
		async content(event, trigger, player) {
			if (trigger._aozhan_event_shengzheweiwang_effected) return;
			trigger._aozhan_event_shengzheweiwang_effected = true;
			trigger.source.addMark("_aozhan_event_shengzheweiwang_mark", 1, false);
			game.log(trigger.source, "的摸牌阶段摸牌数", "#g+3");
		},
	},
	_aozhan_event_shengzheweiwang_draw: {
		ruleSkill: true,
		trigger: { player: "phaseDrawBegin2" },
		forced: true,
		filter(event, player) {
			return !event.numFixed && player.countMark("_aozhan_event_shengzheweiwang_mark") > 0 && !event._aozhan_event_shengzheweiwang_draw_effected;
		},
		async content(event, trigger, player) {
			if (trigger._aozhan_event_shengzheweiwang_draw_effected) return;
			trigger._aozhan_event_shengzheweiwang_draw_effected = true;
			trigger.num += 3 * player.countMark("_aozhan_event_shengzheweiwang_mark");
		},
	},
	_aozhan_event_jili_effect: {
		ruleSkill: true,
		mod: {
			cardUsable(card) {
				if (lib.skill._aozhan_event_round.isEvent("_aozhan_event_jili") && card.name == "sha") {
					return Infinity;
				}
			},
			targetInRange(card) {
				if (lib.skill._aozhan_event_round.isEvent("_aozhan_event_jili") && card.name == "sha") {
					return true;
				}
			},
		},
	},
	_aozhan_event_huoqi_effect: {
		ruleSkill: true,
		trigger: { global: "damageBegin1" },
		forced: true,
		filter() {
			return lib.skill._aozhan_event_round.isEvent("_aozhan_event_huoqi");
		},
		async content(event, trigger, player) {
			if (trigger._aozhan_event_huoqi_effected) return;
			trigger._aozhan_event_huoqi_effected = true;
			trigger.num++;
		},
		ai: {
			effect: {
				target(card) {
					if (lib.skill._aozhan_event_round.isEvent("_aozhan_event_huoqi") && get.tag(card, "damage")) {
						return [1, -1];
					}
				},
			},
		},
	},
	_aozhan_event_jianli_effect: {
		ruleSkill: true,
		trigger: { player: "phaseDrawBegin1" },
		filter(event, player) {
			return lib.skill._aozhan_event_round.isEvent("_aozhan_event_jianli") && lib.skill._aozhan_event_round.getTreasureCards().length > 0 && !event._aozhan_event_jianli_effected;
		},
		async cost(event, trigger, player) {
			trigger._aozhan_event_jianli_effected = true;
			event.result = await player
				.chooseBool({ prompt: "是否跳过摸牌阶段，获得弃牌堆中至多两张奇珍牌？" })
				.set("ai", () => true)
				.forResult();
		},
		async content(event, trigger, player) {
			if (trigger._aozhan_event_jianli_done) return;
			trigger._aozhan_event_jianli_done = true;
			trigger.cancel();
			game.log(player, "跳过了", "#y摸牌阶段");
			const cards = lib.skill._aozhan_event_round.getTreasureCards();
			if (!cards.length) {
				return;
			}
			const result = await player
				.chooseCardButton({ prompt: "贱礼：获得弃牌堆中至多两张奇珍牌", cards: cards, select: [1, Math.min(2, cards.length)] })
				.set("ai", button => get.value(button.link))
				.forResult();
			if (result.bool) {
				await player.gain({ cards: result.links, animate: "gain2" });
			}
		},
	},
	_guozhan_marks: {
		ruleSkill: true,
		enable: "phaseUse",
		filter(event, player) {
			return ["yexinjia", "xianqu", "yinyang", "zhulianbihe"].some(mark => player.hasMark(`${mark}_mark`));
		},
		chooseButton: {
			dialog(event, player) {
				return ui.create.dialog("###国战标记###弃置一枚对应的标记，发动其对应的效果");
			},
			chooseControl(event, player) {
				const list = [];
				const bool = player.hasMark("yexinjia_mark");
				if (bool || player.hasMark("xianqu_mark")) {
					list.push("先驱");
				}
				if (bool || player.hasMark("zhulianbihe_mark")) {
					list.push("珠联(摸牌)");
					if (event.filterCard({ name: "tao", isCard: true }, player, event)) {
						list.push("珠联(桃)");
					}
				}
				if (bool || player.hasMark("yinyang_mark")) {
					list.push("阴阳鱼");
				}
				list.push("cancel2");
				return list;
			},
			check() {
				const player = get.player();
				const bool = player.hasMark("yexinjia_mark");
				const evt = get.event().getParent();
				if ((bool || player.hasMark("xianqu_mark")) && !player.hasSkillTag("keepXianqu", false, null, true) && 4 - player.countCards("h") > 1) {
					return "先驱";
				}
				if (bool || player.hasMark("zhulianbihe_mark")) {
					if (evt.filterCard({ name: "tao", isCard: true }, player, evt) && get.effect_use(player, { name: "tao" }, player) > 0) {
						return "珠联(桃)";
					}
					if (
						player.getHandcardLimit() - player.countCards("h") > 1 &&
						!game.hasPlayer(current => {
							return current !== player && current.isFriendOf(player) && current.hp + current.countCards("h", "shan") <= 2;
						})
					) {
						return "珠联(摸牌)";
					}
				}
				if (player.hasMark("yinyang_mark") && player.getHandcardLimit() - player.countCards("h") > 0) {
					return "阴阳鱼";
				}
				return "cancel2";
			},
			backup(result, player) {
				switch (result.control) {
					case "珠联(桃)":
						return get.copy(lib.skill._zhulianbihe_mark_tao);
					case "珠联(摸牌)":
						return {
							async content(event, trigger, player) {
								await player.draw(2);
								player.removeMark(player.hasMark("zhulianbihe_mark") ? "zhulianbihe_mark" : "yexinjia_mark", 1);
							},
						};
					case "阴阳鱼":
						return {
							async content(event, trigger, player) {
								await player.draw();
								player.removeMark(player.hasMark("yinyang_mark") ? "yinyang_mark" : "yexinjia_mark", 1);
							},
						};
					case "先驱":
						return { content: lib.skill.xianqu_mark.content };
				}
			},
		},
		ai: {
			order: 1,
			result: { player: 1 },
		},
	},
	xianqu_mark: {
		intro: { content: "◇出牌阶段，你可以弃置此标记，然后将手牌摸至四张并观看一名其他角色的一张武将牌。" },
		async content(event, trigger, player) {
			player.removeMark(player.hasMark("xianqu_mark") ? "xianqu_mark" : "yexinjia_mark", 1);
			await player.drawTo(4);
			if (
				game.hasPlayer(current => {
					return current !== player && current.isUnseen(2);
				})
			) {
				let result = await player
					.chooseTarget({
						prompt: "是否观看一名其他角色的一张暗置武将牌？",
						filterTarget: (card, player, target) => {
							return target !== player && target.isUnseen(2);
						},
						ai: target => {
							const player = get.player();
							if (target.isUnseen()) {
								const next = player.getNext();
								if (target !== next) {
									return 10;
								}
								return 9;
							}
							return -get.attitude(player, target);
						},
					})
					.forResult();
				if (result?.bool && result?.targets?.length) {
					const [target] = result.targets;
					const controls = [];
					if (target.isUnseen(0)) {
						controls.push("主将");
					}
					if (target.isUnseen(1)) {
						controls.push("副将");
					}
					if (!controls.length) {
						return;
					}
					player.line(target, "green");
					result = controls.length === 1 ? { control: controls[0] } : await player.chooseControl({ controls }).forResult();
					if (!result?.control) {
						return;
					}
					await player.viewCharacter(target, result.control === "主将" ? 0 : 1);
				} else {
					player.removeSkill("xianqu_mark");
				}
			}
		},
	},
	zhulianbihe_mark: {
		intro: { content: "◇出牌阶段，你可以弃置此标记，然后摸两张牌。<br>◇你可以将此标记当做【桃】使用。" },
	},
	yinyang_mark: {
		intro: { content: "◇出牌阶段，你可以弃置此标记，然后摸一张牌。<br>◇弃牌阶段，你可以弃置此标记，然后本回合手牌上限+2。" },
	},
	_zhulianbihe_mark_tao: {
		ruleSkill: true,
		enable: "chooseToUse",
		viewAsFilter(player) {
			return ["yexinjia_mark", "zhulianbihe_mark"].some(mark => player.hasMark(mark));
		},
		viewAs: {
			name: "tao",
			isCard: true,
		},
		filterCard: () => false,
		selectCard: -1,
		async precontent(event, trigger, player) {
			player.removeMark(player.hasMark("zhulianbihe_mark") ? "zhulianbihe_mark" : "yexinjia_mark", 1);
		},
	},
	_yinyang_mark_add: {
		ruleSkill: true,
		trigger: { player: "phaseDiscardBegin" },
		filter(event, player) {
			return ["yexinjia_mark", "yinyang_mark"].some(mark => player.hasMark(mark)) && player.needsToDiscard();
		},
		prompt(event, player) {
			return `是否弃置一枚【${player.hasMark("yinyang_mark") ? "阴阳鱼" : "野心家"}】标记，使本回合的手牌上限+2？`;
		},
		async content(event, trigger, player) {
			player.addTempSkill("yinyang_add", "phaseAfter");
			player.removeMark(player.hasMark("yinyang_mark") ? "yinyang_mark" : "yexinjia_mark", 1);
		},
	},
	yinyang_add: {
		charlotte: true,
		mod: {
			maxHandcard(player, num) {
				return num + 2;
			},
		},
	},
	yexinjia_mark: {
		intro: {
			content: "◇你可以弃置此标记，并发动【先驱】标记或【珠联璧合】标记或【阴阳鱼】标记的效果。",
		},
	},
	yexinjia_friend: {
		marktext: "盟",
		intro: {
			name: "结盟",
			content: "已经与$结成联盟",
		},
	},
	_lianheng: {
		mode: ["guozhan"],
		enable: "phaseUse",
		usable: 1,
		prompt: "将至多三张可合纵的牌交给一名与你势力不同的角色，或未确定势力的角色，若你交给与你势力不同的角色，则你摸等量的牌",
		filter(event, player) {
			return player.hasCard(card => card.hasTag("lianheng") || card.hasGaintag("_lianheng"), "h");
		},
		filterCard(card) {
			if (get.itemtype(card) !== "card") {
				return false;
			}
			return card.hasTag("lianheng") || card.hasGaintag("_lianheng");
		},
		filterTarget(card, player, target) {
			if (target === player) {
				return false;
			}
			if (player.isUnseen()) {
				return target.isUnseen();
			}
			return !target.isFriendOf(player);
		},
		check(card) {
			if (card.name === "tao") {
				return 0;
			}
			return 7 - get.value(card);
		},
		selectCard: [1, 3],
		discard: false,
		lose: false,
		delay: false,
		async content(event, trigger, player) {
			const { cards, target } = event;
			await player.give(cards, target);
			if (!target.isUnseen()) {
				await player.draw(cards.length);
			}
		},
		ai: {
			basic: {
				order: 8,
			},
			result: {
				player(player, target) {
					const huoshao = ui.selected.cards.some(card => card.name === "huoshaolianying");
					if (huoshao && player.inline(target.getNext())) {
						return -3;
					}
					if (target.isUnseen()) {
						return 0;
					}
					if (player.isMajor()) {
						return 0;
					}
					if (!player.isMajor() && huoshao && player.getNext().isMajor()) {
						return -2;
					}
					if (!player.isMajor() && huoshao && player.getNext().isMajor() && player.getNext().getNext().isMajor()) {
						return -3;
					}
					if (!player.isMajor() && huoshao && !target.isMajor() && target.getNext().isMajor() && target.getNext().getNext().isMajor()) {
						return 3;
					}
					if (!player.isMajor() && huoshao && !target.isMajor() && target.getNext().isMajor()) {
						return 1.5;
					}
					return 1;
				},
				target(player, target) {
					if (target.isUnseen()) {
						return 0;
					}
					return 1;
				},
			},
		},
	},
	_mingzhi1: {
		trigger: { player: "phaseBeginStart" },
		//priority:19,
		ruleSkill: true,
		forced: true,
		popup: false,
		filter(event, player) {
			return player.isUnseen(2) && !player.hasSkillTag("nomingzhi", false, null, true);
		},
		async content(event, trigger, player) {
			let choice = 1;
			for (const item of player.hiddenSkills) {
				if (lib.skill[item].ai) {
					const mingzhi = lib.skill[item].ai.mingzhi;
					if (mingzhi === false) {
						choice = 0;
						break;
					}
					if (typeof mingzhi === "function" && mingzhi(trigger, player) === false) {
						choice = 0;
						break;
					}
				}
			}
			let control;
			if (player.isUnseen()) {
				const group = lib.character[player.name1]?.group || lib.character[player.name1]?.[1];
				const result = await player
					.chooseControl({
						controls: ["bumingzhi", `明置${get.translation(player.name1)}`, `明置${get.translation(player.name2)}`, "tongshimingzhi"],
						ai: (event, player) => {
							if (player.hasSkillTag("mingzhi_yes")) {
								return get.rand(1, 2);
							}
							if (player.hasSkillTag("mingzhi_no")) {
								return 0;
							}
							const popu = get.population(lib.character[player.name1]?.group || lib.character[player.name1]?.[1]);
							if (popu >= 2 || (popu === 1 && game.players.length <= 4)) {
								return Math.random() < 0.5 ? 3 : Math.random() < 0.5 ? 2 : 1;
							}
							if (choice === 0) {
								return 0;
							}
							if (get.population(group) > 0 && player.wontYe()) {
								return Math.random() < 0.2 ? (Math.random() < 0.5 ? 3 : Math.random() < 0.5 ? 2 : 1) : 0;
							}
							let nming = 0;
							for (const item of game.players) {
								if (item !== player && item.group !== "unknown") {
									nming++;
								}
							}
							if (nming === game.players.length - 1) {
								return Math.random() < 0.5 ? (Math.random() < 0.5 ? 3 : Math.random() < 0.5 ? 2 : 1) : 0;
							}
							return Math.random() < (0.1 * nming) / game.players.length ? (Math.random() < 0.5 ? 3 : Math.random() < 0.5 ? 2 : 1) : 0;
						},
					})
					.forResult();
				control = result.control;
			} else {
				if (Math.random() < 0.5) {
					choice = 0;
				}
				if (player.isUnseen(0)) {
					const result = await player
						.chooseControl({ controls: ["bumingzhi", `明置${get.translation(player.name1)}`] })
						.set("choice", choice)
						.forResult();
					control = result.control;
				} else if (player.isUnseen(1)) {
					const result = await player
						.chooseControl({ controls: ["bumingzhi", `明置${get.translation(player.name2)}`] })
						.set("choice", choice)
						.forResult();
					control = result.control;
				} else {
					return;
				}
			}
			switch (control) {
				case `明置${get.translation(player.name1)}`:
					await player.showCharacter(0);
					break;
				case `明置${get.translation(player.name2)}`:
					await player.showCharacter(1);
					break;
				case "tongshimingzhi":
					await player.showCharacter(2);
					break;
			}
		},
	},
	_mingzhi2: {
		trigger: { player: "triggerHidden" },
		forced: true,
		forceDie: true,
		popup: false,
		priority: 10,
		async content(event, trigger, player) {
			const { skill } = trigger;
			if (get.info(skill).silent) {
				event.finish();
			} else {
				event.skillHidden = true;
				const skills1 = (lib.character[player.name1]?.skills || lib.character[player.name1]?.[3] || []).slice();
				const skills2 = (lib.character[player.name2]?.skills || lib.character[player.name2]?.[3] || []).slice();
				const bool1 = game.expandSkills(skills1).includes(skill);
				const bool2 = game.expandSkills(skills2).includes(skill);
				const info = get.info(skill);
				// 有 cost 的技能明置后仍要走 cost（选牌/弃牌等），不能直接 revealed 跳过
				const skipRevealFlag = typeof info?.cost === "function";
				const choice = (() => {
					const yes = !info?.check || info?.check?.(trigger._trigger, player, trigger.triggername, trigger.indexedData);
					if (!yes) {
						return false;
					}
					if (player.hasSkillTag("mingzhi_no")) {
						return false;
					}
					if (player.hasSkillTag("mingzhi_yes")) {
						return true;
					}
					// 双将暗三三：identity 是主忠内反，不能当成「已亮势力」而强行明置
					if (get.mode() !== "shuangjiang" && player.identity !== "unknown") {
						return true;
					}
					if (Math.random() < 0.5) {
						return true;
					}
					if (info?.ai?.mingzhi === true) {
						return true;
					}
					if (info?.ai?.maixie) {
						return true;
					}
					const group = lib.character[player.name1]?.group || lib.character[player.name1]?.[1];
					const popu = get.population(group);
					if (popu >= 2 || (popu === 1 && game.players.length <= 4)) {
						return true;
					}
					if (get.population(group) > 0 && player.wontYe()) {
						return Math.random() < 0.2 ? true : false;
					}
					let nming = 0;
					for (const item of game.players) {
						if (item !== player && item.identity !== "unknown" && item.group !== "unknown") {
							nming++;
						}
					}
					if (nming === game.players.length - 1) {
						return Math.random() < 0.5 ? true : false;
					}
					return Math.random() < (0.1 * nming) / game.players.length ? true : false;
				})();
				if (bool1 && bool2) {
					event.name1 = player.name1;
					event.name2 = player.name2;
					const result = await player
						.chooseButton({
							createDialog: [`明置：请选择你要明置以发动【${get.translation(skill)}】的角色`, [[event.name1, event.name2], "character"]],
							ai: button => {
								const { player, choice } = get.event();
								if (!choice) {
									return 0;
								}
								return 1;
							},
						})
						.set("choice", choice)
						.forResult();
					if (result?.links?.length) {
						const index = event.name1 === result.links[0] ? 0 : 1;
						await player.showCharacter(index);
						if (!skipRevealFlag) {
							trigger.revealed = true;
						}
					} else {
						trigger.untrigger();
						trigger.cancelled = true;
					}
				} else {
					event.name1 = bool1 ? player.name1 : player.name2;
					const result = await player
						.chooseBool({ prompt: `是否明置${get.translation(event.name1)}以发动【${get.translation(skill)}】？` })
						.set("choice", choice)
						.forResult();
					if (result?.bool) {
						const index = bool1 ? 0 : 1;
						await player.showCharacter(index);
						if (!skipRevealFlag) {
							trigger.revealed = true;
						}
					} else {
						trigger.untrigger();
						trigger.cancelled = true;
					}
				}
			}
		},
	},
	_mingzhiSelectGroup: {
		trigger: { player: "showCharacterBegin" },
		forced: true,
		forceDie: true,
		popup: false,
		priority: 11,
		filter(event, player) {
			// 双将暗三三：身份是主忠内反，明置不得选手力/改写 identity
			if (get.mode() === "shuangjiang") {
				return false;
			}
			if (player.camp && ["zhu", "zhong", "nei", "fan"].includes(player.identity)) {
				return false;
			}
			return true;
		},
		async content(event, trigger, player) {
			const checkChange = name => lib.selectGroup.includes(lib.character[name]?.group || lib.character[name]?.[1]);
			if (trigger.toShow?.every(name => !checkChange(name))) {
				return;
			}
			if (!lib.selectGroup.includes(player.identity) && !get.nameList(player).every(name => checkChange(name))) {
				return;
			}
			const groups = ["wei", "shu", "wu", "qun", "jin"];
			if (_status.bannedGroup) {
				groups.remove(_status.bannedGroup?.slice(6));
			}
			const willBeYe = groups.filter(group => {
				if (_status.yeidentity && _status.yeidentity.includes(group)) {
					return true;
				}
				if (get.zhu(player, null, group)) {
					return false;
				}
				const num = player.identity === group ? 0 : 1;
				// @ts-expect-error 类型就是这么写的
				return get.totalPopulation(group) + num > (_status.separatism ? Math.max(get.population() / 2 - 1, 1) : get.population() / 2);
			});
			if (willBeYe?.length) {
				groups.removeArray(willBeYe);
				groups.add("ye");
			}
			if (!groups?.length) {
				return;
			}
			const { control: newGroup } = await player
				.chooseControl({
					controls: groups,
					prompt: "请选择一个新的势力",
					ai: (event, player) => {
						const { groups } = get.event();
						const getn = group => {
							const targets = game.filterPlayer(current => current.identity === group);
							if (!targets.length || group === "ye") {
								return 1 + Math.random();
							}
							return targets.reduce((sum, current) => sum + current.hp, 0) / targets.length + Math.random();
						};
						return groups.maxBy(getn);
					},
				})
				.set("groups", groups)
				.forResult();
			if (newGroup !== player.identity) {
				let next = game.createEvent("changeGroupInGuozhan", false);
				next.player = player;
				next.targets = [player];
				next.fromGroups = [player.identity];
				next.toGroup = newGroup;
				next.setContent("emptyEvent");
				game.log(player, "变更了势力为", `<span data-nature=${get.groupnature(newGroup, "raw")}m>${get.translation(newGroup)}</span>`);
				game.broadcastAll(
					(player, group) => {
						player.identity = group;
						player.group = group;
						player.setIdentity();
					},
					player,
					newGroup
				);
				await next;
				game.tryResult();
			}
		},
	},
	_zhenfazhaohuan: {
		enable: "phaseUse",
		usable: 1,
		getConfig(player, target) {
			if (!guozhanZhenfaEnabled()) {
				return false;
			}
			if (target === player || !target.isUnseen()) {
				return false;
			}
			let config = {};
			const skills = player.getSkills();
			for (const skill of skills) {
				let info = get.info(skill).zhenfa;
				if (info) {
					config[info] = true;
				}
			}
			if (config.inline) {
				const next = target.getNext();
				const previous = target.getPrevious();
				if (next === player || previous === player || (next && next.inline(player)) || (previous && previous.inline(player))) {
					return true;
				}
			}
			if (config.siege) {
				if (target === player.getNext().getNext() || target === player.getPrevious().getPrevious()) {
					return true;
				}
			}
			return false;
		},
		filter(event, player) {
			if (player.identity === "ye" || player.identity === "unknown" || !player.wontYe(player.identity)) {
				return false;
			}
			if (player.hasSkill("undist")) {
				return false;
			}
			return game.hasPlayer(current => {
				return lib.skill._zhenfazhaohuan.getConfig(player, current);
			});
		},
		async content(event, trigger, player) {
			const targets = game
				.filterPlayer(current => {
					return current.isUnseen();
				})
				.sortBySeat();
			for (const target of targets) {
				if (!target.wontYe(player.identity) || !lib.skill._zhenfazhaohuan.getConfig(player, target)) {
					continue;
				}
				player.line(target, "green");
				const list = [];
				if (target.getGuozhanGroup(0) === player.identity) {
					list.push(`明置${get.translation(target.name1)}`);
				}
				if (target.getGuozhanGroup(1) === player.identity) {
					list.push(`明置${get.translation(target.name2)}`);
				}
				if (!list.length) {
					continue;
				}
				const { control } = await target
					.chooseControl({
						controls: [...list, "cancel2"],
						prompt: `是否响应${get.translation(player)}发起的阵法召唤？`,
						ai: () => (Math.random() < 0.5 ? 0 : 1),
					})
					.forResult();
				if (control !== "cancel2") {
					target.showCharacter(control === `明置${get.translation(target.name1)}` ? 0 : 1);
				}
			}
			await game.delay();
		},
		ai: {
			order: 5,
			result: {
				player: 1,
			},
		},
	},
	tuqiong_range: {
		charlotte: true,
		onremove: true,
		mod: {
			targetInRange(card, player, target) {
				if (player.getStorage("tuqiong_range").includes(target)) {
					return true;
				}
			},
		},
	},
	yangsuiqiang_skill: {
		equipSkill: true,
		forced: true,
		trigger: { source: "damageSource" },
		filter(event, player) {
			return event.card?.name == "sha" && event.player?.isIn();
		},
		async content(event, trigger, player) {
			await trigger.player.damage({ nature: "fire", nosource: true });
		},
	},
	dunjiatianshu_skill: {
		equipSkill: true,
		audio: false,
		enable: "phaseUse",
		usable: 2,
		async content(event, trigger, player) {
			await player.changeVice().set("repeat", true);
		},
		ai: {
			order: 8,
			result: {
				player(player) {
					return get.guozhanRank(player.name2, player) <= 3 ? 1 : 0.2;
				},
			},
		},
	},
	huohuanyi_prevent: {
		equipSkill: true,
		forced: true,
		trigger: { player: "damageBegin4" },
		filter(event, player) {
			return event.hasNature();
		},
		async content(event, trigger, player) {
			trigger.cancel();
		},
	},
	huohuanyi_damage: {
		equipSkill: true,
		ai: {
			effect: {
				target(card, player, target) {
					if (card.name != "sha" || !target.countCards("h") || get.attitude(target, player) >= 0) {
						return;
					}
					const hasTengjia = player.getEquips("tengjia").length > 0 && !player.hasSkillTag("unequip2");
					const cannotSave = player.hp <= 1 && !player.countCards("hs", card => get.tag(card, "save")) && !player.hasSkillTag("save", true);
					if (hasTengjia || cannotSave) {
						return [0, 0, 0, -1];
					}
				},
			},
		},
		trigger: { target: "useCardToTargeted" },
		filter(event, player) {
			return event.card?.name == "sha" && event.player?.isIn() && player.countCards("h") > 0;
		},
		async content(event, trigger, player) {
			const result = await player
				.chooseToDiscard({ position: "h", prompt: `是否弃置一张手牌，对${get.translation(trigger.player)}造成1点火焰伤害？` })
				.set("ai", card => {
					if (get.damageEffect(trigger.player, player, player, "fire") <= 0) {
						return 0;
					}
					return 6 - get.value(card);
				})
				.forResult();
			if (result.bool) {
				await trigger.player.damage({ nature: "fire" });
			}
		},
	},
	zhanshejian_skill: {
		equipSkill: true,
		forced: true,
		trigger: { source: "damageSource" },
		filter(event, player) {
			return event.card?.name == "sha";
		},
		async content(event, trigger, player) {
			if (player.isDamaged()) {
				await player.recover();
			}
			if (trigger.player?.isIn() && (get.is.jun(trigger.player.name1) || trigger.player.identity == "ye")) {
				await trigger.player.die(player);
			}
		},
	},
	baiqilin_skill: {
		equipSkill: true,
		forced: true,
		trigger: { player: "useCardAfter" },
		filter(event, player) {
			return event.card?.name == "baiqilin";
		},
		async content(event, trigger, player) {
			const hp = player.hp;
			const targets = game.filterPlayer(current => current.isIn() && current != player && current.hp > hp).sortBySeat();
			for (const target of targets) {
				if (target.isIn()) {
					await target.damage({ nature: "thunder", nosource: true });
				}
			}
		},
	},
	yingwubei_skill: {
		equipSkill: true,
		audio: false,
		enable: "chooseToUse",
		usable: 9,
		hiddenCard(player, name) {
			return name == "jiu" && player.hasCard(card => card.name == "yingwubei", "e");
		},
		filter(event, player) {
			if (!player.hasCard(card => card.name == "yingwubei", "e")) return false;
			return event.filterCard(get.autoViewAs({ name: "jiu", isCard: true }, "unsure"), player, event);
		},
		viewAs(cards, player) {
			return { name: "jiu", isCard: true };
		},
		filterCard: () => false,
		selectCard: -1,
		prompt: "将牌堆顶的牌当【酒】使用",
		log: false,
		async precontent(event, trigger, player) {
			player.logSkill("yingwubei_skill");
			const cards = get.cards();
			event.result.card = get.autoViewAs({ name: "jiu", isCard: true }, cards);
			event.result.cards = cards;
			game.cardsGotoOrdering(cards);
		},
		ai: {
			order: 4,
			result: {
				player(player) {
					return player.hp <= 1 ? 1 : 0.4;
				},
			},
		},
	},
	jiuzhouding_skill: {
		equipSkill: true,
		forced: true,
		trigger: { player: "equipAfter" },
		filter(event, player) {
			return _status.mode == "jiubian" && !_status.overing && player.hasCard(card => card.name == "jiuzhouding", "e") && player.countCards("e", card => isJiubianQizhen(card)) >= 4;
		},
		async content(event, trigger, player) {
			game.broadcastAll(id => {
				game.winner_id = id;
			}, player.playerid);
			game.log(player, "因", "#y九州鼎", "达成胜利条件");
			game.checkResult();
		},
	},
	tianlu_skill: {
		equipSkill: true,
		charlotte: true,
		forced: true,
		silent: true,
		trigger: {
			player: ["equipAfter", "showCharacterEnd", "changeGroupAfter"],
			global: ["gameStart", "showCharacterEnd", "changeGroupAfter", "dieAfter", "phaseBefore"],
		},
		lordSkillMap: {
			wei: "jianan",
			shu: "shouyue",
			wu: "jiahe",
			qun: "hongfa",
		},
		lordMarkMap: {
			jianan: "wuziliangjiangdao",
			shouyue: "wuhujiangdaqi",
			jiahe: "yuanjiangfenghuotu",
			hongfa: "huangjintianbingfu",
		},
		getLordSkill(player) {
			if (_status.mode != "jiubian" || !player?.isIn?.() || !player.hasCard(card => card.name == "tianlu", "e")) {
				return null;
			}
			const group = player.identity;
			if (!group || group == "unknown" || group == "ye") {
				return null;
			}
			const skill = lib.skill.tianlu_skill.lordSkillMap[group];
			if (!skill || !lib.skill[skill]) {
				return null;
			}
			if (game.hasPlayer(current => current != player && get.is.jun(current) && !current.isUnseen() && current.isFriendOf(player))) {
				return null;
			}
			return skill;
		},
		isTianluZhu(player, skill, group) {
			if (!skill || (group && player.identity != group)) {
				return false;
			}
			return lib.skill.tianlu_skill.getLordSkill(player) == skill;
		},
		clear(player) {
			const skill = player.storage.tianlu_skill;
			if (skill) {
				player.removeAdditionalSkill("tianlu_skill");
				const mark = lib.skill.tianlu_skill.lordMarkMap[skill];
				if (mark) {
					player.unmarkSkill(mark);
				}
				delete player.storage.tianlu_skill;
			}
		},
		onremove(player) {
			lib.skill.tianlu_skill.clear(player);
		},
		filter(event, player) {
			return _status.mode == "jiubian";
		},
		async content(event, trigger, player) {
			const skill = lib.skill.tianlu_skill.getLordSkill(player);
			const oldSkill = player.storage.tianlu_skill;
			if (oldSkill == skill) {
				return;
			}
			if (oldSkill) {
				await player.removeAdditionalSkills("tianlu_skill");
				const mark = lib.skill.tianlu_skill.lordMarkMap[oldSkill];
				if (mark) {
					player.unmarkSkill(mark);
				}
				delete player.storage.tianlu_skill;
			}
			if (skill) {
				player.storage.tianlu_skill = skill;
				await player.addAdditionalSkills("tianlu_skill", skill);
			}
		},
	},
	_jiubian_tianlu_cleanup: {
		trigger: { global: ["loseAfter", "equipAfter", "dieAfter", "phaseBefore"] },
		forced: true,
		silent: true,
		filter(event, player) {
			return _status.mode == "jiubian" && player.storage.tianlu_skill && !player.hasCard(card => card.name == "tianlu", "e");
		},
		async content(event, trigger, player) {
			lib.skill.tianlu_skill.clear(player);
		},
	},
	_jiuzhouding_place: {
		trigger: { global: ["gameStart", "washCard"] },
		forced: true,
		silent: true,
		filter(event, player) {
			return isJiubianCardRuleActive() && Array.from(ui.cardPile.childNodes).some(card => card.name == "jiuzhouding");
		},
		async content(event, trigger, player) {
			syncJiubianQizhenTags();
			const cards = Array.from(ui.cardPile.childNodes).filter(card => card.name == "jiuzhouding");
			if (cards.length) {
				await game.cardsDiscard(cards);
			}
			syncJiubianQizhenTags();
		},
	},
	_jiubian_qizhen_viewer: {
		trigger: { global: "gameStart" },
		forced: true,
		silent: true,
		filter(event, player) {
			return _status.mode == "jiubian" || (get.mode() == "guozhan" && jiubianQizhenNames.some(name => lib.card[name])) || ui.gzQizhenButton || ui.gzQizhenFloatButton;
		},
		async content(event, trigger, player) {
			if (_status.mode != "jiubian" && !(get.mode() == "guozhan" && jiubianQizhenNames.some(name => lib.card[name]))) {
				if (ui.gzQizhenButton?.close) {
					ui.gzQizhenButton.close();
				} else {
					ui.gzQizhenButton?.remove?.();
				}
				ui.gzQizhenFloatButton?.remove?.();
				delete ui.gzQizhenButton;
				delete ui.gzQizhenFloatButton;
				return;
			}
			syncJiubianQizhenTags();
			const openQizhen = () => {
				syncJiubianQizhenTags();
				const cards = Array.from(ui.discardPile.childNodes).filter(card => isJiubianQizhen(card));
				const dialog = ui.create.dialog("弃牌堆中的奇珍牌", "peaceDialog");
				if (cards.length) {
					dialog.add(cards, true);
					for (const button of dialog.buttons) {
						lib.setIntro(button);
						button.oncontextmenu = ui.click.rightplayer;
					}
				} else {
					dialog.addText("弃牌堆中没有奇珍牌");
				}
				const closeButton = ui.create.div("", dialog);
				closeButton.innerHTML = "X";
				closeButton.style.cssText = "position:absolute;right:10px;top:8px;z-index:10;width:30px;height:30px;border-radius:15px;background:rgba(20,20,20,0.72);border:1px solid rgba(255,255,255,0.45);color:#fff;font:bold 22px/30px sans-serif;text-align:center;text-shadow:0 1px 2px #000;cursor:pointer;pointer-events:auto;";
				closeButton.listen(e => {
					e.stopPropagation();
					dialog.close();
				});
				dialog._close = dialog.close;
				dialog.hide = dialog.close = function (...args) {
					closeButton.remove();
					if (_status.jiubianQizhenDialog == dialog) {
						delete _status.jiubianQizhenDialog;
					}
					return dialog._close(...args);
				};
				if (_status.jiubianQizhenDialog) {
					_status.jiubianQizhenDialog.close();
				}
				_status.jiubianQizhenDialog = dialog;
				dialog.open();
			};
			if (ui.gzQizhenButton) {
				if (ui.gzQizhenButton.close) {
					ui.gzQizhenButton.close();
				} else {
					ui.gzQizhenButton.remove?.();
				}
				delete ui.gzQizhenButton;
			}
			if (!ui.gzQizhenFloatButton && ui.window) {
				ui.gzQizhenFloatButton = ui.create.div("", ui.window);
				ui.gzQizhenFloatButton.innerHTML = "奇珍";
				ui.gzQizhenFloatButton.style.cssText = "position:absolute;z-index:999;padding:7px 12px;border:1px solid rgba(255,224,160,0.95);border-radius:4px;background:rgba(35,25,12,0.9);box-shadow:0 0 8px rgba(0,0,0,0.45);color:#ffe0a0;font-weight:bold;font-size:16px;line-height:1.1;text-shadow:0 1px 2px #000;pointer-events:auto;cursor:move;user-select:none;touch-action:none;";
				const setFloatPosition = (left, top) => {
					const maxLeft = Math.max(0, ui.window.offsetWidth - ui.gzQizhenFloatButton.offsetWidth - 4);
					const maxTop = Math.max(0, ui.window.offsetHeight - ui.gzQizhenFloatButton.offsetHeight - 4);
					ui.gzQizhenFloatButton.style.transition = "none";
					ui.gzQizhenFloatButton.style.animation = "none";
					ui.gzQizhenFloatButton.style.transform = "none";
					ui.gzQizhenFloatButton.style.left = `${Math.max(4, Math.min(maxLeft, left))}px`;
					ui.gzQizhenFloatButton.style.top = `${Math.max(4, Math.min(maxTop, top))}px`;
					ui.gzQizhenFloatButton.style.right = "auto";
				};
				const savedPosition = (() => {
					try {
						return JSON.parse(localStorage.getItem("jiubian_qizhen_float_position") || "null");
					} catch (e) {
						return null;
					}
				})();
				requestAnimationFrame(() => {
					if (savedPosition && typeof savedPosition.left == "number" && typeof savedPosition.top == "number") {
						setFloatPosition(savedPosition.left, savedPosition.top);
					} else {
						setFloatPosition(ui.window.offsetWidth - ui.gzQizhenFloatButton.offsetWidth - 12, 142);
					}
				});
				let dragInfo = null;
				const saveFloatPosition = () => {
					localStorage.setItem(
						"jiubian_qizhen_float_position",
						JSON.stringify({
							left: parseFloat(ui.gzQizhenFloatButton.style.left) || 0,
							top: parseFloat(ui.gzQizhenFloatButton.style.top) || 0,
						})
					);
				};
				const stopDrag = () => {
					document.removeEventListener("pointermove", onMove);
					document.removeEventListener("pointerup", onUp);
					document.removeEventListener("pointercancel", stopDrag);
				};
				const onMove = e => {
					if (!dragInfo) return;
					const dx = e.clientX - dragInfo.x;
					const dy = e.clientY - dragInfo.y;
					if (Math.abs(dx) + Math.abs(dy) > 4) {
						dragInfo.moved = true;
					}
					setFloatPosition(dragInfo.left + dx, dragInfo.top + dy);
					e.preventDefault();
					e.stopPropagation();
				};
				const onUp = e => {
					if (!dragInfo) return;
					const moved = dragInfo.moved;
					dragInfo = null;
					stopDrag();
					ui.gzQizhenFloatButton.releasePointerCapture?.(e.pointerId);
					saveFloatPosition();
					if (!moved) {
						openQizhen();
					}
					e.preventDefault();
					e.stopPropagation();
				};
				ui.gzQizhenFloatButton.addEventListener("pointerdown", e => {
					if (e.button && e.button != 0) return;
					ui.gzQizhenFloatButton.setPointerCapture?.(e.pointerId);
					ui.gzQizhenFloatButton.style.transition = "none";
					ui.gzQizhenFloatButton.style.animation = "none";
					ui.gzQizhenFloatButton.style.transform = "none";
					dragInfo = {
						x: e.clientX,
						y: e.clientY,
						left: parseFloat(ui.gzQizhenFloatButton.style.left) || ui.gzQizhenFloatButton.offsetLeft,
						top: parseFloat(ui.gzQizhenFloatButton.style.top) || ui.gzQizhenFloatButton.offsetTop,
						moved: false,
					};
					document.addEventListener("pointermove", onMove);
					document.addEventListener("pointerup", onUp);
					document.addEventListener("pointercancel", stopDrag);
					e.preventDefault();
					e.stopPropagation();
				});
			}
		},
	},
	_jiubian_lveshan_mod: {
		mod: {
			cardname(card, player) {
				if (isJiubianCardRuleActive() && card.name == "lveshan") {
					return "shan";
				}
			},
		},
	},
	_jiubian_lveshan_gain: {
		trigger: { player: "useCardAfter" },
		direct: true,
		isLveshanCard(card) {
			if (!card) return false;
			if (card.name == "lveshan" || card.viewAs == "lveshan") return true;
			if (Array.isArray(card.cards)) {
				return card.cards.some(cardx => lib.skill._jiubian_lveshan_gain.isLveshanCard(cardx));
			}
			return false;
		},
		filter(event, player) {
			const respondTo = Array.isArray(event.respondTo) ? event.respondTo : [];
			const source = respondTo[0];
			const card = respondTo[1];
			return isJiubianCardRuleActive() && Array.isArray(event.cards) && event.cards.some(cardx => lib.skill._jiubian_lveshan_gain.isLveshanCard(cardx)) && card?.name == "sha" && source?.isIn?.() && source.countCards("e", cardx => isJiubianQizhen(cardx)) > 0;
		},
		async content(event, trigger, player) {
			const respondTo = trigger.respondTo;
			const source = respondTo[0];
			const isQizhen = card => get.cardtag(card, "qizhen") || get.cardtag(card, "gz_qizhen");
			const cards = source.getCards("e", card => isQizhen(card));
			if (!cards.length) {
				return;
			}
			const result = await player
				.chooseBool({ prompt: `是否获得${get.translation(source)}装备区内的一张奇珍牌？` })
				.set("ai", () => true)
				.forResult();
			if (!result.bool || !source?.isIn?.()) {
				return;
			}
			const currentCards = source.getCards("e", card => isQizhen(card));
			if (!currentCards.length) {
				return;
			}
			if (currentCards.length == 1) {
				await player.gain({ cards: [currentCards[0]], source: source, animate: "giveAuto" });
				return;
			}
			await player.gainPlayerCard({ target: source, position: "e", forced: true }).set("filterButton", button => currentCards.includes(button.link) || isQizhen(button.link));
		},
	},
	_gz_jiubian_qizhen_rule: {
		trigger: { player: "damageEnd" },
		forced: true,
		silent: true,
		priority: -10,
		filter(event, player) {
			return isJiubianCardRuleActive() && event.source?.isIn() && event.card?.name == "sha" && player.countCards("e", card => isJiubianQizhen(card)) > 0;
		},
		async content(event, trigger, player) {
			const source = trigger.source;
			const isQizhen = card => get.cardtag(card, "qizhen") || get.cardtag(card, "gz_qizhen");
			const cards = player.getCards("e", card => isQizhen(card));
			if (!source?.isIn() || !cards.length) {
				return;
			}
			const result = await source
				.chooseBool({ prompt: `是否获得${get.translation(player)}装备区内的一张奇珍牌？` })
				.set("ai", () => true)
				.forResult();
			if (!result.bool) {
				return;
			}
			const currentCards = player.getCards("e", card => isQizhen(card));
			if (!currentCards.length) {
				return;
			}
			await source.gainPlayerCard({ target: player, position: "e", forced: true }).set("filterButton", button => isQizhen(button.link));
		},
	},
};
