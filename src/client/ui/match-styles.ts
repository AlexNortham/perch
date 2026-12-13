/** Stylesheet for the wave 4 match UI: top bar, minimap, feed, panels, shop, scoreboard, end screen. Classes are `pu-`. */
import {
  ALLY_CSS,
  ENEMY_CSS,
  HEALTH_CSS,
  PANEL_BG,
  SEEDS_CSS,
  TALON_CSS,
  TEAM_CSS,
  TEXT,
  TEXT_DIM,
} from './constants';

export const MATCH_STYLES = `
.pu-hero-detail{width:320px;height:372px;box-sizing:border-box;flex:none;overflow:auto;padding:12px 14px;background:${PANEL_BG};border-radius:6px;font-size:12px;line-height:1.35;text-shadow:none}
.pu-hero-detail h3{margin:0 0 4px;font-size:16px;color:${TEAM_CSS.dawn}}
.pu-hero-detail p{margin:2px 0}
.pu-hero-detail .gun{color:${TEXT_DIM}}
.pu-hero-detail .ab{margin-top:8px}
.pu-hero-detail ul{margin:2px 0 0;padding-left:16px;color:${TEXT_DIM}}
.pu-menu .pu-btnrow{flex-wrap:wrap;justify-content:center}
.pu-bigmap-box{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.35);pointer-events:none}
.pu-bigmap-box[hidden]{display:none}
.map-open .pu-allymark{display:none}
.pu-maplegend{position:absolute;left:3%;top:50%;transform:translateY(-50%);display:flex;flex-direction:column;gap:2px;padding:8px 10px;background:rgba(12,14,18,.9);border:1px solid rgba(255,255,255,.25);border-radius:6px;font-size:13px}
.pu-maplegend .row{display:flex;align-items:center;gap:8px}
.pu-bigmap{border:2px solid ${TEXT};border-radius:6px;pointer-events:auto}
.pu-world{position:absolute;inset:0;overflow:hidden;pointer-events:none}
.pu-num{position:absolute;left:0;top:0;font-weight:800;text-shadow:0 1px 3px #000,0 0 2px #000;white-space:nowrap}
.pu-wping,.pu-dlabel{position:absolute;left:0;top:0;font-size:14px;font-weight:700;white-space:nowrap;text-shadow:0 1px 3px #000}
.pu-dlabel{padding:2px 8px;border-radius:4px;background:${PANEL_BG};color:${ALLY_CSS}}
.pu-dlabel.enemy{color:${ENEMY_CSS}}
.pu-shop{position:absolute;inset:24px;display:flex;flex-direction:column;gap:10px;padding:16px 20px;background:rgba(12,14,18,.94);border:1px solid rgba(255,255,255,.25);border-radius:6px;pointer-events:auto;text-shadow:none}
.pu-shop-head{display:flex;align-items:center;gap:20px}
.pu-shop-head h2{margin:0;flex:1;font-size:26px}
.pu-shop-wallet{font-weight:700;color:${SEEDS_CSS}}
.pu-shop-banner{padding:6px 10px;border-radius:4px;background:rgba(79,207,106,.15);font-size:14px}
.pu-shop-banner.away{background:rgba(255,138,61,.18);color:${TALON_CSS}}
.pu-shop-body{display:flex;gap:20px;flex:1;min-height:0}
.pu-shop-main{flex:1;min-width:0;display:flex;flex-direction:column;gap:8px}
.pu-shop-tabs{display:flex;gap:8px}
.pu-shop-tab{font:inherit;font-weight:700;padding:6px 18px;color:${TEXT};background:rgba(30,34,42,.9);border:1px solid rgba(255,255,255,.25);border-bottom:4px solid var(--cat);border-radius:5px 5px 0 0;cursor:pointer}
.pu-shop-tab.on{background:rgba(60,66,80,.95);border-color:var(--cat)}
.pu-shop-cols{display:flex;flex-direction:column;gap:8px;flex:1;min-height:0;overflow:auto;border-top:4px solid var(--cat)}
.pu-shop-panel{display:flex;flex-direction:column;gap:8px}
.pu-shop-panel[hidden]{display:none}
.pu-shop-tier{display:flex;gap:10px;align-items:flex-start;padding:6px;background:rgba(30,34,42,.5);border-radius:5px}
.pu-shop-tier .lbl{width:44px;color:${TEXT_DIM}}
.pu-shop-tier .row{display:flex;flex-wrap:wrap;gap:6px}
.pu-item .ico,.pu-shop-slots .ico{display:block;line-height:0}
.pu-shop-slots .slot{display:flex;align-items:center;gap:6px}
.pu-shop-col{flex:1;display:flex;flex-direction:column;gap:6px;border-top:4px solid var(--cat)}
.pu-shop-col h3{margin:4px 0;color:var(--cat);font-size:18px}
.pu-item{position:relative;display:flex;flex-direction:column;align-items:center;width:104px;gap:2px;text-align:center;font:inherit;color:${TEXT};background:rgba(30,34,42,.9);border:1px solid rgba(255,255,255,.25);border-radius:5px;padding:6px 4px;cursor:pointer}
.pu-item .tier{color:${TEXT_DIM};font-size:11px}
.pu-item .nm{font-size:14px}
.pu-item .price{font-weight:700;color:${SEEDS_CSS}}
.pu-item .price.poor{color:${ENEMY_CSS}}
.pu-item .tag{position:absolute;right:8px;top:6px;font-size:11px;font-style:normal;color:${HEALTH_CSS}}
.pu-item.owned{background:rgba(79,207,106,.14)}
.pu-item.off{opacity:.6}
.pu-item:hover,.pu-item:focus-visible{border-color:${TEXT};outline:none}
.pu-shop-side{width:340px;display:flex;flex-direction:column;gap:8px;overflow:auto}
.pu-shop-bird{display:flex;align-items:center;gap:10px;font-size:16px}
.pu-shop-bird .face{position:relative;width:44px;height:44px;border-radius:50%;overflow:hidden;flex:none}
.pu-shop-sheet{display:flex;flex-direction:column;gap:2px;padding:6px 10px;background:rgba(30,34,42,.9);border-radius:5px;font-size:13px}
.pu-shop-sheet .row{display:flex;justify-content:space-between}
.pu-shop-sheet .row.up b{color:#6fe38a}
.pu-shop-queue .row{display:flex;justify-content:space-between;align-items:center;padding:3px 8px;background:rgba(30,34,42,.7);border-radius:4px;font-size:13px}
.pu-shop-queue button{font:inherit;color:inherit;background:none;border:0;cursor:pointer}
.pu-shop-browse{display:block;margin-bottom:6px;font-size:13px}
.pu-invest{display:flex;flex-direction:column;gap:5px;padding:6px 10px;background:rgba(30,34,42,.9);border-radius:5px;font-size:12px}
.pu-invest h3{margin:0;font-size:13px}
.pu-invest .inv{display:flex;flex-direction:column;gap:2px;border-left:3px solid var(--cat)}
.pu-invest .inv{padding-left:6px}
.pu-invest .nm{color:var(--cat)}
.pu-invest .bar{position:relative;height:8px;background:rgba(255,255,255,.12);border-radius:4px;overflow:hidden}
.pu-invest .fill{height:100%;width:0;background:var(--cat);transition:width .25s}
.pu-invest .tick{position:absolute;top:0;bottom:0;width:1px;background:rgba(0,0,0,.7)}
.pu-invest .line{color:#c4cad2;font-size:11px}
.pu-invest .inv.pop{animation:pu-inv-pop .9s ease-out}
@keyframes pu-inv-pop{0%{background:var(--cat)}100%{background:transparent}}
.pu-toast{position:absolute;left:50%;bottom:18%;transform:translateX(-50%);padding:8px 18px;background:rgba(12,14,18,.9);border-radius:6px;font-weight:700;font-size:18px;pointer-events:none}
.pu-shop-tip{min-height:120px;padding:8px 10px;background:rgba(30,34,42,.9);border-radius:5px;font-size:13px;line-height:1.35}
.pu-shop-tip p{margin:0 0 4px}
.pu-shop-tip .hd{font-weight:800;font-size:15px}
.pu-shop-side h3{margin:0;font-size:15px}
.pu-shop-slots{display:grid;grid-template-columns:repeat(2,1fr);gap:4px}
.pu-shop-slots .slot{min-height:30px;padding:4px 6px;font-size:12px;border:1px solid rgba(255,255,255,.2);border-radius:4px;background:rgba(30,34,42,.7)}
.pu-shop-slots .slot small{display:block;color:${SEEDS_CSS}}
.pu-shop-slots .slot.flex{border-style:dashed}
.pu-shop-slots .slot.lock{opacity:.5;font-size:11px}
.pu-wheel{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);display:grid;grid-template-columns:repeat(2,150px);gap:10px;padding:14px;background:${PANEL_BG};border-radius:10px;pointer-events:auto}
.pu-wheel-btn{font:inherit;font-size:16px;font-weight:700;padding:14px 8px;color:${TEXT};background:rgba(30,34,42,.95);border:3px solid;border-radius:8px;cursor:pointer}
.pu-wheel-btn:hover,.pu-wheel-btn:focus-visible{background:rgba(70,76,90,.95);outline:none}
.pu-verdict{margin:0;font-size:84px;letter-spacing:.12em}
.pu-end{gap:10px;overflow:auto;justify-content:safe center}
.pu-end>*{flex-shrink:0}
.pu-endhero{display:flex;align-items:center;gap:8px}
.pu-endface{position:relative;display:inline-block;width:34px;height:34px;border-radius:50%;overflow:hidden;border:2px solid var(--team);flex:none}
.pu-enditems{display:flex;flex-wrap:wrap;gap:3px}
.pu-enditems .ico{display:block;width:24px;height:24px;line-height:0}
.pu-enditems .ico svg{width:100%;height:100%}
.pu-endtable{width:min(1300px,92vw);background:${PANEL_BG};text-shadow:none}
.pu-graph{width:min(600px,80vw);height:100px;background:${PANEL_BG};border-radius:6px}
`;
