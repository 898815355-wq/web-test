"use strict";
window.ItemPanel = (() => {
  let panel, canvas, ctx, getActor, animation, actor, frame, x, y;

  function stop() {
    cancelAnimationFrame(animation);
    getActor = actor = null;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  function close() {
    if (!panel?.open) return;
    panel.close();
    stop();
  }

  function paint(ms) {
    if (!panel.open) return;
    const rec = getActor?.();
    if (rec !== actor) {
      actor = rec;
      frame = -1;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    if (rec?.images && rec.frames?.length && rec.box) {
      if (frame === -1) {
        // The AV3 box encloses the full animation. Keep the feet and anchor fixed.
        const [left, top, width, height] = rec.box;
        const fit = Math.max(1, width / 124, height / 138);
        canvas.width = Math.ceil(124 * fit);
        canvas.height = Math.ceil(138 * fit);
        x = Math.round((canvas.width - width) / 2) - left;
        y = canvas.height - height - top;
      }
      const next = PkgActor.frameAt(rec, ms);
      if (next !== frame) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        PkgActor.show(ctx, rec, next, x, y, 1, 1);
        frame = next;
      }
    }
    animation = requestAnimationFrame(paint);
  }

  function mount() {
    const style = document.createElement("style");
    style.textContent = `
      #pkg-items {
        position:fixed; inset:50% auto auto 50%; margin:0; padding:0; border:0;
        transform:translate(-50%, -50%);
        background:transparent; color:white; overflow:visible;
        width:min(576px, 100vw - 24px, 112.062vh - 24px);
        width:min(576px, 100vw - 24px, 112.062dvh - 24px);
        max-width:none; max-height:none; height:auto; aspect-ratio:576/514;
        box-shadow:none; touch-action:manipulation;
      }
      #pkg-items::backdrop {background:rgba(0,0,0,.58)}
      #pkg-items>img, #pkg-items canvas {
        display:block; position:absolute; pointer-events:none; margin:0; padding:0;
      }
      #pkg-items>img {inset:0; width:100%; height:100%}
      #pkg-items canvas {left:17.7083%; top:20.0389%; width:21.5278%; height:26.8482%}
      #pkg-items button, #pkg-items a {
        position:absolute; display:grid; place-items:center; cursor:pointer;
        border:0; background:transparent; margin:0; padding:0;
        touch-action:manipulation; min-height:44px; text-shadow:0 1px 2px #001724;
      }
      #pkg-items button {
        top:6.81%; left:96.53%; width:44px; height:44px; transform:translate(-50%,-50%);
      }
      #pkg-items button img {width:15px; height:15px}
      #pkg-items a {
        top:23%; left:51.22%; width:42.71%; color:#ffebad;
        font:600 clamp(13px, 3.8vw, 16px)/1.4 sans-serif;
        text-decoration:underline; text-underline-offset:3px;
      }
      #pkg-items :focus-visible {outline:2px solid #ffebad; outline-offset:-3px}
    `;
    document.head.append(style);
    panel = document.createElement("dialog");
    panel.id = "pkg-items";
    panel.setAttribute("aria-label", "物品");
    panel.innerHTML = `
      <img src="hud4/Item_Bg.png" alt="" draggable="false">
      <canvas aria-label="当前角色" role="img"></canvas>
      <button type="button" aria-label="关闭物品" autofocus><img src="hud4/Close_Btn.png" alt="" draggable="false"></button>
      <a href="source.html#equip">查询装备原表</a>`;
    canvas = panel.querySelector("canvas");
    ctx = canvas.getContext("2d");
    panel.querySelector("button").addEventListener("click", close);
    panel.addEventListener("click", event => {
      event.stopPropagation();
      if (event.target !== panel) return;
      const r = panel.getBoundingClientRect();
      if (event.clientX < r.left || event.clientX > r.right ||
          event.clientY < r.top || event.clientY > r.bottom) close();
    });
    panel.addEventListener("keydown", event => {
      event.stopPropagation();
      if (event.key === "F2" && !event.repeat) {
        event.preventDefault();
        close();
      }
    });
    panel.addEventListener("close", () => { if (!panel.open) stop(); });
    document.body.append(panel);
  }

  function open(readActor) {
    if (!panel) mount();
    getActor = readActor;
    if (panel.open) return;
    panel.showModal();
    animation = requestAnimationFrame(paint);
  }

  return {open, close, get isOpen() { return !!panel?.open; }};
})();
