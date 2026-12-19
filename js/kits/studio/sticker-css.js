// Styles for the Meme and Sticker Maker panels and start screen. Every selector starts with `.studio` (same scoping rule as kit-studio.css).
// Injected once next to the editor by sticker.js and removed again on cleanup, so nothing outside the tool changes.
export const STICKER_CSS = `
.studio .sk-start{min-height:100%;display:grid;align-content:center;justify-items:center;padding:clamp(20px,4vw,48px) clamp(16px,4vw,40px);background:radial-gradient(1200px 520px at 50% -10%,#EEF1FF 0,rgba(238,241,255,0) 70%),#fff}
.studio .sk-start-in{width:min(1020px,100%);display:grid;gap:26px}
.studio .sk-h1{font-size:clamp(26px,3.4vw,40px);line-height:1.08;font-weight:750;letter-spacing:-.025em;color:var(--st-ink);max-width:24ch;text-wrap:balance}
.studio .sk-lead{font-size:clamp(15px,1.5vw,17px);line-height:1.5;color:var(--st-slate);max-width:56ch;margin-top:10px}
.studio .sk-paths{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}
.studio .sk-path{position:relative;display:grid;grid-template-rows:auto 1fr;gap:14px;text-align:left;padding:14px 14px 18px;border:1px solid var(--st-line-d);border-radius:20px;background:#fff;transition:border-color .15s,box-shadow .2s,transform .2s;min-height:0}
.studio .sk-path:hover,.studio .sk-path.over{border-color:var(--st-blue);box-shadow:0 18px 38px -24px rgba(69,88,232,.55);transform:translateY(-2px)}
.studio .sk-path.over{background:var(--st-blue-t)}
.studio .sk-path-art{aspect-ratio:16/9;border-radius:13px;background:var(--st-wash);display:grid;place-items:center;overflow:hidden;border:1px solid var(--st-line)}
.studio .sk-path-art svg{width:100%;height:100%;display:block}
.studio .sk-path-t{display:block;font-size:17px;font-weight:700;letter-spacing:-.01em;color:var(--st-ink)}
.studio .sk-path-d{display:block;font-size:13.5px;line-height:1.45;color:var(--st-slate);margin-top:4px}
.studio .sk-start-foot{display:flex;flex-wrap:wrap;gap:6px 18px;align-items:center;color:var(--st-slate);font-size:13px}
.studio .sk-start-foot kbd{font:600 12px var(--st-font);padding:2px 7px;border:1px solid var(--st-line-d);border-bottom-width:2px;border-radius:6px;background:#fff;color:var(--st-ink)}
.studio .sk-skip{margin-left:auto}
.studio .sk-choose{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,6fr);gap:clamp(18px,3vw,36px);align-items:center}
.studio .sk-choose-pic{aspect-ratio:1;border-radius:20px;border:1px solid var(--st-line-d);background:var(--st-wash);display:grid;place-items:center;overflow:hidden}
.studio .sk-choose-pic canvas,.studio .sk-choose-pic img{max-width:100%;max-height:100%;display:block;object-fit:contain}
.studio .sk-choose-main{display:grid;gap:14px}
.studio .sk-opt{display:grid;grid-template-columns:auto 1fr;gap:4px 14px;text-align:left;align-items:center;padding:16px 18px;border:1px solid var(--st-line-d);border-radius:16px;background:#fff;transition:border-color .15s,box-shadow .2s}
.studio .sk-opt:hover:not([disabled]){border-color:var(--st-blue);box-shadow:0 14px 30px -22px rgba(69,88,232,.6)}
.studio .sk-opt .st-i{width:26px;height:26px;color:var(--st-blue);grid-row:1/3}
.studio .sk-opt strong{font-size:16px;font-weight:700}
.studio .sk-opt small{font-size:13px;color:var(--st-slate);line-height:1.4}
.studio .sk-opt[disabled]{opacity:.6;cursor:progress}
.studio .sk-formatrow{display:flex;flex-wrap:wrap;gap:6px}
.studio .sk-err{display:flex;gap:10px;align-items:flex-start;padding:11px 13px;border-radius:12px;background:var(--st-err-t);color:var(--st-err);font-size:13.5px;line-height:1.45;font-weight:600;border:1px solid #F4C7C3}
.studio .sk-err .st-i{margin-top:1px;width:18px;height:18px}
.studio .sk-busy{display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:12px;background:var(--st-blue-t);border:1px solid var(--st-blue-l);color:var(--st-ink);font-size:13.5px;font-weight:600;margin:10px 0}
.studio .sk-busy .sk-spin{width:18px;height:18px;border-radius:50%;border:2.5px solid var(--st-blue-l);border-top-color:var(--st-blue);animation:sk-spin .8s linear infinite;flex:none}
.studio .sk-busy .sk-grow{flex:1}
@keyframes sk-spin{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){.studio .sk-busy .sk-spin{animation:none;border-top-color:var(--st-blue-l);border-right-color:var(--st-blue)}.studio .sk-path,.studio .sk-opt{transition:none}.studio .sk-path:hover{transform:none}}
.studio .sk-pane{display:grid;gap:2px}
.studio .sk-card{display:grid;grid-template-columns:64px 1fr;gap:12px;align-items:center;padding:10px;border:1px solid var(--st-line);border-radius:14px;background:var(--st-wash);margin-bottom:6px}
.studio .sk-card-pic{width:64px;height:64px;border-radius:10px;border:1px solid var(--st-line-d);background:repeating-conic-gradient(#e9ecf5 0 25%,#fff 0 50%) 0 0/12px 12px;display:grid;place-items:center;overflow:hidden}
.studio .sk-card-pic img,.studio .sk-card-pic canvas{max-width:100%;max-height:100%;display:block}
.studio .sk-card-t{font-weight:700;font-size:13.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.studio .sk-card-s{font-size:12.5px;color:var(--st-slate);line-height:1.35}
.studio .sk-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:10px}
.studio .sk-row .st-cta{flex:1 1 auto}
.studio .sk-note{font-size:12.5px;line-height:1.45;color:var(--st-slate);margin-top:8px}
.studio .sk-sec{padding:16px 0;border-top:1px solid var(--st-line)}
.studio .sk-sec:first-child{border-top:0;padding-top:4px}
.studio .sk-sec-h{font-size:13.5px;font-weight:700;margin-bottom:2px}
.studio .sk-sec-s{font-size:12.5px;color:var(--st-slate);line-height:1.45;margin:2px 0 10px}
.studio .sk-pick{position:relative;margin-top:10px;border:1px solid var(--st-line-d);border-radius:12px;overflow:hidden;background:repeating-conic-gradient(#eef0f6 0 25%,#fff 0 50%) 0 0/14px 14px;cursor:crosshair;line-height:0}
.studio .sk-pick canvas{width:100%;height:auto;display:block;max-height:240px;object-fit:contain;margin:0 auto}
.studio .sk-pick:focus-within{outline:2px solid var(--st-blue);outline-offset:2px}
.studio .sk-pick-dot{position:absolute;width:18px;height:18px;margin:-9px 0 0 -9px;border-radius:50%;border:2px solid #fff;box-shadow:0 0 0 2px var(--st-blue),0 2px 6px rgba(0,0,0,.35);pointer-events:none}
.studio .sk-shapes{display:grid;grid-template-columns:repeat(4,1fr);gap:7px;margin-top:8px}
.studio .sk-shape{display:grid;justify-items:center;gap:5px;padding:9px 4px 7px;border:1px solid var(--st-line-d);border-radius:12px;background:#fff;font-size:12px;font-weight:600;color:var(--st-slate);min-height:60px}
.studio .sk-shape svg{width:26px;height:26px;fill:var(--st-blue-t);stroke:var(--st-blue);stroke-width:1.6;stroke-linejoin:round}
.studio .sk-shape:hover{border-color:var(--st-blue-l);color:var(--st-ink)}
.studio .sk-shape[aria-pressed="true"]{border-color:var(--st-blue);background:var(--st-blue-t);color:var(--st-ink);box-shadow:inset 0 0 0 1px var(--st-blue)}
.studio .sk-colors{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px;align-items:center}
.studio .sk-col{width:32px;height:32px;border-radius:50%;border:1px solid #7C86A6;box-shadow:inset 0 0 0 2px #fff;padding:0}
.studio .sk-col[aria-pressed="true"]{outline:2px solid var(--st-blue);outline-offset:2px}
.studio .sk-col-more{width:auto;border-radius:16px;padding:0 12px;font-size:12.5px;font-weight:600;background:#fff;box-shadow:none}
.studio .sk-styles{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px}
.studio .sk-style{display:grid;gap:5px;justify-items:center;padding:6px 6px 8px;border:1px solid var(--st-line-d);border-radius:12px;background:#fff;text-align:center;min-height:0}
.studio .sk-style img{width:100%;height:auto;display:block;border-radius:8px;aspect-ratio:7/2;object-fit:cover;background:#E9ECF5}
.studio .sk-style small{font-size:12px;font-weight:600;color:var(--st-slate)}
.studio .sk-style:hover{border-color:var(--st-blue-l);background:var(--st-wash)}
.studio .sk-cap{width:100%;min-height:84px;resize:vertical;padding:9px 11px;border:1px solid var(--st-line-d);border-radius:10px;background:#fff;font-size:15px;line-height:1.35}
.studio .sk-cap:focus{outline:2px solid var(--st-blue);outline-offset:0;border-color:var(--st-blue)}
.studio .sk-art{display:grid;grid-template-columns:repeat(4,1fr);gap:7px;margin-top:10px}
.studio .sk-art-b{aspect-ratio:1;padding:6px;border:1px solid var(--st-line);border-radius:12px;background:#fff;display:grid;place-items:center}
.studio .sk-art-b svg{width:100%;height:100%;display:block}
.studio .sk-art-b:hover{border-color:var(--st-blue);background:var(--st-blue-t)}
.studio .sk-tray{display:grid;gap:8px;margin-top:10px}
.studio .sk-tray-i{display:grid;grid-template-columns:56px minmax(0,1fr);gap:2px 10px;align-items:center;padding:7px 8px 7px 7px;border:1px solid var(--st-line);border-radius:12px;background:#fff}
.studio .sk-tray-i img{grid-row:1/3;width:56px;height:56px;object-fit:contain;border-radius:8px;background:repeating-conic-gradient(#e9ecf5 0 25%,#fff 0 50%) 0 0/10px 10px;border:1px solid var(--st-line)}
.studio .sk-tray-n{font-size:13px;font-weight:650;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.studio .sk-tray-a{display:flex;gap:0;margin-left:-8px}
.studio .sk-meter{display:flex;align-items:center;gap:10px;font-size:13px;font-weight:650;margin-top:6px}
.studio .sk-meter-bar{flex:1;height:6px;border-radius:6px;background:var(--st-line);overflow:hidden}
.studio .sk-meter-bar i{display:block;height:100%;background:var(--st-blue);border-radius:6px}
.studio .sk-idea{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.studio .sk-price{display:flex;gap:10px;align-items:flex-start;padding:12px 14px;border-radius:14px;background:var(--st-wash);border:1px solid var(--st-line);margin-top:12px;font-size:13px;line-height:1.45;color:var(--st-slate)}
.studio .sk-price strong{color:var(--st-ink)}
.studio .sk-price .st-i{width:18px;height:18px;margin-top:1px;color:var(--st-blue)}
.studio.st-m .sk-paths{grid-template-columns:1fr}
.studio.st-m .sk-path{grid-template-columns:96px 1fr;grid-template-rows:auto;align-items:center;padding:10px}
.studio.st-m .sk-path-art{aspect-ratio:1}
.studio.st-m .sk-choose{grid-template-columns:1fr}
.studio.st-m .sk-choose-pic{max-height:34vh;aspect-ratio:auto;height:34vh}
.studio.st-m .sk-skip{margin-left:0}
.studio.st-m .sk-shape,.studio.st-m .sk-art-b,.studio.st-m .sk-style,.studio.st-m .sk-col{min-height:44px}
.studio.st-m .sk-col{width:44px;height:44px}
.studio.st-m .sk-col.sk-col-more{width:auto;min-width:44px}
.studio.st-s .sk-paths{gap:12px}
`;
