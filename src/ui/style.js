// Style of the interface, injected once. No transitions here: everything that moves follows clock.js.
const CSS = `
.veil{position:fixed;inset:0;z-index:20;pointer-events:none;overflow:hidden;color:#cfc6ae;font:400 20px/1.34 VeilText,"Iowan Old Style",Georgia,serif;font-kerning:normal;
 --t:env(safe-area-inset-top,0px);--b:env(safe-area-inset-bottom,0px);--l:env(safe-area-inset-left,0px);--r:env(safe-area-inset-right,0px);
 -webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;-webkit-text-size-adjust:100%;text-size-adjust:100%;touch-action:none;overscroll-behavior:none;-webkit-font-smoothing:antialiased}
.veil *,.veil *::before{box-sizing:border-box;margin:0;padding:0}
.veil .dots{display:block;image-rendering:-webkit-optimize-contrast;image-rendering:crisp-edges;image-rendering:pixelated;pointer-events:none}
.veil button{-webkit-appearance:none;appearance:none;background:none;border:0;border-radius:0;color:inherit;font:inherit;text-align:center;cursor:pointer;touch-action:none;outline:none;pointer-events:auto;-webkit-tap-highlight-color:transparent}
.veil .word{display:inline-block;position:relative;vertical-align:top}
.veil .screen{position:absolute;inset:0;pointer-events:auto;touch-action:none;overflow:hidden}
.veil .black{background:#0c0c0d}
.veil .at{position:absolute}
.veil .line{position:absolute;left:0;right:0;text-align:center;text-wrap:balance}
.veil .line .word,.veil .mid .word{margin:0 auto}
.veil .mid{position:absolute;left:0;right:0;display:flex;justify-content:center;align-items:center}
.veil .ink span{display:inline-block;white-space:pre}
.veil .say{padding:0 calc(26px + var(--l)) 0 calc(26px + var(--r))}
.veil .whisper{position:absolute;left:0;right:0;text-align:center;text-wrap:balance;padding:0 34px;font-size:21px;line-height:1.3;color:#d8d0ba;text-shadow:0 0 3px #0b0b0c,0 0 3px #0b0b0c,0 1px 9px #0b0b0c,0 0 18px #0b0b0c}
.veil .screen:not(.title):not(.tale)~.whisper,.veil .screen~.gest{visibility:hidden}
.veil .epitaph{position:absolute;left:0;right:0;display:flex;flex-direction:column;align-items:center;pointer-events:none}
.veil .sum{width:min(296px,78vw);margin-top:10px;font-size:21px;line-height:1.2;color:#d8d0ba;text-shadow:0 0 3px #0b0b0c,0 0 3px #0b0b0c,0 1px 9px #0b0b0c,0 0 16px #0b0b0c}
.veil .sum div{display:flex;align-items:baseline;padding:4px 0}
.veil .sum dt{color:#a59e89}
.veil .sum i{flex:1;margin:0 9px;height:2px;align-self:flex-end;margin-bottom:7px;background:repeating-linear-gradient(90deg,#617c71 0 1.5px,transparent 1.5px 7px);opacity:.75}
.veil .sum dd{font-variant-numeric:tabular-nums lining-nums}
.veil .coins{font-size:27px;line-height:1;color:#ead9ac;font-variant-numeric:lining-nums;text-shadow:0 0 3px #0b0b0c,0 0 3px #0b0b0c,0 1px 9px #0b0b0c,0 0 16px #0b0b0c}
.veil .after{font-size:20px;line-height:1.5;color:#b9b19b;text-shadow:0 0 3px #0b0b0c,0 1px 9px #0b0b0c}
.veil .choice{position:relative;display:inline-flex;align-items:center;justify-content:center;min-height:64px;min-width:112px;padding:8px 14px}
.veil .deeds{position:absolute;left:0;right:0;display:flex;justify-content:center;pointer-events:none}
.veil .deeds .choice{flex:1 1 0;min-width:0;max-width:140px;min-height:48px;padding:4px 2px}
.veil .choice .cur{position:absolute;right:100%;margin-right:-12px;top:0;bottom:0;display:flex;align-items:center}
.veil .choice:focus-visible .word,.veil .icon:focus-visible .dots{outline:1px dotted #617c71;outline-offset:6px}
.veil .icon{position:absolute;width:64px;height:64px;display:flex;align-items:center;justify-content:center}
.veil .tag{font-size:15px;line-height:1;color:#8c9c8f;white-space:nowrap;pointer-events:none}
.veil .tab{display:flex;align-items:center;justify-content:center}
.veil .pack .coins{pointer-events:none}
.veil .told2{display:flex;flex-direction:column;pointer-events:none}
.veil .words{flex:1;display:flex;flex-direction:column;align-items:center;text-align:center;padding:0 20px;font-size:clamp(16px,4.2vw,19px);line-height:1.26;color:#a59f8a}
.veil .words p{text-wrap:balance}
.veil .words .effect{color:#e2d8bd;margin-top:3px}
.veil .words .note{color:#b6b09a;margin-top:5px}
.veil .words .note.red{color:#cf6f54}
.veil .ways{display:flex;flex-wrap:wrap;justify-content:center;gap:9px;margin-top:auto;padding:6px 0 8px}
.veil .way{position:relative;display:flex;align-items:center;justify-content:center;gap:5px;flex:none}
.veil .way.high{flex-direction:column;gap:3px}
.veil .sore{left:0;right:0;top:calc(60px + var(--t));display:flex;flex-direction:column;align-items:center;pointer-events:none;text-align:center;font-size:18px;line-height:1.2;color:#d8d0ba;text-shadow:0 0 3px #0b0b0c,0 0 3px #0b0b0c,0 1px 9px #0b0b0c,0 0 16px #0b0b0c}
.veil .sheet{position:absolute;left:0;top:0;transform-origin:50% 50%}
.veil .plate{position:absolute;left:0;top:0;transform-origin:0 0;will-change:transform}
.veil .plate button{position:absolute;inset:-6px}
.veil .print{left:0;top:0;transform-origin:50% 50%;will-change:transform,opacity}
.veil .told{left:0;right:0;pointer-events:none;text-align:center;font-size:19px;line-height:1.28;color:#aaa48f;text-shadow:0 0 3px #0b0b0c,0 1px 8px #0b0b0c}
.veil .said{position:absolute;left:0;right:0;top:0;padding:0 34px}
.veil .said p{text-wrap:balance}
.veil .said .effect{color:#e2d8bd;margin-top:3px}
.veil .said .swap{color:#c4684e;margin-top:5px}
.veil .cues{position:absolute;left:0;right:0;display:flex;justify-content:center;gap:clamp(8px,5vw,34px);pointer-events:none}
.veil .cue{display:flex;align-items:center;gap:8px;min-height:58px;padding:2px 6px;font-size:22px;line-height:1.1;color:#cfc7ae;text-align:left;text-shadow:0 0 3px #0b0b0c,0 1px 8px #0b0b0c}
.veil .thumb{position:absolute;left:0;top:0;pointer-events:none;will-change:transform,opacity}
.veil .dark::before{content:"";position:absolute;inset:-34%;opacity:var(--k,0);background:radial-gradient(closest-side,rgba(7,9,9,.92),rgba(7,9,9,.72) 50%,rgba(7,9,9,0))}
.veil .thumb .dots{position:relative}
.veil .peek{position:absolute;left:50%;top:0;width:128px;height:calc(62px + var(--t));margin-left:-64px;pointer-events:auto;touch-action:none}
.veil .peek .dots{position:absolute;left:50%;top:calc(var(--t) - 2px);transform:translateX(-50%)}
.veil .card{position:absolute;padding:0;text-align:left;color:#cfc6ae;will-change:transform,opacity}
.veil .card:not(.rare){z-index:1}
.veil .card>.dots{position:relative}
.veil .card .words{position:absolute;display:flex;flex-direction:column;justify-content:center;gap:.28em;line-height:1.2;overflow:hidden;pointer-events:none}
.veil .card .word{align-self:flex-start;margin-left:-3px}
.veil .card .of{display:flex;align-items:center;gap:8px;color:#8ba497;font-size:.86em}
.veil .card .cool{color:#8ba497;font-size:.86em}
.veil .card .also,.veil .who .also{color:#c4684e;font-size:.9em}
.veil .aura{position:absolute;inset:3px;border-radius:5px;opacity:0;box-shadow:0 0 16px 4px rgba(226,214,176,.75),0 0 44px 12px rgba(190,205,170,.42)}
.veil .aura.far{inset:-2px;box-shadow:0 0 70px 20px rgba(214,206,160,.4)}
.veil .rise .dots,.veil .gain .dots{position:relative}
.veil .rise::before{content:"";position:absolute;inset:-26px;opacity:var(--k,0);background:radial-gradient(closest-side,rgba(226,214,176,.8),rgba(200,205,170,.3) 48%,rgba(190,205,170,0))}
.veil .gain{filter:drop-shadow(0 0 3px #0b0b0c) drop-shadow(0 0 6px #0b0b0c)}
.veil .gain .word{display:block;margin:2px 0 0 -3px}
.veil .who{position:absolute;inset:0;overflow:hidden;touch-action:none;pointer-events:auto;font-size:16px;line-height:1.25}
.veil .who .page{padding:14px 16px 40px;will-change:transform}
.veil .who .top{text-align:center;margin-bottom:18px}
.veil .who .top .dots{margin:0 auto}
.veil .who .skill{margin-bottom:13px}
.veil .who .head{display:flex;justify-content:space-between;margin:0 -3px -3px}
.veil .who .skill>p{margin-top:4px;color:#a9a28d}
.veil .who .also{display:flex;align-items:center;gap:9px}
.veil .who .title{margin:8px 0 8px -3px}
.veil .who .none{color:#a9a28d}
.veil .who .hand{display:flex;flex-wrap:wrap;gap:8px}
.veil .who .small{position:relative;display:block;padding:0}
.veil .who .small.rare{box-shadow:0 0 14px 2px rgba(226,214,176,.55)}
.veil .who .small .word{position:absolute;right:0;bottom:0;filter:drop-shadow(0 0 2px #0b0b0c) drop-shadow(0 0 3px #0b0b0c)}
.veil .who .near{position:absolute;inset:0;background:rgba(9,9,10,.86)}
.veil .turn{position:absolute;inset:0;display:none;align-items:center;justify-content:center;gap:34px;background:#0c0c0d;pointer-events:auto;z-index:9;font-size:22px}
.veil .turn .dots{transform:rotate(90deg);margin:14px}
@media (orientation:landscape) and (max-height:520px) and (pointer:coarse){.veil .turn{display:flex}}
`;
export function injectStyle() {
  if (typeof document === 'undefined' || document.getElementById('veil-ui')) return;
  const s = document.createElement('style'); s.id = 'veil-ui'; s.textContent = CSS; document.head.append(s);
}
