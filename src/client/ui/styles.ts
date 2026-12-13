/** The UI stylesheet, injected once. Classes are prefixed `pu-`. Values come from constants.ts. */
import {
  BEAK_CSS,
  PANEL_BG,
  TEAM_CSS,
  TEXT,
  TEXT_DIM,
} from './constants';


export const STYLES = `
.pu-root{position:absolute;inset:0;pointer-events:none;font-family:system-ui,'Segoe UI',sans-serif;color:${TEXT};user-select:none}
.pu-screen{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;pointer-events:auto;text-shadow:0 1px 4px rgba(0,0,0,.85)}
.pu-menu{background:radial-gradient(ellipse 34% 30% at 50% 50%,rgba(12,14,18,.74) 45%,rgba(12,14,18,.06))}
.pu-select,.pu-pause{background:rgba(12,14,18,.82)}
.pu-title{margin:0;font-size:96px;letter-spacing:.3em;padding-left:.3em;font-weight:800;color:${TEAM_CSS.dawn}}
.pu-sub{margin:0;font-size:20px;color:${TEXT_DIM};letter-spacing:.04em}
.pu-h2{margin:0;font-size:34px;letter-spacing:.06em}
.pu-btn{font:inherit;font-size:22px;padding:10px 40px;border:2px solid ${TEXT};border-radius:6px;background:${PANEL_BG};color:${TEXT};cursor:pointer;text-shadow:none}
.pu-btn:hover:not(:disabled),.pu-btn:focus-visible{background:${TEAM_CSS.dawn};color:#1a1204;border-color:${TEAM_CSS.dawn};outline:none}
.pu-btn.pu-quiet{font-size:16px;padding:6px 24px;border-color:${TEXT_DIM}}
.pu-btn:disabled{color:${TEXT_DIM};border-color:${TEXT_DIM};cursor:not-allowed}
.pu-select-body{display:flex;gap:20px;align-items:flex-start}
.pu-grid{display:grid;grid-template-columns:repeat(6,140px);gap:10px}
.pu-card{position:relative;display:flex;flex-direction:column;gap:3px;height:84px;padding:10px 10px 8px 16px;text-align:left;font:inherit;color:${TEXT};background:${PANEL_BG};border:1px solid rgba(255,255,255,.18);border-radius:6px;cursor:pointer;overflow:hidden;text-shadow:none}
.pu-card::before{content:'';position:absolute;left:0;top:0;bottom:0;width:7px;background:var(--sw)}
.pu-card-face{position:absolute;right:10px;top:10px;width:56px;height:56px;border-radius:50%;overflow:hidden;border:2px solid var(--sw)}
.pu-card:disabled .pu-card-face{filter:grayscale(.7)}
.pu-loading{position:absolute;inset:0;z-index:5;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;background:rgba(8,10,14,.96)}
.pu-loading .pu-card-face{position:static;width:160px;height:160px}
.pu-loading h2{margin:0;font-size:34px}
.pu-hero-big{display:flex;align-items:center;gap:14px;margin-bottom:8px}
.pu-hero-big .face{position:relative;width:120px;height:120px;border-radius:50%;overflow:hidden;border:3px solid ${TEXT_DIM};flex:none}
.pu-hero-big .icons{display:flex;gap:8px}
.pu-hero-big .ico{display:block;width:48px;height:48px;line-height:0}
.pu-hero-big .ico svg{width:100%;height:100%}
.pu-card b{font-size:18px}
.pu-card span{font-size:13px;color:${TEXT_DIM}}
.pu-card em{margin-top:auto;font-style:normal;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:${TEAM_CSS.dawn}}
.pu-card:hover:not(:disabled),.pu-card:focus-visible{border-color:${TEXT};background:rgba(40,44,52,.9);outline:none}
.pu-card:disabled{cursor:not-allowed;opacity:.5}
.pu-card:disabled em{color:${TEXT_DIM}}
.pu-hud{position:absolute;inset:0}
.pu-cross{position:absolute;left:50%;top:50%;width:0;height:0}
.pu-cross i{position:absolute;background:#fff;box-shadow:0 0 0 1px rgba(0,0,0,.7)}
.pu-cross i:nth-child(1){left:-1px;top:-14px;width:2px;height:8px}
.pu-cross i:nth-child(2){left:-1px;top:6px;width:2px;height:8px}
.pu-cross i:nth-child(3){left:-14px;top:-1px;width:8px;height:2px}
.pu-cross i:nth-child(4){left:6px;top:-1px;width:8px;height:2px}
.pu-cross i:nth-child(5){left:-1px;top:-1px;width:2px;height:2px}
.pu-cross.far i{background:#ff5a4a}
.pu-far{display:none;position:absolute;left:-60px;top:-38px;width:120px;text-align:center;font:700 12px/1 system-ui,sans-serif;letter-spacing:.08em;color:#ff5a4a;text-shadow:0 0 3px #000,0 0 1px #000}
.pu-cross.far .pu-far{display:block}
.pu-hit{position:absolute;left:-16px;top:-16px;width:32px;height:32px;opacity:0}
.pu-hit::before,.pu-hit::after{content:'';position:absolute;left:14px;top:-2px;width:4px;height:36px;background:var(--c,#fff);box-shadow:0 0 0 1px rgba(0,0,0,.6);border-radius:2px;-webkit-mask:linear-gradient(#000 0 30%,transparent 30% 70%,#000 70%);mask:linear-gradient(#000 0 30%,transparent 30% 70%,#000 70%)}
.pu-hit::before{transform:rotate(45deg)}
.pu-hit::after{transform:rotate(-45deg)}
.pu-banner{position:absolute;left:50%;top:62%;transform:translateX(-50%);font-size:34px;font-weight:800;letter-spacing:.14em;opacity:0;text-shadow:0 2px 6px rgba(0,0,0,.9)}
.pu-dead{position:absolute;inset:0;display:none;flex-direction:column;align-items:center;justify-content:center;gap:6px;background:rgba(80,10,10,.28);text-shadow:0 2px 6px rgba(0,0,0,.9)}
.pu-dead small{font-size:22px;letter-spacing:.1em;color:${TEXT_DIM}}
.pu-dead b{font-size:96px;line-height:1}
@keyframes pu-pulse{50%{opacity:.6}}
`;

export const OPTIONS_STYLES = `
.pu-opts{display:flex;gap:36px;align-items:flex-start;max-height:74vh;padding:20px 26px;background:${PANEL_BG};border-radius:6px;text-shadow:none}
.pu-col{display:flex;flex-direction:column;gap:8px;width:440px}
.pu-opts .pu-col:first-child{max-height:calc(74vh - 40px);overflow-y:auto;padding-right:10px}
.pu-h3{margin:8px 0 2px;font-size:18px;letter-spacing:.06em;color:${TEAM_CSS.dawn}}
.pu-h3:first-child{margin-top:0}
.pu-binds{display:flex;flex-direction:column;gap:4px}
.pu-bind{display:flex;align-items:center;gap:8px}
.pu-bind-name{flex:1;font-size:15px}
.pu-key{min-width:130px;font:inherit;font-size:14px;font-weight:600;padding:5px 10px;border:1px solid rgba(255,255,255,.35);border-radius:4px;background:rgba(255,255,255,.08);color:${TEXT};cursor:pointer}
.pu-key:hover,.pu-key:focus-visible{border-color:${TEXT};outline:none}
.pu-key.cap{border-color:${BEAK_CSS};color:${BEAK_CSS};animation:pu-pulse 1s ease-in-out infinite}
.pu-reset{font:inherit;font-size:12px;padding:4px 8px;border:1px solid rgba(255,255,255,.25);border-radius:4px;background:none;color:${TEXT_DIM};cursor:pointer}
.pu-reset:disabled{opacity:.25;cursor:default}
.pu-status{min-height:40px;position:sticky;top:0;background:rgba(12,14,18,.95);font-size:14px;color:${TEXT_DIM}}
.pu-status.swap{color:${BEAK_CSS}}
.pu-opt{display:flex;align-items:center;gap:12px;font-size:15px}
.pu-opt-name{width:150px}
.pu-opt input[type=range]{flex:1;accent-color:${TEAM_CSS.dawn}}
.pu-val{width:52px;text-align:right;font-variant-numeric:tabular-nums}
.pu-seg{display:flex;gap:6px}
.pu-seg .pu-btn{padding:5px 14px;font-size:14px}
.pu-bind-warn{margin:-2px 0 4px;padding:4px 8px;font-size:12px;color:${BEAK_CSS};border-left:3px solid ${BEAK_CSS};background:rgba(255,210,74,.08)}
.pu-btnrow{display:flex;gap:16px}
.pu-btn.on{background:${TEAM_CSS.dawn};color:#1a1204;border-color:${TEAM_CSS.dawn}}
`;
