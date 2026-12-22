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
.veil .screen:not(.title)~.whisper,.veil .screen~.gest{visibility:hidden}
.veil .epitaph{position:absolute;left:0;right:0;display:flex;flex-direction:column;align-items:center;pointer-events:none}
.veil .after{font-size:20px;line-height:1.5;color:#b9b19b;text-shadow:0 0 3px #0b0b0c,0 1px 9px #0b0b0c}
.veil .choice{position:relative;display:inline-flex;align-items:center;justify-content:center;min-height:64px;min-width:112px;padding:8px 14px}
.veil .choice .cur{position:absolute;right:100%;margin-right:-12px;top:0;bottom:0;display:flex;align-items:center}
.veil .choice:focus-visible .word,.veil .icon:focus-visible .dots{outline:1px dotted #617c71;outline-offset:6px}
.veil .icon{position:absolute;width:64px;height:64px;display:flex;align-items:center;justify-content:center}
.veil .tomb .icon{background:radial-gradient(closest-side,rgba(12,12,13,.94),rgba(12,12,13,.86) 52%,rgba(12,12,13,0))}
.veil .sheet{position:absolute;left:0;top:0;transform-origin:50% 50%}
.veil .plate{position:absolute;left:0;top:0;transform-origin:0 0;will-change:transform}
.veil .plate button{position:absolute;inset:-6px}
.veil .thumb{position:absolute;left:0;top:0;pointer-events:none;will-change:transform,opacity}
.veil .dark::before{content:"";position:absolute;inset:-34%;opacity:var(--k,0);background:radial-gradient(closest-side,rgba(7,9,9,.92),rgba(7,9,9,.72) 50%,rgba(7,9,9,0))}
.veil .thumb .dots{position:relative}
.veil .text{color:#15120d;font-style:italic}
.veil div.text{position:absolute;text-align:left;white-space:nowrap}
.veil .slip{position:relative;display:inline-block;text-align:center}
.veil .slip .text{position:relative;text-wrap:balance}
.veil .peek{position:absolute;left:50%;top:0;width:132px;height:calc(46px + var(--t));margin-left:-66px;pointer-events:auto;touch-action:none}
.veil .peek .dots{position:absolute;left:50%;bottom:8px;transform:translateX(-50%)}
.veil .turn{position:absolute;inset:0;display:none;align-items:center;justify-content:center;gap:34px;background:#0c0c0d;pointer-events:auto;z-index:9;font-size:22px}
.veil .turn .dots{transform:rotate(90deg);margin:14px}
@media (orientation:landscape) and (max-height:520px) and (pointer:coarse){.veil .turn{display:flex}}
`;
export function injectStyle() {
  if (typeof document === 'undefined' || document.getElementById('veil-ui')) return;
  const s = document.createElement('style'); s.id = 'veil-ui'; s.textContent = CSS; document.head.append(s);
}
