// Some applications show a link inside themselves, and Android is not asked who it belongs to: from here he can still go to the game he has. The code of the door is after the #, so the server never sees it.
const code = /[#&?]j=([a-z0-9]{6,20})\b/.exec(location.hash || location.search)?.[1];
if (code && /Android/i.test(navigator.userAgent)) for (const a of document.querySelectorAll('[data-open]')) { a.hidden = false; a.href = `intent://theveilrpg.com/join/?j=${code}#Intent;scheme=https;package=com.prismatic.theveil;end`; }
