const ApiError = require('./apiError');

// Single source of truth for the asset lifecycle.
// Every status change in the app must go through assertTransition.
const TRANSITIONS = {
  AVAILABLE: ['ALLOCATED', 'RESERVED', 'UNDER_MAINTENANCE', 'LOST', 'RETIRED', 'DISPOSED'],
  ALLOCATED: ['AVAILABLE', 'UNDER_MAINTENANCE', 'LOST', 'RETIRED', 'DISPOSED'],
  RESERVED: ['AVAILABLE', 'ALLOCATED', 'LOST', 'RETIRED', 'DISPOSED'],
  UNDER_MAINTENANCE: ['AVAILABLE', 'ALLOCATED', 'LOST', 'RETIRED', 'DISPOSED'],
  LOST: ['AVAILABLE', 'RETIRED', 'DISPOSED'], // found again, or written off
  RETIRED: ['DISPOSED'],
  DISPOSED: [],
};

function canTransition(from, to) {
  return (TRANSITIONS[from] || []).includes(to);
}

function assertTransition(from, to) {
  if (from === to) return;
  if (!canTransition(from, to)) {
    throw ApiError.unprocessable(`Invalid asset status transition: ${from} → ${to}`, {
      from,
      to,
      allowed: TRANSITIONS[from] || [],
    });
  }
}

module.exports = { TRANSITIONS, canTransition, assertTransition };
