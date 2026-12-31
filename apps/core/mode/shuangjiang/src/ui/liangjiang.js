import { lib, game, ui, get, _status } from "noname";

/**
 * 同步顶部「亮将」按钮显隐：自己仍有暗将时显示
 */
export function syncLiangjiangButton() {
	const btn = ui.sjaLiangjiang;
	if (!btn) {
		return;
	}
	const me = game.me;
	const canShow = !!(me && (me.isUnseen?.(0) || me.isUnseen?.(1)) && !me.hasSkillTag?.("nomingzhi", false, null, true));
	btn.style.display = canShow ? "" : "none";
}

/**
 * 弹出明置选择（不依赖出牌阶段）
 */
export function openLiangjiangDialog() {
	const player = game.me;
	if (!player) {
		return;
	}
	if (player.hasSkillTag?.("nomingzhi", false, null, true)) {
		return;
	}

	const options = [];
	if (player.isUnseen(0)) {
		options.push({ label: `明置主将「${get.translation(player.name1)}」`, num: 0 });
	}
	if (player.isUnseen(1) && player.name2) {
		options.push({ label: `明置副将「${get.translation(player.name2)}」`, num: 1 });
	}
	if (options.length === 2) {
		options.push({ label: "全部明置", num: 2 });
	}
	if (!options.length) {
		syncLiangjiangButton();
		return;
	}

	document.getElementById("sja-liangjiang-pop")?.remove();

	const pop = ui.create.div(".popup-container", ui.window);
	pop.id = "sja-liangjiang-pop";
	pop.style.cssText = "background:rgba(0,0,0,0.45);z-index:100;";
	pop.addEventListener("click", e => {
		if (e.target === pop) {
			pop.remove();
		}
	});

	const box = ui.create.div(pop);
	box.style.cssText =
		"position:absolute;left:50%;top:42%;transform:translate(-50%,-50%);min-width:240px;max-width:90vw;padding:18px 20px 14px;background:rgba(28,24,20,0.96);border:1px solid rgba(200,180,120,0.45);border-radius:8px;display:flex;flex-direction:column;gap:10px;box-sizing:border-box;";

	const title = ui.create.div(box);
	title.textContent = "亮将";
	title.style.cssText =
		"position:relative;color:#f0e0b0;font-size:18px;line-height:1.4;text-align:center;margin:0 0 2px;flex:0 0 auto;";

	const btnStyle =
		"position:relative;display:block;width:100%;box-sizing:border-box;margin:0;padding:10px 12px;text-align:center;cursor:pointer;color:#fff;background:rgba(80,60,40,0.85);border:1px solid rgba(200,180,120,0.35);border-radius:6px;font-size:15px;line-height:1.35;flex:0 0 auto;";

	for (const opt of options) {
		const btn = ui.create.div(box);
		btn.textContent = opt.label;
		btn.style.cssText = btnStyle;
		btn.addEventListener("click", e => {
			e.stopPropagation();
			pop.remove();
			player.showCharacter(opt.num);
			syncLiangjiangButton();
			ui.updateSkillControl?.(player, true);
		});
	}

	const cancel = ui.create.div(box);
	cancel.textContent = "取消";
	cancel.style.cssText = `${btnStyle}opacity:0.7;background:rgba(50,45,40,0.8);`;
	cancel.addEventListener("click", e => {
		e.stopPropagation();
		pop.remove();
	});
}

/**
 * 安装顶部「亮将」按钮（不用全局 trigger 技能，避免卡住 gameStart/发牌）
 */
export function setupLiangjiangButton() {
	if (get.mode() !== "shuangjiang") {
		return;
	}

	// 清掉旧版会卡住 gameStart 的全局同步技（热更新残留）
	if (lib.skill._sja_liangjiang_btn_sync) {
		game.removeGlobalSkill?.("_sja_liangjiang_btn_sync");
		delete lib.skill._sja_liangjiang_btn_sync;
	}

	if (!ui.sjaLiangjiang) {
		ui.sjaLiangjiang = ui.create.system("亮将", openLiangjiangDialog, true);
	}
	syncLiangjiangButton();

	if (!_status._sjaLiangjiangHooked && lib.element?.Player?.prototype?.$showCharacter) {
		_status._sjaLiangjiangHooked = true;
		const original = lib.element.Player.prototype.$showCharacter;
		lib.element.Player.prototype.$showCharacter = function (...args) {
			const result = original.apply(this, args);
			if (this === game.me) {
				syncLiangjiangButton();
			}
			return result;
		};
	}

	// 轻量轮询：阵亡/座位变化后也能刷新显隐，不介入事件链
	if (!_status._sjaLiangjiangTimer) {
		_status._sjaLiangjiangTimer = setInterval(() => {
			if (get.mode() !== "shuangjiang") {
				return;
			}
			syncLiangjiangButton();
		}, 800);
	}
}
