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
.veil .words{flex:1;display:flex;flex-direction:column;align-items:center;text-align:center;padding:0 20px;font-size:clamp(16px,4.2vw,19px);line-height:1.26;color:#a59f8a}
.veil .words p{text-wrap:balance}
.veil .words .effect{color:#e2d8bd;margin-top:3px}
.veil .words .note{color:#b6b09a;margin-top:5px}
.veil .words .note.red{color:#cf6f54}
.veil .sore{left:0;right:0;top:calc(60px + var(--t));display:flex;flex-direction:column;align-items:center;pointer-events:none;text-align:center;font-size:18px;line-height:1.2;color:#d8d0ba;text-shadow:0 0 3px #0b0b0c,0 0 3px #0b0b0c,0 1px 9px #0b0b0c,0 0 16px #0b0b0c}
.veil .pack{background:#0b0d0d}
.veil .glow{background:radial-gradient(60% 52% at 50% 44%,#22312e,#0b0d0d00)}
.veil .rule{height:1px;background:linear-gradient(90deg,#4a625b00,#4a625b 12%,#4a625b 88%,#4a625b00)}
.veil .web{left:0;top:0;pointer-events:none}
.veil .web path{stroke:#8ba497;stroke-opacity:.5;fill:none}
.veil .web circle{fill:#d9d0b8}
.veil .slot{display:flex;align-items:center;justify-content:center}
.veil .slot::before{content:"";position:absolute;inset:-6px;opacity:var(--lit,0);background:radial-gradient(closest-side,rgba(217,208,184,.5),rgba(217,208,184,0))}
.veil .slot canvas{position:relative;display:block}
.veil .slot.ghost canvas{opacity:.16}
.veil .slot.bare:not(.ghost)::after{content:"";width:5px;height:5px;border-radius:50%;background:#3b524d}
.veil .slot.fresh::after{content:"";position:absolute;right:6px;top:4px;width:7px;height:7px;border-radius:50%;background:#e2d9c0;box-shadow:0 0 0 2px #0b0d0d}
.veil .loose{left:0;top:0;z-index:2;pointer-events:none;filter:drop-shadow(4px 9px 5px rgba(0,0,0,.7))}
.veil .purse{display:flex;align-items:center;justify-content:center;gap:8px}
.veil .life{height:4px;background:#2c1512}
.veil .life i,.veil .life b{position:absolute;top:0;bottom:0;left:0;background:#a33a28}
.veil .life b{left:auto;right:0;background:repeating-linear-gradient(90deg,#0b0d0d 0 3px,#6a2419 3px 5px)}
.veil .murmur{text-align:center;padding:0 60px;font-size:19px;line-height:1.25;color:#d8d0ba;pointer-events:none;text-wrap:balance;text-shadow:0 0 3px #0b0b0c,0 0 4px #0b0b0c,0 1px 10px #0b0b0c,0 0 18px #0b0b0c}
.veil .murmur .red,.veil .closer .red{color:#d8775b}
.veil .closer{position:absolute;inset:0;z-index:2;pointer-events:auto;touch-action:none;overflow:hidden}
.veil .closer::before{content:"";position:absolute;inset:0;opacity:var(--k,0);background:radial-gradient(70% 46% at 50% 58%,rgba(26,38,35,.97),rgba(10,12,12,.97))}
.veil .told3{position:absolute;left:0;right:0;padding:0 34px;text-align:center;font-size:21px;line-height:1.28;color:#d9d0b8;pointer-events:none}
.veil .told3 p{text-wrap:balance;margin-top:8px}
.veil .told3 .effect,.veil .told3 .note{color:#8ba497}
.veil .big{will-change:transform;pointer-events:none}
.veil .ways3{position:absolute;left:0;right:0;bottom:calc(18px + var(--b));display:flex;justify-content:center;gap:4px}
.veil .way3{position:relative;min-width:104px;min-height:64px;padding:8px 12px;display:flex;align-items:center;justify-content:center}
.veil .way3+.way3::before{content:"";position:absolute;left:-2px;top:16px;bottom:16px;width:1px;background:#5d746b}
.veil .late{position:absolute;left:0;right:0;padding:0 30px;text-align:center;font-size:19px;line-height:1.25;color:#8ba497;pointer-events:none;text-shadow:0 0 4px #0b0b0c,0 0 10px #0b0b0c}
.veil .others{position:absolute;left:0;right:0}
.veil .closer .others:has(.cure){display:flex;align-items:center;justify-content:center;gap:10px}
.veil .cure{display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:8px;padding:8px 4px;font-size:18px;line-height:1.15;color:#d9d0b8}
.veil .sets{padding:20px 34px;text-align:center;font-size:19px;line-height:1.3;color:#5d746b}
.veil .sets p{margin-bottom:20px;text-wrap:balance}
.veil .sets b{display:block;font-weight:400}
.veil .sets .on{color:#d9d0b8}
.veil .who{position:absolute;inset:0;overflow:hidden;touch-action:none;pointer-events:auto}
.veil .sky{position:absolute;inset:0;background:radial-gradient(72% 48% at 50% 48%,#1a2a29,#0b0d0d00)}
.veil .lines,.veil .star,.veil .skill3,.veil .core{position:absolute}
.veil .lines{left:0;top:0;pointer-events:none}
.veil .star{padding:0;border-radius:50%}
.veil .star i{position:absolute;inset:0;border-radius:50%;overflow:hidden;background:#0c0f0f;border:1.5px solid #8ba497;display:flex;justify-content:center;align-items:center}
.veil .star i canvas{flex:none}
.veil .star.rare{box-shadow:0 0 16px 4px rgba(217,208,184,.5)}
.veil .star .word{position:absolute;right:-7px;bottom:-7px;filter:drop-shadow(0 0 2px #0b0b0c) drop-shadow(0 0 3px #0b0b0c)}
.veil .skill3{display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:21px;line-height:1;color:#8ba497;font-variant-numeric:lining-nums}
.veil .skill3 em{position:relative;width:46px;height:2px;margin-top:5px;background:#263734}
.veil .skill3 em i{position:absolute;left:0;top:0;bottom:0;background:#8ba497}
.veil .core{display:flex;flex-direction:column;align-items:center;justify-content:center;pointer-events:none}
.veil .core .word+.word{margin-top:-6px}
.veil .touch{position:absolute;left:0;right:0;bottom:calc(8px + var(--b));text-align:center;font-size:18px;color:#5d746b;pointer-events:none}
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
.veil .card .also,.veil .aura{position:absolute;inset:3px;border-radius:5px;opacity:0;box-shadow:0 0 16px 4px rgba(226,214,176,.75),0 0 44px 12px rgba(190,205,170,.42)}
.veil .aura.far{inset:-2px;box-shadow:0 0 70px 20px rgba(214,206,160,.4)}
.veil .rise .dots,.veil .gain .dots{position:relative}
.veil .rise::before{content:"";position:absolute;inset:-26px;opacity:var(--k,0);background:radial-gradient(closest-side,rgba(226,214,176,.8),rgba(200,205,170,.3) 48%,rgba(190,205,170,0))}
.veil .gain{filter:drop-shadow(0 0 3px #0b0b0c) drop-shadow(0 0 6px #0b0b0c)}
.veil .gain .word{display:block;margin:2px 0 0 -3px}
.veil .turn{position:absolute;inset:0;display:none;align-items:center;justify-content:center;gap:34px;background:#0c0c0d;pointer-events:auto;z-index:9;font-size:22px}
.veil .turn .dots{transform:rotate(90deg);margin:14px}
@media (orientation:landscape) and (max-height:520px) and (pointer:coarse){.veil .turn{display:flex}}
`;
export function injectStyle() {
  if (typeof document === 'undefined' || document.getElementById('veil-ui')) return;
  const s = document.createElement('style'); s.id = 'veil-ui'; s.textContent = CSS; document.head.append(s);
}
