// The graphic trial of this branch: true everywhere, unless the address says ?avant or #avant-0..2, which shows the picture as it was before.
export const FINE = !(typeof location !== 'undefined' && (/[?&]avant\b/.test(location.search) || /^#avant\b/.test(location.hash)));
