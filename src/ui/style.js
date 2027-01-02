// Style of the interface, injected once. No transitions here: everything that moves follows clock.js.
const CSS = `
.veil:lang(ja),.veil:lang(zh){line-break:strict;word-break:auto-phrase;font-synthesis:none}.veil:lang(ko){word-break:keep-all;overflow-wrap:break-word;font-synthesis:none}.veil:lang(de){overflow-wrap:break-word}
.veil{position:fixed;inset:0;z-index:20;pointer-events:none;overflow:hidden;color:#cfc6ae;font:400 20px/1.34 VeilText,"Iowan Old Style",Georgia,serif;font-kerning:normal;
 --t:calc(env(safe-area-inset-top,0px)/var(--zoom,1));--b:calc(env(safe-area-inset-bottom,0px)/var(--zoom,1));--l:calc(env(safe-area-inset-left,0px)/var(--zoom,1));--r:calc(env(safe-area-inset-right,0px)/var(--zoom,1));
 -webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;-webkit-text-size-adjust:100%;text-size-adjust:100%;touch-action:none;overscroll-behavior:none;-webkit-font-smoothing:antialiased}
.veil *,.veil *::before{box-sizing:border-box;margin:0;padding:0}
.veil .dots{display:block;image-rendering:-webkit-optimize-contrast;image-rendering:crisp-edges;image-rendering:pixelated;pointer-events:none}
.veil button{-webkit-appearance:none;appearance:none;background:none;border:0;border-radius:0;color:inherit;font:inherit;text-align:center;cursor:pointer;touch-action:none;outline:none;pointer-events:auto;-webkit-tap-highlight-color:transparent}
.veil .word{display:inline-block;position:relative;vertical-align:top}
.veil .screen{position:absolute;inset:0;pointer-events:auto;touch-action:none;overflow:hidden}
.veil .black{background:#0c0c0d}
.veil .film9{position:absolute;inset:0;z-index:6;overflow:hidden}
.veil .film9 video{position:absolute;display:block;object-fit:fill;pointer-events:none}
.veil .at{position:absolute}
.veil .spoken{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.veil .line{position:absolute;left:0;right:0;text-align:center;text-wrap:balance}
.veil .line .word,.veil .mid .word{margin:0 auto}
.veil .mid{position:absolute;left:0;right:0;display:flex;justify-content:center;align-items:center}
.veil .ink span{display:inline-block;white-space:pre}
.veil .say{padding:0 calc(26px + var(--l)) 0 calc(26px + var(--r))}
.veil .whisper{position:absolute;left:0;right:0;text-align:center;text-wrap:balance;padding:0 34px;font-size:21px;line-height:1.3;color:#d8d0ba;text-shadow:0 0 3px #0b0b0c,0 0 3px #0b0b0c,0 1px 9px #0b0b0c,0 0 18px #0b0b0c}
.veil .named{position:absolute;left:0;right:0;top:50%;transform:translateY(-50%);display:flex;flex-direction:column;align-items:center;pointer-events:none}
.veil .named .pyre{position:relative;display:inline-block;line-height:0}.veil .named .blaze{position:absolute;max-width:none}.veil .named .word{position:relative;filter:drop-shadow(0 0 1px #0b0b0c) drop-shadow(0 1px 7px #0b0b0c)}
.veil .named p{position:relative;margin:4px 0 0;padding:0 24px;text-align:center;text-wrap:balance;font-size:23px;line-height:1.25;color:#f4eedd;text-shadow:0 0 2px #0b0b0c,0 0 3px #0b0b0c,0 0 4px #0b0b0c,0 0 6px #0b0b0c,0 0 8px #0b0b0c,0 1px 9px #0b0b0c,0 0 16px #0b0b0c}
.veil .named.under{top:var(--low)}.veil.flat .named.under{top:72%}.veil .named.foot{top:auto;bottom:calc(max(60px,11.5%) + var(--b));transform:none}
.veil .screen:not(.title):not(.tale):not(.dawn)~.whisper,.veil .screen:not(.title):not(.tale)~.named,.veil .screen~.gest{visibility:hidden}
.veil .epitaph{position:absolute;left:0;right:0;display:flex;flex-direction:column;align-items:center;pointer-events:none}
.veil .low{margin:12px 0 0;font-size:14px;line-height:1.2;letter-spacing:.02em;color:#77756c;font-variant-numeric:lining-nums}.veil .low~.low{margin-top:5px}
.veil .coins{font-size:27px;line-height:1;color:#ead9ac;font-variant-numeric:lining-nums;text-shadow:0 0 3px #0b0b0c,0 0 3px #0b0b0c,0 1px 9px #0b0b0c,0 0 16px #0b0b0c}
.veil .after{font-size:20px;line-height:1.5;color:#b9b19b;text-shadow:0 0 3px #0b0b0c,0 1px 9px #0b0b0c}
.veil .choice{position:relative;display:inline-flex;align-items:center;justify-content:center;min-height:64px;min-width:112px;padding:8px 14px}
.veil .deeds{position:absolute;left:0;right:0;display:flex;justify-content:center;pointer-events:none}
.veil .deeds .choice{flex:1 1 0;min-width:0;max-width:140px;min-height:48px;padding:4px 2px}
.veil .choice .cur{position:absolute;right:100%;margin-right:-12px;top:0;bottom:0;display:flex;align-items:center}
.veil .choice:focus-visible .word,.veil .icon:focus-visible .dots{outline:1px dotted #617c71;outline-offset:6px}
.veil .icon{position:absolute;width:64px;height:64px;display:flex;align-items:center;justify-content:center}
.veil .icon.wide{z-index:3}
.veil .icon.wide::before{content:"";position:absolute;inset:var(--wide)}
.veil .tag{font-size:15px;line-height:1;color:#8c9c8f;white-space:nowrap;pointer-events:none}
.veil .pack .coins{pointer-events:none}
.veil .words{flex:1;display:flex;flex-direction:column;align-items:center;text-align:center;padding:0 20px;font-size:clamp(16px,4.2vw,19px);line-height:1.26;color:#a59f8a}
.veil .words p{text-wrap:balance}
.veil .words .effect{color:#e2d8bd;margin-top:3px}
.veil .words .note{color:#b6b09a;margin-top:5px}
.veil .words .note.red{color:#cf6f54}
.veil .sore{left:0;right:0;top:calc(84px + var(--t));display:flex;flex-direction:column;align-items:center;pointer-events:none;text-align:center;font-size:18px;line-height:1.2;color:#d8d0ba;text-shadow:0 0 3px #0b0b0c,0 0 3px #0b0b0c,0 1px 9px #0b0b0c,0 0 16px #0b0b0c}
.veil .pack{background:#0b0d0d}
.veil .panel{touch-action:none}
.veil .slot{display:flex;align-items:center;justify-content:center;border:1px solid #4a625b;background:rgba(11,14,14,.72)}
.veil .slot::before{content:"";position:absolute;inset:0;opacity:var(--lit,0);background:radial-gradient(closest-side,rgba(217,208,184,.42),rgba(217,208,184,.1));box-shadow:0 0 0 1px #d9d0b8}
.veil .slot canvas{position:relative;display:block}
.veil .slot.bare{border-color:#2a3a37}
.veil .slot.gone canvas{visibility:hidden}
.veil .slot.on{border-color:#d9d0b8;box-shadow:0 0 14px rgba(217,208,184,.28)}
.veil .slot.fresh::after{content:"";position:absolute;right:5px;top:5px;width:7px;height:7px;border-radius:50%;background:#e2d9c0}
.veil .loose{left:0;top:0;z-index:2;pointer-events:none;filter:drop-shadow(4px 9px 5px rgba(0,0,0,.7))}
.veil .panel .red,.veil .closer .red{color:#d8775b}
.veil .row3{font-size:20px;line-height:1.1;color:#d9d0b8;text-align:center;pointer-events:none;white-space:nowrap}
.veil .purse{display:flex;align-items:center;gap:12px}
.veil .ray{justify-content:center;gap:5px;pointer-events:none}
.veil .life{height:6px;background:#2c1512}
.veil .life i,.veil .life b{position:absolute;top:0;bottom:0;left:0;background:#a33a28}
.veil .life u{position:absolute;top:0;bottom:0;background:#fff7e9}
.veil .rack5{display:flex;justify-content:center;align-items:flex-start;gap:8px;font-size:18px;line-height:1.15;color:#d9d0b8;text-align:center}
.veil .rack5>p{align-self:center;padding:0 20px;color:#d8775b}
.veil .cure5b{display:block;padding:0;color:inherit;font:inherit}
.veil .cure5b .slot{position:relative;margin-bottom:5px;border-color:#4a625b}
.veil .cure5b .slot.on{border-color:#d9d0b8}
.veil .cure5b em{position:absolute;right:6px;top:3px;font-style:normal;font-size:17px;color:#e2d8bd}
.veil .cure5b span{display:block}
.veil .cure5b .brief5{font-size:16px;line-height:1.08}
.veil .cure5b .brief5 .more{white-space:normal}
.veil .cure5b.off{opacity:.45}
.veil .pain5{font-size:19px;text-shadow:0 0 3px #0b0b0c,0 0 6px #0b0b0c,0 0 12px #0b0b0c}
.veil .life b{left:auto;right:0;background:repeating-linear-gradient(90deg,#0b0d0d 0 3px,#6a2419 3px 5px)}
.veil .tabs{display:flex;justify-content:center;gap:8px;padding:0 14px;box-sizing:border-box}
.veil .tab3{position:relative;flex:1 1 0;min-width:0;max-width:72px;border:1px solid #4a625b;background:linear-gradient(#18211f,#0e1313);box-shadow:inset 0 1px 0 #ffffff14,0 3px 6px #0008;display:flex;align-items:center;justify-content:center;padding:0}
.veil .tab3::before{content:"";position:absolute;inset:3px;border:1px solid #26332f;pointer-events:none}
.veil .tab3.on{border-color:#d9d0b8;background:linear-gradient(#22302d,#151d1b)}
.veil .tab3.on::before{border-color:#6f897e}
.veil .closer{position:absolute;inset:0;z-index:2;pointer-events:auto;touch-action:none;overflow:hidden}
.veil .closer::before{content:"";position:absolute;inset:0;opacity:var(--k,0);background:radial-gradient(70% 46% at 50% 58%,rgba(26,38,35,.97),rgba(10,12,12,.97))}
.veil .told3{position:absolute;left:0;right:0;padding:0 34px;text-align:center;font-size:21px;line-height:1.28;color:#d9d0b8;pointer-events:none}
.veil .gauges{margin:12px auto 0;width:max-content;font-size:18px;line-height:1.25;color:#d9d0b8;text-align:left}
.veil .gauges div{display:flex;align-items:center;gap:12px}
.veil .gauges span{width:92px}
.veil .gauges canvas{display:block}
.veil .gauges .by{justify-content:center}
.veil .gauges .by span{width:auto}
.veil .gauges b{font-weight:400;color:#fff7e9}
.veil .gauges em{font-style:normal;color:#8ba497}
.veil .gauges p{margin-top:5px;font-size:16px;text-align:center;color:#8ba497}
.veil .cure5 span{width:66px}
.veil .gauges .shuts{margin-top:7px;font-size:18px;color:#fff7e9}
.veil .recipe5{display:flex;align-items:center;justify-content:center;gap:6px;margin-top:14px;font-size:20px;line-height:1;color:#8ba497}
.veil .recipe5 i{display:flex;align-items:center;justify-content:center;width:42px;height:42px;box-sizing:border-box;border:1px solid #26332f;background:#0b0d0d}
.veil .recipe5 i canvas{opacity:.28}
.veil .recipe5 i.on{border-color:#6f897e}
.veil .recipe5 i.on canvas{opacity:1}
.veil .sale5{display:flex;align-items:center;justify-content:center;gap:9px;margin-top:12px;font-size:18px;line-height:1.15;color:#e2d8bd}
.veil .brief5{display:flex;flex-direction:column;align-items:center;font-size:17px;line-height:1.14;color:#d9d0b8;text-align:center;text-wrap:balance;text-shadow:0 0 3px #0b0b0c,0 0 6px #0b0b0c;pointer-events:none}
.veil .brief5.row{flex-direction:row;justify-content:center;gap:14px}
.veil .aside5{line-height:1.1;font-size:16px}
.veil.flat .aside5 .more{white-space:normal!important}
.veil .brief5 .more{color:#fff7e9;white-space:nowrap}
.veil .brief5 .less{color:#d8775b;white-space:nowrap}
.veil .nails{display:flex;align-items:center;justify-content:center;gap:9px;font-size:16px;line-height:1;pointer-events:none;text-shadow:0 0 3px #0b0b0c}
.veil .nails canvas{flex:none;position:static;image-rendering:pixelated}
.veil .told3 .nails{margin-top:3px}
.veil .said .nails{margin:0 0 5px}
.veil .row3{display:flex;align-items:center;justify-content:center;gap:10px}
.veil .slot .nails{position:absolute;left:0;right:0;bottom:2px}
.veil .slot.gone .nails{visibility:hidden}
.veil .ware .nails{position:absolute;left:0;right:0;bottom:-15px;z-index:1}
.veil .told3 p{text-wrap:balance;margin-top:8px}
.veil .told3 .effect,.veil .told3 .note{color:#8ba497}
.veil .big{will-change:transform;pointer-events:none;background:radial-gradient(closest-side,#1b2725,#0b0e0e)}
.veil .ways3{position:absolute;left:0;right:0;bottom:calc(18px + var(--b));display:flex;justify-content:center;gap:10px}
.veil .plate3{position:relative;height:58px;display:flex;align-items:center;justify-content:center;border:1px solid #6f897e;background:radial-gradient(circle at 9px 9px,#8ba497 0 1.6px,#0000 2.2px),radial-gradient(circle at calc(100% - 9px) 9px,#8ba497 0 1.6px,#0000 2.2px),radial-gradient(circle at 9px calc(100% - 9px),#8ba497 0 1.6px,#0000 2.2px),radial-gradient(circle at calc(100% - 9px) calc(100% - 9px),#8ba497 0 1.6px,#0000 2.2px),repeating-linear-gradient(115deg,#ffffff07 0 1px,#0000 1px 4px),linear-gradient(#26352f,#121a18);box-shadow:inset 0 1px 0 #ffffff1c,inset 0 -2px 0 #00000070,0 0 0 2px #0b0d0d,0 0 0 3px #2f413c,0 5px 10px #000a}
.veil .plate3 i{position:absolute;inset:4px;border:1px solid #3e544d;pointer-events:none}
.veil .plate3.main{border-color:#d9d0b8;box-shadow:inset 0 1px 0 #ffffff2c,inset 0 -2px 0 #00000070,0 0 0 2px #0b0d0d,0 0 0 3px #6f897e,0 5px 10px #000a}
.veil .plate3.main i{border-color:#6f897e}
.veil .plate3.lit{filter:brightness(1.45);box-shadow:inset 0 2px 6px #000c,0 0 0 2px #0b0d0d,0 0 0 3px #6f897e}
.veil .film9 .cross9{position:absolute;width:56px;height:56px;padding:0}
.veil .late{position:absolute;left:0;right:0;padding:0 30px;text-align:center;font-size:19px;line-height:1.25;color:#8ba497;pointer-events:none;text-shadow:0 0 4px #0b0b0c,0 0 10px #0b0b0c,0 0 2px #0b0b0c}
.veil .all{inset:0;pointer-events:none}
.veil .held3{position:absolute;padding:0}
.veil .ware{position:absolute;left:0;top:0;padding:0;display:flex;align-items:flex-end;justify-content:center;will-change:transform}
.veil .cost{display:flex;align-items:center;justify-content:center;gap:5px;font-size:24px;line-height:1;color:#ead9ac;font-variant-numeric:lining-nums;text-shadow:0 0 3px #0b0b0c,0 0 3px #0b0b0c,0 1px 8px #0b0b0c;pointer-events:none}
.veil .cost b{font-weight:400}
.veil .cost.dear{color:#b9b19b;opacity:.6}
.veil .cost.red b{color:#d8775b}
.veil .cost.alone{margin-top:14px;font-size:28px}
.veil .plate3 .cost{margin-left:14px;font-size:27px}
.veil .bar{position:absolute;left:0;right:0;bottom:calc(6px + var(--b));height:64px;display:flex;align-items:center;justify-content:center;gap:4px}
.veil .mode{position:relative;width:min(33vw,170px);height:64px;display:flex;align-items:center;justify-content:center;padding:0}
.veil .mode.on::before{content:"";position:absolute;left:32%;right:32%;bottom:8px;height:2px;background:#d9d0b8}
.veil .sum3{display:flex;align-items:center;justify-content:center;gap:8px;min-width:104px;pointer-events:none}
.veil .foot3{position:absolute;left:0;right:0;bottom:calc(18px + var(--b));display:flex;flex-direction:column;align-items:center;gap:18px}
.veil .line3{padding:0 32px;box-sizing:border-box;max-width:560px;margin:0 auto;text-align:center;font-size:21px;line-height:1.25;color:#d8d0ba;text-wrap:balance;pointer-events:none;text-shadow:0 0 3px #0b0b0c,0 0 3px #0b0b0c,0 1px 9px #0b0b0c,0 0 18px #0b0b0c}
.veil .foot3.many{gap:42px}
.veil .pick3{position:relative;display:flex;gap:10px;justify-content:center}
.veil .pick3.high{flex-direction:column}
.veil .seat3{position:absolute;left:50%;top:-31px;transform:translateX(-50%);display:flex;align-items:center;justify-content:center;height:24px;padding:0 8px;border:1px solid #6f897e;background:#101514;pointer-events:none}
.veil .plate3 .seat3{left:14px;top:-13px;transform:none;border-color:#d9d0b8}
.veil .pick3.theirs .plate3:not(.chosen3){opacity:.62}
.veil .foot7{position:absolute;left:0;right:0;bottom:calc(18px + var(--b));padding:0 18px;display:flex;flex-direction:column;align-items:center;gap:7px}
.veil .foot7 .brief5{display:block;max-width:360px;font-size:18px}
.veil .foot7 .pick3{margin-top:13px}
.veil .foot7.many .pick3{margin-top:37px}
.veil .over9{position:absolute;inset:0;z-index:4;pointer-events:auto;touch-action:none;overflow:hidden}
.veil .veil9{position:absolute;inset:0;background:rgba(6,8,8,.78)}
.veil .screen>.veil9{background:rgba(6,8,8,.45)}
.veil .veil9 .foot7,.veil.flat .veil9 .foot7{left:50%;right:auto;top:50%;bottom:auto;transform:translate(-50%,-50%);box-sizing:border-box;padding:22px 14px 6px;border:1px solid #6f897e;background:#0c0f0f;box-shadow:0 0 0 3px #0b0d0d,0 0 0 4px #3e544d,0 14px 40px #000c}
.veil .sells9 .note9{margin:0;padding-bottom:14px;max-width:340px;font-size:17px;line-height:20px;text-align:center;text-wrap:balance;color:#cfc6ae}
.veil .sells9 .note9.red{color:#d8775b}
.veil .sells9 .off9{opacity:.5;pointer-events:none}
.veil .sells9 .had9{min-height:44px;padding:0 14px;font:inherit;font-size:17px;color:#b9b19b;text-decoration:underline;text-underline-offset:3px}
.veil .sells9 .shut9{position:absolute;right:0;top:0}
.veil .outs9{position:absolute;left:0;right:0;bottom:calc(44px + var(--b))}
.veil.flat .outs9{bottom:calc(16px + var(--b))}
.veil .cost9{display:flex;margin-bottom:10px;flex-direction:column;align-items:center;gap:5px;min-height:30px;font-size:28px;line-height:30px;color:#e0a63c}
.veil .cost9 .first9{padding:3px 10px;border:1px solid #e0a63c;font-size:16px;line-height:18px;font-weight:400}
.veil .padlock9{display:block;line-height:0;color:#a9b3a4;pointer-events:none}
.veil .avatar>.padlock9{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%)}
.veil .title .lines6 .padlock9{position:absolute;top:50%;transform:translateY(-54%);color:#e2d9c0;opacity:var(--k,0)}
.veil .icon>.padlock9{position:absolute;right:7px;bottom:9px;padding:3px;border-radius:50%;background:#0b0d0dcc;color:#e2d9c0}
.veil.flat .foot7{top:0;bottom:0;right:var(--r);justify-content:center}
.veil .his{position:absolute;left:0;right:0;padding:0 34px;text-align:center;font-size:21px;line-height:1.25;color:#d8d0ba;text-wrap:balance;pointer-events:none;text-shadow:0 0 3px #0b0b0c,0 0 3px #0b0b0c,0 1px 9px #0b0b0c,0 0 18px #0b0b0c}
.veil .gothic{font-family:Veil12,VeilText,serif;font-kerning:none;line-height:1.12;color:#e0d8c2;text-shadow:0 0 2px #0b0b0c,0 0 3px #0b0b0c,0 0 5px #0b0b0c,0 1px 10px #0b0b0c,0 0 20px #0b0b0c}
.veil .sum3 .dots{margin-right:-15px}
.veil .flies{left:0;top:0;z-index:3;pointer-events:none}
.veil .others{position:absolute;left:0;right:0;display:flex;align-items:center;justify-content:center;gap:12px}
.veil .who{position:absolute;inset:0;overflow:hidden;touch-action:none;pointer-events:auto}
.veil .who em{position:relative;display:block;height:2px;background:#22302d}
.veil .who em i{position:absolute;left:0;top:0;bottom:0;background:#8ba497}
.veil .top3{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px}
.veil .top3 em{width:62%}
.veil .luck3{position:absolute;right:16px;top:0;height:inherit;display:flex;align-items:center;gap:5px}
.veil .top3 em i{background:#d9d0b8}
.veil .skill3{display:flex;align-items:center;gap:14px;padding:0 16px}
.veil .art3{flex:none;display:flex;align-items:center;justify-content:center}
.veil .said3{flex:1;min-width:0}
.veil .said3 p{margin-top:3px;font-size:16px;line-height:1.2;color:#a9b3a4;white-space:nowrap}
.veil .tight .said3 p{margin-top:1px;font-size:15px}
.veil .name3{display:flex;align-items:flex-end;margin-left:-3px}
.veil .name3 em{flex:1;height:1px;margin:0 10px 10px 8px;background:#33463f}
.veil .tight .name3 em{margin-bottom:8px}
.veil .name3 b,.veil .luck3 b{font-weight:400;font-size:30px;line-height:1.05;color:#d9d0b8;font-variant-numeric:lining-nums}
.veil .card3{position:absolute;left:0;padding:0;display:flex;flex-direction:column;border:1px solid #4a625b;background:#0d1111;box-shadow:-5px 3px 12px rgba(0,0,0,.6);will-change:transform}
.veil .card3 div{display:flex;align-items:center;justify-content:center;overflow:hidden;width:100%}
.veil .card3 span{display:flex;align-items:center;justify-content:center;padding:0 6px;font-size:17px;line-height:1.05;color:#a9b3a4;text-wrap:balance;width:100%}
.veil .card3.rare{border-color:#a59e86;box-shadow:0 0 14px 1px rgba(217,208,184,.35)}
.veil .card3.on{border-color:#e2d9c0;background:#162120}
.veil .card3.on span{color:#e2d9c0}
.veil .spell3{display:flex;align-items:center;gap:16px;width:100%;padding:0 16px;box-sizing:border-box;text-align:left;background:none;border:0;color:inherit;font:inherit}
.veil .spell3 .slot,.veil .bones3 .slot{position:relative;flex:none}
.veil .spell3 .does4{flex:1;min-width:0}
.veil .spell3 p{margin-top:3px;font-size:17px;line-height:1.22;color:#a9b3a4}
.veil .spell3 .turns{display:flex;align-items:center;gap:10px;margin-top:7px;color:#8ba497;font-size:16px;line-height:1.1;white-space:nowrap}
.veil .spell3 em{flex:1;max-width:110px}
.veil .tight .spell3 p{font-size:15.5px;line-height:1.15;margin-top:1px}
.veil .tight .spell3 .turns{margin-top:4px;font-size:15px}
.veil .bones3{position:absolute;padding:0 16px;box-sizing:border-box;color:#8ba497;font-size:17px;line-height:1.2}
.veil .bones3 p+p{margin-top:12px}
.veil .who.tight .bones3{font-size:15.5px}
.veil .who.tight .bones3 p+p{margin-top:6px}
.veil .bones3 div{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}
.veil .bones3 button{padding:0;color:inherit}
.veil .under3{position:absolute;left:0;right:0;padding:0 28px;text-align:center;font-size:calc(21px*var(--z,1));line-height:1.28;color:#d9d0b8;pointer-events:none}
.veil .under3 p{text-wrap:balance;margin-top:calc(9px*var(--z,1))}
.veil .under3 .quiet{color:#8ba497;font-size:calc(19px*var(--z,1))}
.veil .under3 .has{color:#d9d0b8;font-size:calc(19px*var(--z,1))}
.veil .of3{display:flex;align-items:center;justify-content:center;gap:10px;color:#8ba497;font-size:19px;line-height:1.2}
.veil .sheet{position:absolute;left:0;top:0;transform-origin:50% 50%}
.veil .plate{position:absolute;left:0;top:0;transform-origin:0 0;will-change:transform}
.veil .plate button{position:absolute;inset:-6px}
.veil .print{left:0;top:0;transform-origin:50% 50%;will-change:transform,opacity}
.veil .told{left:0;right:0;pointer-events:none;text-align:center;font-size:19px;line-height:1.28;color:#aaa48f;text-shadow:0 0 3px #0b0b0c,0 1px 8px #0b0b0c}
.veil .said{position:absolute;left:0;right:0;top:0;padding:0 34px}
.veil .said p{text-wrap:balance}
.veil .said .effect{color:#e2d8bd;margin-top:3px}
.veil .said .swap{color:#c4684e;margin-top:5px}
.veil .tip6{position:absolute;transform:translateX(-50%);box-sizing:border-box;padding:11px 46px 12px 18px;background:#0c0d0df0;border:1px solid #3d524b;box-shadow:0 0 0 3px #0c0d0dc0;pointer-events:none}
.veil .tip6 p{text-wrap:pretty}
.veil .tip6 button{position:absolute;right:0;top:0;width:44px;height:44px;display:flex;align-items:center;justify-content:center;pointer-events:auto}
.veil .thumb{position:absolute;left:0;top:0;pointer-events:none;will-change:transform,opacity}
.veil .dark::before{content:"";position:absolute;inset:-34%;opacity:var(--k,0);background:radial-gradient(closest-side,rgba(7,9,9,.92),rgba(7,9,9,.72) 50%,rgba(7,9,9,0))}
.veil .thumb .dots{position:relative}
.veil .peek{position:absolute;left:50%;top:0;width:92px;height:calc(84px + var(--t));margin-left:-46px;pointer-events:auto;touch-action:none}
.veil .peek .dots{position:absolute;left:50%;top:calc(var(--t) + 14px);transform:translateX(-50%)}
.veil .sleepers .words{position:absolute;color:#cfc6ae;display:flex;flex-direction:column;justify-content:center;gap:9px;pointer-events:none}
.veil .sleepers .words .word{align-self:flex-start;margin-left:-3px}
.veil .sleepers .words .ink{margin:0;align-self:flex-start;text-align:left;font-size:19px;line-height:1.22}
.veil .sleepers .words .rank5{color:#8ba497;line-height:1}
.veil .sleepers .words .lack{color:#8ba497}
.veil .daily{position:absolute;inset:0;z-index:3;background:#0c0d0d}
.veil .daily .head{position:absolute;display:flex;flex-direction:column;align-items:center;gap:6px}
.veil .daily .head .word{margin:0 auto}
.veil .daily .head .ink{margin:4px 0 0;padding:0 24px;max-width:420px;font-size:18.5px;line-height:1.24;text-align:center;text-wrap:balance;color:#aaa48f}
.veil .daily .head .next6{margin-top:0;color:#cfc6ae}
.veil .daily .told{position:absolute;display:flex;align-items:center;justify-content:center;gap:12px;text-align:left}
.veil .daily .words6{display:flex;flex-direction:column;gap:5px;min-width:0}
.veil .daily .words6 .ink{margin:0;font-size:17.5px;line-height:1.2}
.veil .daily .words6 .lack{color:#8ba497}
.veil .board6{position:absolute}
.veil .over6,.veil .line6{display:flex;align-items:center;gap:9px}
.veil .over6{height:38px;border-bottom:1px solid #3e544d;color:#8ba497;font-size:15.5px;align-items:flex-end;padding:0 6px 6px 2px}
.veil .over6 .word{flex:1;margin-bottom:-3px}
.veil .m6,.veil .n6{flex:none;text-align:right;font-variant-numeric:tabular-nums lining-nums}
.veil .m6{width:var(--far,78px)}.veil .n6{width:var(--fell,56px)}
.veil .rows6{position:absolute;left:0;right:0;top:38px;overflow:hidden;touch-action:none;pointer-events:auto;-webkit-mask-image:linear-gradient(180deg,rgba(0,0,0,calc(1 - var(--up,0))) 0,#000 26px,#000 calc(100% - 30px),rgba(0,0,0,calc(1 - var(--down,0))) 100%);mask-image:linear-gradient(180deg,rgba(0,0,0,calc(1 - var(--up,0))) 0,#000 26px,#000 calc(100% - 30px),rgba(0,0,0,calc(1 - var(--down,0))) 100%)}
.veil .line6{color:#aaa48f;font-size:17.5px;padding:0 6px 0 2px;pointer-events:none}
.veil .line6 em{flex:none;width:28px;text-align:right;font-style:normal;color:#7f8c82;font-variant-numeric:tabular-nums lining-nums}
.veil .line6 .gothic{flex:none;transform-origin:0 50%;overflow:hidden;white-space:nowrap;text-overflow:clip;text-align:left;color:#cfc6ae;padding:3px 0;-webkit-mask-image:linear-gradient(90deg,#000 calc(100% - 14px),transparent);mask-image:linear-gradient(90deg,#000 calc(100% - 14px),transparent)}
.veil .line6.mine6{color:#efe7cf;background:linear-gradient(90deg,transparent,rgba(97,124,113,.24) 18%,rgba(97,124,113,.24) 82%,transparent)}
.veil .line6.mine6 em,.veil .line6.mine6 .gothic{color:#efe7cf}
.veil .line6.hid6{opacity:.5}
.veil .line6 .said6{flex:1;text-align:center;color:#cfc6ae}
.veil .line6 .does6{flex:1;text-align:center;line-height:34px;border:1px solid #3e544d;border-radius:8px;color:#e6dec8}
.veil .line6.apart6{position:absolute;left:0;right:0;bottom:0;border-top:1px solid #3e544d}
.veil .empty6{margin-top:22px;text-align:center;font-size:18px;color:#8ba497;text-wrap:balance;padding:0 20px}
.veil .note6{height:28px;text-align:center;pointer-events:none}
.veil .note6 .ink{margin:0;font-size:17px;line-height:1.2;color:#8ba497}
.veil .note6 .ink.red{color:#c4684e}
.veil .daily .google{pointer-events:auto}
.veil .persona6{position:absolute;inset:0;z-index:3;background:#0c0d0d;pointer-events:auto;touch-action:none}
.veil .who6{position:absolute;display:flex;flex-direction:column;align-items:center}
.veil .who6 input{display:block;margin-top:8px;padding:0;background:none;border:0;border-radius:0;outline:none;text-align:center;font-family:Veil12,VeilText,serif;font-kerning:none;color:#e6dec8;caret-color:#8ba497;pointer-events:auto;-webkit-user-select:text;user-select:text;touch-action:auto}
.veil .who6 input::placeholder{color:#617c71;opacity:1}
.veil .who6 i{width:190px;height:1px;background:linear-gradient(90deg,transparent,#8ba497 22%,#8ba497 78%,transparent)}
.veil .who6 input:focus+i{background:linear-gradient(90deg,transparent,#cfc6ae 12%,#cfc6ae 88%,transparent)}
.veil .who6 .note6{margin-top:7px;width:100%}
.veil .faces6{position:absolute;overflow:hidden;touch-action:none;pointer-events:auto;-webkit-mask-image:linear-gradient(180deg,rgba(0,0,0,calc(1 - var(--up,0))) 0,#000 34px,#000 calc(100% - 40px),rgba(0,0,0,calc(1 - var(--down,0))) 100%);mask-image:linear-gradient(180deg,rgba(0,0,0,calc(1 - var(--up,0))) 0,#000 34px,#000 calc(100% - 40px),rgba(0,0,0,calc(1 - var(--down,0))) 100%)}
.veil .avatar{pointer-events:none}
.veil .title .shade6{position:absolute;left:0;right:0;bottom:0;pointer-events:none;opacity:0;background:linear-gradient(180deg,rgba(8,9,9,0),rgba(8,9,9,.5) 22%,rgba(8,9,9,.72) 60%,rgba(8,9,9,.8))}
.veil .title .lines6 button{isolation:isolate}
.veil .title .lines6 button::before{content:"";position:absolute;inset:-4px -4%;background:radial-gradient(closest-side,rgba(8,9,9,calc(.8*var(--k,0))),rgba(8,9,9,calc(.5*var(--k,0))) 55%,rgba(8,9,9,0));z-index:-1}
.veil .title .lines6 button.new6::after{content:"";width:7px;height:7px;margin:2px -17px 0 10px;border-radius:50%;background:#e2d9c0;box-shadow:0 0 5px #0b0b0c;opacity:var(--k,0)}
.veil .title .mark6{position:absolute;left:calc(14px + var(--l));bottom:calc(12px + var(--b));font-size:14.5px;line-height:1;color:#7f8c82;pointer-events:none;opacity:0;text-shadow:0 0 4px #0b0b0c,0 0 8px #0b0b0c;font-variant-numeric:lining-nums}
.veil .menu6{position:absolute;inset:0;z-index:3;background:#0c0d0d;pointer-events:auto;touch-action:none}
.veil .menu6 .him6{position:absolute;display:flex;flex-direction:column;align-items:center;gap:8px;padding:0}
.veil .menu6 .him6 .word{margin:0 auto}
.veil .menu6 .him6 .pen6{position:absolute;width:28px;height:28px;margin:-14px 0 0 -14px;display:flex;align-items:center;justify-content:center;border-radius:50%;background:#0c0d0d}
.veil .menu6 .him6 .pencil{display:block;line-height:0;color:#cfc6ae;pointer-events:none}
.veil .menu6 .him6 .called6{position:relative;display:block}
.veil .menu6 .him6 .called6>.pencil{position:absolute;left:100%;top:50%;margin-left:6px;transform:translateY(-50%)}
.veil .menu6 .row6{position:absolute;display:flex;align-items:center;justify-content:space-between}
.veil .menu6 .row6+.row6{border-top:1px solid #1f2b29}
.veil .menu6 .pair6{display:flex;align-items:center;gap:4px}
.veil .menu6 .pair6 button{min-height:44px;padding:0 7px}
.veil .menu6 .pair6 button:last-child{padding-right:0}
.veil .menu6 .level6{position:relative;height:44px;touch-action:none;pointer-events:auto}
.veil .menu6 .level6 i{position:absolute;left:0;right:0;top:50%;height:2px;margin-top:-1px;background:#263834}
.veil .menu6 .level6 b{position:absolute;left:0;top:50%;height:2px;margin-top:-1px;background:#cfc6ae}
.veil .menu6 .level6 u{position:absolute;top:50%;width:3px;height:7px;margin:-3.5px 0 0 -1.5px;background:#4a6059}
.veil .menu6 .level6 u.on{background:#cfc6ae}
.veil .menu6 .level6 s{position:absolute;top:50%;width:11px;height:11px;margin:-6.5px 0 0 -6.5px;transform:rotate(45deg);background:#0c0d0d;border:1.5px solid #cfc6ae;box-shadow:0 0 0 3px #0c0d0d}
.veil .menu6 .level6.held s{background:#cfc6ae}
.veil .menu6 .go6{width:100%;height:100%;display:flex;align-items:center;justify-content:space-between;padding:0}
.veil .menu6 .now6{display:flex;align-items:center;gap:12px}
.veil .menu6 .tongue6{position:absolute;display:flex;align-items:center;justify-content:center;padding:0;border-top:1px solid #1f2b29}
.veil .menu6 .go6 svg{display:block;color:#8ba497}
.veil .left6{position:absolute;inset:0;z-index:4;background:#000;pointer-events:auto;touch-action:none;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:28px;text-align:center}
.veil .keys6{position:absolute;inset:0;z-index:3;background:#0c0d0d;pointer-events:auto;touch-action:none}
.veil .homes9{position:absolute;inset:0;z-index:3;background:#0c0d0d;pointer-events:auto;touch-action:none}
.veil .homes9 .head6{position:absolute;left:0;right:0;display:flex;justify-content:center;pointer-events:none}
.veil .homes9 .one9{position:absolute;padding:0;overflow:hidden;box-shadow:0 0 0 1px #263834}
.veil .homes9 .one9 .dots{position:absolute;left:0;top:0}
.veil .homes9 .one9.on9{box-shadow:0 0 0 3px #0c0d0d,0 0 0 4.5px #cfc6ae}
.veil .homes9 .one9:disabled{display:flex;align-items:center;justify-content:center;background:#0f1211;font-size:21px;color:#617c71}
.veil .homes9 .last9{position:absolute;left:0;right:0;margin:0 auto;width:max-content;min-height:44px;padding:0 14px}
.veil .keys6 .head6{position:absolute;left:0;right:0;display:flex;justify-content:center;pointer-events:none}
.veil .keys6 .box6{position:absolute;overflow:hidden;touch-action:none;pointer-events:auto;-webkit-mask-image:linear-gradient(180deg,rgba(0,0,0,calc(1 - var(--up,0))) 0,#000 26px,#000 calc(100% - 40px),rgba(0,0,0,calc(1 - var(--down,0))) 100%);mask-image:linear-gradient(180deg,rgba(0,0,0,calc(1 - var(--up,0))) 0,#000 26px,#000 calc(100% - 40px),rgba(0,0,0,calc(1 - var(--down,0))) 100%)}
.veil .keys6 .in6{position:absolute;left:0;right:0;top:0;pointer-events:none}
.veil .keys6 .two6{columns:2;column-gap:36px}
.veil .keys6 section{padding-bottom:22px}
.veil .keys6 .two6 section{break-inside:avoid;padding-bottom:16px}
.veil .keys6 section .word{margin-left:-5px}
.veil .keys6 dl{margin:2px 0 0}
.veil .keys6 dl>div{display:flex;justify-content:space-between;align-items:baseline;gap:18px;padding:7px 0;border-top:1px solid #1f2b29;font-size:17px;line-height:1.22}
.veil .keys6 dt{flex:0 1 auto;max-width:56%;color:#cfc6ae}
.veil .keys6 dd{flex:0 1 auto;margin:0;text-wrap:balance;text-align:right;color:#8ba497}
.veil .help6{position:absolute;inset:0;z-index:3;background:#0c0d0d;pointer-events:auto;touch-action:none}
.veil .help6 .head6{position:absolute;left:0;right:0;display:flex;justify-content:center;pointer-events:none}
.veil .help6 .says6{position:absolute;margin:0;font-size:18px;line-height:1.3;color:#8ba497;text-wrap:balance}
.veil .help6 .more6{position:absolute;min-height:48px;padding:0}
.veil .menu6 .acc6{position:absolute;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;font-size:17px;color:#8ba497;text-align:center}
.veil .menu6 .acc6 button:not(.google){min-height:42px;padding:0 14px}
.veil .menu6 .acc6 .two6{display:flex;justify-content:center} .veil .menu6 .acc6 .two6 button{padding:0 9px} .veil .menu6 .acc6 .two6.down6{flex-direction:column;align-items:center} .veil .menu6 .acc6 .down6 button{min-height:36px}
.veil .faces6 .on6{border-radius:50%;box-shadow:0 0 0 1.5px #cfc6ae}
.veil .sleepers .words.alone .ink{align-self:center;text-align:center;font-size:21px}
.veil.flat .sleepers .words .ink{font-size:17px}
.veil .marks8{position:absolute;inset:0;z-index:3;background:#0c0d0d;pointer-events:auto;touch-action:none}
.veil .room8,.veil .page8,.veil .company8{position:absolute;inset:0;overflow:hidden}
.veil .page8{pointer-events:none}
.veil .steles8{position:absolute;inset:0;pointer-events:none;will-change:transform}
.veil .page8>.dots{pointer-events:none}
.veil .page8 button{pointer-events:auto}
.veil .page8.shut8 button{pointer-events:none}
.veil .turns8{position:absolute;height:0}
.veil .one8{position:absolute;padding:0;display:flex;flex-direction:column;align-items:center;gap:5px;color:#cfc6ae;touch-action:manipulation}
.veil .halo5{position:absolute;inset:-1px;border-radius:50%;box-shadow:0 0 0 1.5px #cfc6ae,0 0 14px #8ba49766;opacity:0;pointer-events:none}
.veil .marks8 .bank8 .ink{text-shadow:none}
.veil .one8 .word{display:flex;justify-content:center;pointer-events:none}
.veil .mark8{position:absolute;padding:0;display:flex;align-items:center;justify-content:center;touch-action:manipulation}
.veil .mark8 .dots{flex:none}
.veil .heart8 .word{position:absolute;left:0;right:0;top:50%;transform:translateY(-50%);display:flex;justify-content:center}
.veil .head8{position:absolute;text-align:center;color:#8ba497}
.veil .head8>.word{display:flex;justify-content:center}
.veil .head8 .bank8 .ink{margin:2px 0 0;line-height:1.1;color:#cfc6ae}
.veil .turn8{position:absolute;top:-4px;width:52px;height:52px;display:flex;align-items:center;justify-content:center;color:#cfc6ae;padding:0}
.veil .about8{justify-content:center}
.veil .about8 .dim{color:#7f8c82;font-size:16.5px}
.veil .about8 .word{margin:0 auto}
.veil .marks8 .plate3.off{opacity:.45}
.veil .grace{position:absolute;padding:3px;box-sizing:border-box;color:#7f8c82;touch-action:manipulation;border:1px solid rgba(97,124,113,calc(var(--k,0)*.32));display:flex;flex-direction:column;align-items:center;justify-content:space-between}
.veil .grace.had{border-color:#cfc6ae;color:#cfc6ae}
.veil .grace .price{font-family:Veil12,VeilText,serif;font-size:18px;line-height:18px;height:18px;opacity:var(--k,0)}
.veil .about{position:absolute;display:flex;flex-direction:column;align-items:center;gap:3px;text-align:center;pointer-events:none}
.veil .about .ink{margin:0;font-size:18.5px;line-height:1.2}
.veil .needs{position:absolute;display:flex;align-items:center;justify-content:center;pointer-events:none}
.veil .needs .ink{margin:0}
.veil .gauge5{position:absolute;height:2px;background:#1f3433;pointer-events:none}
.veil .gauge5 .fill{position:absolute;left:0;top:0;height:2px;background:#cfc6ae;transition:width .3s}
.veil .gauge5 .notch{position:absolute;top:-4px;width:6px;height:6px;margin-left:-5px;transform:rotate(45deg);background:#0c0d0d;border:1.5px solid #617c71}
.veil .gauge5 .cap{position:absolute;top:-9px;width:2px;height:20px;margin-left:-1px;background:#cfc6ae;transition:left .3s}
.veil .gauge5 .notch.on{background:#cfc6ae;border-color:#cfc6ae}
.veil .seal5{position:absolute;padding:0;display:flex;align-items:center;justify-content:center;touch-action:manipulation}
.veil .plate3.off{opacity:.45}
.veil .swap6{pointer-events:auto;background:#0c0c0d;z-index:4}
.veil .new6{display:flex;align-items:center;gap:14px;text-align:left}
.veil .new6 .slot,.veil .grid6 .slot{position:relative;flex:none;padding:0}
.veil .new6>div:last-child{min-width:0;flex:1}
.veil .new6 .brief5,.veil .new6 .brief5.row{align-items:flex-start;justify-content:flex-start;text-align:left}
.veil .ask6{margin-top:14px;text-align:center;text-wrap:balance;color:#cfc6ae}
.veil.flat .ask6{text-align:left}
.veil .grid6{display:flex;flex-wrap:wrap;justify-content:center;gap:10px}
.veil .said6{text-align:center}
.veil.flat .said6{margin-top:12px;text-align:left}
.veil.flat .said6 .brief5{align-items:flex-start;justify-content:flex-start;text-align:left}
.veil .turn6{position:absolute;width:52px;height:64px;padding:0;display:flex;align-items:center;justify-content:center;color:#d9d0b8}
.veil .turn6.off .word{opacity:.2}
.veil .dots6{position:absolute;display:flex;gap:9px;transform:translateX(-50%);pointer-events:none}
.veil .dots6 i{width:7px;height:7px;border:1px solid #8ba497;transform:rotate(45deg)}
.veil .dots6 i.on{background:#d9d0b8;border-color:#d9d0b8}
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
.veil .tome{position:absolute;inset:0;z-index:6;pointer-events:auto;touch-action:none;overflow:hidden;perspective:1900px}
.veil .tome::before{content:"";position:absolute;inset:0;background:#070909;opacity:var(--k,0)}
.veil .bound{position:absolute;transform-style:preserve-3d}
.veil .body5{position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none}
.veil .other5{filter:brightness(.8)}
.veil .bend5{position:absolute;left:0;top:0;pointer-events:none;visibility:hidden;z-index:4}
.veil .curl5{position:absolute;z-index:3;padding:0}
.veil .curl5 canvas{position:absolute;right:3px;bottom:2px;pointer-events:none;transform-origin:100% 100%;transition:transform .16s}
.veil .curl5.lit canvas{transform:scale(1.16)}
.veil .tab5{position:absolute;z-index:2;padding:0 0 0 2px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;border-radius:1px 7px 7px 1px;background:linear-gradient(90deg,#070a0a 0,#161d1c 16%,#1b2423 70%,#0e1413);box-shadow:inset 0 1px 0 #55675f88,inset -1px 0 0 #3d4d4766,inset 0 -2px 3px #000a,1px 3px 5px #000b}
.veil .tab5::before{content:"";position:absolute;inset:3px 3px 3px 5px;border:1px dashed #5d6f6655;border-left:0;border-radius:0 5px 5px 0}
.veil .tab5.on{margin-left:-11px;padding-right:8px;background:linear-gradient(90deg,#0c1110 0,#2a3734 18%,#30403c 70%,#18211f);z-index:3}
.veil .tab5.lit{filter:brightness(1.4)}
.veil .lid{position:absolute;inset:-1px;transform-origin:0 50%;backface-visibility:hidden}
.veil .leaf{position:absolute;overflow:hidden;color:#1a1d1a;font-size:18px;line-height:1.2}
.veil .leaf .word{margin:0 auto}
.veil .top5{position:absolute;left:0;right:0;top:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:0 48px;box-sizing:border-box}
.veil .top5 span:not(.word){margin-top:2px;color:#3c4039;font-size:18px;font-variant-numeric:lining-nums}
.veil .tome .icon{z-index:3}
.veil .foot5{position:absolute;left:50%;bottom:0;height:48px;line-height:48px;width:120px;margin-left:-60px;text-align:center;color:#3c4039;font-size:17px;font-variant-numeric:lining-nums;pointer-events:none}
.veil .cell5{position:absolute;padding:0;display:block;color:inherit}
.veil .cell5 .art5{position:absolute;left:0;right:0;top:0;display:flex;align-items:center;justify-content:center;background:radial-gradient(closest-side,#1c2826,#0b0e0e);box-shadow:0 0 0 1px #11140f,0 0 0 3px #a59e88,0 0 0 4px #2b2e28;overflow:hidden}
.veil .cell5.black5 .art5,.veil .cell5.wet5 .art5{overflow:visible}
.veil .cell5.black5 .art5{background:none;box-shadow:none}
.veil .cell5 .blot5{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%)}
.veil .cell5 .dim5{opacity:.5}
.veil .cell5 .name5{position:absolute;left:-7px;right:-7px;bottom:0;display:flex;justify-content:center;text-align:center;text-wrap:balance;font-size:17px;line-height:1.08}
.veil .nails5{position:absolute;left:0;right:0;bottom:45px}
.veil .cell5 .name5 canvas{margin-top:4px}
.veil .leaf6{position:absolute;opacity:0;filter:drop-shadow(0 10px 26px #000)}
.veil .hand6{position:absolute;display:flex;align-items:center;font-family:Malthaus,VeilText,serif;line-height:1.16;color:#1a1716}
.veil p .sign6,.veil .ink .sign6{display:block;margin-top:.35em;text-align:right}
.veil .hand6 .ink{margin:0;font-size:inherit;line-height:inherit;text-align:left;color:inherit}
.veil .hand5{position:absolute;display:flex;align-items:flex-start;font-family:Malthaus,VeilText,serif;line-height:1.17;color:#1a1716;text-align:left}
.veil .vows5{position:absolute;left:0;right:0;bottom:8px;display:flex;justify-content:center;gap:6px}
.veil .rows5{position:absolute;display:flex;flex-direction:column}
.veil .row5{display:flex;align-items:center;width:100%;padding:0;text-align:left;font-size:20px;font-variant-numeric:lining-nums;position:relative}
.veil .row5 i{flex:1;margin:6px 9px 0;height:2px;background:repeating-linear-gradient(90deg,#4a4d44 0 1.5px,transparent 1.5px 6px);opacity:.75}
.veil .row5 span{white-space:nowrap}
.veil .row5 b{font-weight:400;white-space:nowrap}
.veil .row5.new5::before{content:"";position:absolute;left:-13px;top:50%;margin-top:-3px;width:7px;height:7px;border-radius:50%;background:#1a1d1a}
.veil .row5.lit{opacity:.6}
.veil .deed5{display:flex;align-items:center;gap:13px;position:absolute;left:0;right:0}
.veil .deed5>div{flex:1;min-width:0}
.veil .deed5 h4{font-weight:400;font-size:20px;line-height:1.1;color:#141713}
.veil .deed5 p{font-size:16.5px;line-height:1.13;color:#33372f;margin-top:2px;text-wrap:pretty}
.veil .deed5.not5 h4{color:#363a32}
.veil .deed5 .far5{display:flex;align-items:center;gap:8px;margin-top:4px;font-size:15px;line-height:1;color:#3c4039;font-variant-numeric:lining-nums}
.veil .far5 em{flex:1;max-width:150px;height:3px;background:rgba(26,29,26,.25);position:relative}
.veil .far5 em i{position:absolute;left:0;top:0;bottom:0;background:#1a1d1a}
.veil .name6{position:absolute;left:50%;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;min-width:180px;padding:6px 14px}
.veil .name6 .avatar{margin-bottom:5px}
.veil .name6 small{white-space:nowrap}
.veil .name6.beside6{display:grid;width:max-content;grid-template-columns:auto auto;column-gap:10px;justify-items:start}
.veil .name6.beside6 .avatar{grid-row:1/3;margin:0}
.veil .name6 small{font-size:16px;color:#3c4039;margin-top:3px;border-bottom:1px solid #3c403988;line-height:1.1}
.veil .account5{position:absolute;display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:2px 14px;min-height:40px;text-align:center;font-size:16.5px;color:#33372f}
.veil .google{box-sizing:border-box;display:flex;align-items:center;justify-content:center;font:500 16.8px/1.4286 'Google Sans',Roboto,Arial,sans-serif;height:2.8572em;padding:0 .8572em;color:#1f1f1f;background:#fff;border:1px solid #747775;border-radius:.2858em;white-space:nowrap}
.veil .google img{width:1.4286em;height:1.4286em;margin-right:.7143em}
.veil .google:active{background:#f0f0f0}
.veil .screen.gate{background:#000}
.veil .gate6{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:max-content;display:flex;flex-direction:column;align-items:stretch;gap:12px}
.veil .gate6 .without{height:48px;font:500 15px/1 'Google Sans',Roboto,Arial,sans-serif;color:#b4b8b4}
.veil .gate6 .without:active{opacity:.6}
.veil .gate6 p{position:absolute;top:100%;left:50%;transform:translateX(-50%);width:min(300px,86vw);margin:10px 0 0;text-align:center;font:500 14px/1.45 'Google Sans',Roboto,Arial,sans-serif;color:#8d928d}
.veil .anew6{width:min(320px,86vw)} .veil .anew6 span{text-align:center;font:500 15px/1.5 'Google Sans',Roboto,Arial,sans-serif;color:#b4b8b4} .veil .anew6 .google span{font:inherit;color:inherit}
.veil .erase6{position:absolute;inset:0;z-index:5;background:#0c0d0d} .veil .erase6 .anew6 span{font:400 20px/1.35 VeilText,serif;color:#cfc6ae;margin-bottom:14px} .veil .erase6 button{min-height:52px;display:flex;align-items:center;justify-content:center}
.veil .lent6 input{height:46px;padding:0 6px;background:none;border:0;border-bottom:1px solid #617c71;border-radius:0;outline:none;text-align:center;font:400 21px/1.2 VeilText,serif;color:#e6dec8;user-select:text;-webkit-user-select:text} .veil .lent6 .two6{display:flex;justify-content:space-evenly;margin-top:10px} .veil .lent6 .two6 button{min-width:120px}
.veil .rules6 .head6{display:flex;justify-content:center;margin-bottom:6px} .veil .rules6 .anew6{width:min(380px,90vw)} .veil .rules6.flat6 .anew6{width:min(600px,84vw);gap:7px} .veil .rules6.flat6 .head6{margin-bottom:2px} .veil .rules6 .anew6 span{font-size:19px;margin-bottom:4px;text-wrap:balance} .veil .rules6 .two6{display:flex;justify-content:space-evenly;margin-top:8px} .veil .rules6 .two6 button{min-width:120px}
.veil .about6 .rolls6{position:absolute;overflow:hidden} .veil .about6 .link6{display:flex;align-items:center;width:100%;min-height:50px;padding:0;border-bottom:1px solid #1d2624} .veil .about6 p{margin:0 0 11px;font-size:17px;line-height:1.35;color:#8ba497;overflow-wrap:anywhere} .veil .about6 .made6{margin-top:20px;color:#e6dec8}
.veil .account5 button:not(.google){min-height:40px;padding:0 6px;font-size:18px;color:#141713;text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:4px}
.veil .account5 button:not(.google).lit{opacity:.6}
.veil .last5{position:absolute;display:flex;justify-content:center;gap:12px}
.veil .honour{position:absolute;z-index:5;left:50%;bottom:calc(6px + var(--b));transform:translateX(-50%);box-sizing:border-box;width:max-content;max-width:min(430px,calc(100% - 2*(70px + max(var(--l),var(--r)))));padding:7px 0 7px 9px;background:#0c0d0df0;border:1px solid #3d524b;box-shadow:0 0 0 3px #0c0d0dc0;display:flex;align-items:center;gap:9px;pointer-events:auto;touch-action:none;cursor:pointer;color:#d8d0ba;font-size:15.5px;line-height:1.12}
.veil .honour canvas{flex:none}
.veil .honour div{min-width:0}
.veil .honour p{margin-top:1px}
.veil .honour span{display:inline-block}
.veil .honour .shut{margin:0 9px 0 -1px}
.veil.flat:has(.honour){--say:100px}
.veil .icon.new5::after{content:"";position:absolute;right:13px;top:14px;width:8px;height:8px;border-radius:50%;background:#e2d9c0;box-shadow:0 0 5px #0b0b0c}
.veil .again{left:50%}
.veil .zone{left:0;height:26%}
.veil .way{left:0;width:100%}
.veil .two{flex-direction:column;gap:4px;bottom:calc(5% + var(--b))}
.veil.flat .two{left:66%;right:var(--r);top:0;bottom:0;gap:26px}
.veil.flat .split>.line,.veil.flat .split>.mid{left:46%;right:var(--r)}
.veil.flat .split{--foot:14%;--low:12%}
.veil.flat .epitaph{left:var(--l);right:52%;top:0;bottom:0;justify-content:center}
.veil.flat .again{left:74%}
.veil.flat .zone{left:50%;height:62%}
.veil.flat .way{left:50%;width:48%}
.veil .two5{flex-direction:row;flex-wrap:wrap;column-gap:16px}
.veil .two5 .row5{width:calc(50% - 8px)}
.veil .two5 .row5:last-child:nth-child(even){width:100%}
.veil.flat{--say:9%}
.veil .chat9{position:absolute;right:calc(6px + var(--r));bottom:calc(6px + var(--b));width:48px;height:48px;display:flex;align-items:center;justify-content:center;color:#cfc6ae;pointer-events:none}
.veil .chat9.left{right:auto;left:calc(6px + var(--l))}
.veil .chat9 svg{filter:drop-shadow(0 0 1px #0b0b0c) drop-shadow(0 0 3px #0b0b0c)}
.veil .chat9.news::after{content:"";position:absolute;right:7px;top:8px;width:8px;height:8px;border-radius:50%;background:#e2d9c0;box-shadow:0 0 5px #0b0b0c}
.veil .chat9:focus-visible{outline:1px dotted #617c71}
.veil .said9{position:absolute;left:0;top:0;width:max-content;max-width:min(230px,60vw);text-align:center;text-wrap:balance;overflow-wrap:anywhere;font-size:20px;line-height:1.15;color:#f4eedd;pointer-events:none;will-change:transform;text-shadow:0 0 2px #0b0b0c,0 0 3px #0b0b0c,0 0 4px #0b0b0c,0 0 6px #0b0b0c,0 0 8px #0b0b0c,0 1px 9px #0b0b0c,0 0 16px #0b0b0c}
.veil .feed9{position:absolute;left:calc(12px + var(--l));bottom:calc(12px + var(--b));width:max-content;max-width:min(270px,calc(100% - 84px - var(--l) - var(--r)));display:flex;flex-direction:column;align-items:flex-start;pointer-events:none}
.veil .feed9.right{left:auto;right:calc(12px + var(--r));align-items:flex-end;text-align:right}
.veil.flat .feed9{max-width:min(270px,30%)}
.veil.flat:has(.honour) .feed9{bottom:calc(84px + var(--b))}
.veil:not(.flat):has(.honour) .feed9{bottom:calc(96px + var(--b))}
.veil .feed9 p{flex:none;max-width:100%;padding:2px 0;font-size:17px;line-height:1.18;overflow-wrap:anywhere;color:#e6dec8;text-shadow:0 0 2px #0b0b0c,0 0 3px #0b0b0c,0 0 4px #0b0b0c,0 0 7px #0b0b0c,0 1px 9px #0b0b0c}
.veil .feed9 b{font-weight:400;color:#9db5aa}.veil .feed9 .own b{color:#d3c39a}
.veil .write9{position:absolute;left:0;right:0;z-index:2;height:52px;display:flex;align-items:center;padding:0 calc(6px + var(--r)) 0 calc(6px + var(--l));background:#0c0d0d;border-top:1px solid #3a4a43;pointer-events:auto}
.veil .write9 input{flex:1;min-width:0;height:40px;padding:0 4px;background:none;border:0;border-bottom:1px solid #617c71;border-radius:0;outline:none;font:400 20px/1.2 VeilText,"Iowan Old Style",Georgia,serif;color:#f4eedd;caret-color:#8ba497;-webkit-user-select:text;user-select:text;touch-action:auto}
.veil .write9 input::placeholder{color:#7d968a;opacity:1}
.veil .x9,.veil .go9{flex:none;height:52px;color:#cfc6ae}.veil .x9{width:44px;display:flex;align-items:center;justify-content:center}.veil .go9{padding:0 10px 0 14px;font-size:20px}
.veil .heard9{position:absolute;left:calc(10px + var(--l));z-index:2;width:max-content;max-width:min(290px,72vw);display:flex;flex-direction:column;align-items:flex-start;gap:6px;overflow-y:auto;overflow-anchor:none;overscroll-behavior:contain;scrollbar-width:none;pointer-events:auto;touch-action:pan-y}
.veil .heard9.more{-webkit-mask-image:linear-gradient(#000 calc(100% - 34px),transparent);mask-image:linear-gradient(#000 calc(100% - 34px),transparent)}
.veil .ways9{width:min(310px,calc(100% - 20px));max-width:none;gap:0;padding:2px 12px;border:1px solid #3a4a43;border-radius:11px;background:rgba(12,13,13,.92)}
.veil .ways9 button{flex:none;width:100%;min-height:44px;padding:0;display:flex;align-items:center;justify-content:space-between;gap:22px;font-size:19px;text-align:left;color:#e6dec8}
.veil .ways9 button+button{border-top:1px solid #1f2b29}
.veil .ways9 button b{font-size:19px;color:#d3c39a}.veil .ways9 .off,.veil .ways9 .off b{color:#7d968a}
.veil .write9 .on{color:#d3c39a}
.veil .heard9.right{left:auto;right:calc(10px + var(--r));align-items:flex-end}
.veil .heard9 div{flex:none;max-width:100%;padding:5px 11px 7px;border:1px solid #3a4a43;border-radius:11px;background:rgba(12,13,13,.84)}
.veil .heard9 b{display:block;font-weight:400;font-size:15px;line-height:1.2;color:#8ba497}.veil .heard9 .own b{color:#c9b98a}
.veil .heard9 p{font-size:18.5px;line-height:1.18;overflow-wrap:anywhere;color:#e6dec8}
.veil .heard9 .hid{opacity:.6}.veil .heard9 em{display:block;font-size:15px;color:#8ba497}
.veil .heard9 nav{display:flex;gap:8px;margin:7px 0 3px}.veil .heard9 nav button{min-height:38px;padding:0 13px;border:1px solid #3e544d;border-radius:8px;font-size:16.5px;color:#e6dec8}
.veil.flat .tabs{flex-direction:column;padding:0;gap:7px}
.veil.flat .tab3{max-width:none;max-height:72px;width:100%}
.veil .row4{position:absolute;left:0;top:0;bottom:0;overflow:hidden}
.veil .flat3::before{background:radial-gradient(60% 90% at 50% 50%,rgba(26,38,35,.98),rgba(10,12,12,.98))}
.veil.flat .meet .foot3{top:0;bottom:0;right:var(--r);justify-content:center}
.veil.flat .trade .bar,.veil.flat .trade>.his{left:46%;right:calc(14px + var(--r))}
.veil.flat .trade>.his{padding:0 60px 0 8px}
`;
export function injectStyle() {
  if (typeof document === 'undefined' || document.getElementById('veil-ui')) return;
  const s = document.createElement('style'); s.id = 'veil-ui'; s.textContent = CSS; document.head.append(s);
}
