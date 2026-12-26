// Two phones on the same wifi, or behind a wall that lets nobody in, may find no way to each other, and there may be no third one to carry their words (src/net/mesh.js). Then a server in between does it, and reads nothing: everything stays sealed.
// Where to ask for one: an address that answers with a list of ice servers, the key in it is made to be public. null: there is none, and those two are told that they cannot reach each other.
export const TURN = null;
