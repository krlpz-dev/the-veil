import '../tongue.js';
import { CLOUD } from '../../src/data/cloud.js';
import { google } from '../../src/game/cloud.js';
import G from '../../public/assets/ui/google.svg?url';

// He shows who he is, then he says it once more, and everything goes (src/game/cloud.js, erases). Google only erases for whoever has just come in: if he has waited too long, its window opens again.
const W = {
  enter: ['Se connecter avec Google', 'Sign in with Google', 'Mit Google anmelden', 'Googleでログイン', 'Google 계정으로 로그인', '使用 Google 帳戶登入'], erase: ['Supprimer mon compte pour toujours', 'Delete my account forever', 'Mein Konto endgültig löschen', 'アカウントを完全に削除する', '내 계정을 영구히 삭제', '永久刪除我的帳號'], leave: ['Annuler', 'Cancel', 'Abbrechen', 'キャンセル', '취소', '取消'], in: ['Vous êtes connecté.', 'You are signed in.', 'Du bist angemeldet.', 'ログインしています。', '로그인되었습니다.', '你已登入。'], busy: ['Suppression…', 'Deleting…', 'Wird gelöscht …', '削除中…', '삭제하는 중…', '刪除中…'], done: ['Votre compte est supprimé.', 'Your account is deleted.', 'Dein Konto ist gelöscht.', 'アカウントを削除しました。', '계정이 삭제되었습니다.', '你的帳號已刪除。'],
  none: ['La connexion a échoué. Réessayez.', 'Sign-in failed. Try again.', 'Die Anmeldung ist fehlgeschlagen. Versuch es noch einmal.', 'ログインできませんでした。もう一度お試しください。', '로그인하지 못했습니다. 다시 시도해 주세요.', '登入失敗，請再試一次。'], failed: ['La suppression n’a pas abouti. Réessayez.', 'Your account could not be deleted. Try again.', 'Das Konto konnte nicht gelöscht werden. Versuch es noch einmal.', '削除できませんでした。もう一度お試しください。', '계정을 삭제하지 못했습니다. 다시 시도해 주세요.', '刪除失敗，請再試一次。'],
};
const act = document.getElementById('act'), said = document.getElementById('said'), write = (el, k) => el.replaceChildren(...(k ? ['fr', 'en', 'de', 'ja', 'ko', 'zh-Hant'].map((l, i) => { const s = document.createElement('span'); s.lang = l; s.textContent = W[k][i]; return s; }) : [])), key = (k, cls, fn) => { const b = document.createElement('button'); b.className = cls; write(b, k); b.addEventListener('click', fn); return b; };
const ready = google(CLOUD); ready.catch(() => write(said, 'none')); let kit = null; const off = (on) => { for (const b of act.children) b.disabled = on; };
function out() { const b = key('enter', 'google', enters), i = document.createElement('img'); i.src = G; i.alt = ''; b.prepend(i); b.disabled = !kit; act.replaceChildren(b); }
function inside() { act.replaceChildren(key('erase', 'does', erases), key('leave', '', async () => { await kit.leave().catch(() => {}); write(said); out(); })); }
async function enters() { write(said); off(true); try { await kit.enter(); write(said, 'in'); inside(); } catch (e) { off(false); if (!/closed|cancelled/.test(e?.code || '')) write(said, 'none'); } }
async function erases() {
  off(true); write(said, 'busy'); try { if (!fresh()) await kit.again(); await kit.erases(); act.replaceChildren(); write(said, 'done'); } catch (e) { console.warn(e?.code || e); off(false); write(said, /closed|cancelled/.test(e?.code || '') ? 'in' : 'failed'); }
}
const fresh = () => Date.now() - kit.since < 4 * 60000;
out(); ready.then((k) => { kit = k; if (k.uid) { write(said, 'in'); inside(); } else out(); }, () => {});
