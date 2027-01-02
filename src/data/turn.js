// Two phones on the same wifi, or behind a wall that lets nobody in, may find no way to each other, and there may be no third one to carry their words (src/net/mesh.js). Then a server in between does it, and reads nothing: everything stays sealed.
// Either the list itself, [{ urls, username, credential }], or an address that answers with it. Whoever plays can read what is written here: only what is made to be public, never a secret key. null: there is none, and those two are told that they cannot reach each other.
// This one is Metered's, 20 GB a month for everybody; a phone takes it only when it finds no way of its own.
const AT = 'standard.relay.metered.ca', PASS = { username: '0341ac5b16bf49afb2d512d1', credential: 'N1RnWJ+6/Io3vBbv' };
export const TURN = [`turn:${AT}:80`, `turn:${AT}:80?transport=tcp`, `turn:${AT}:443`, `turns:${AT}:443?transport=tcp`].map((urls) => ({ urls, ...PASS }));
// Our own service (server/): where the phones find each other, and where they are given servers in between that are good for half a day. null: the public relays and the list above, as before.
// With it, both of them stay as a spare: a phone that cannot reach ours still finds the others.
export const SERVICE = 'https://the-veil.theveilrpg.workers.dev';
export const PUBLIC = ['wss://relay.nostr.com', 'wss://nostr.overmind.lol', 'wss://relay.notoshi.win'];
