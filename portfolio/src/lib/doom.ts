// DOOM runs in a full-screen overlay (see DoomView); the menu opens it
// through a window event, the same way it opens the resume view.

export const DOOM_EVENT = "doom:open";

let playing = false;

/** Open the full-screen DOOM player. */
export function openDoom() {
  window.dispatchEvent(new Event(DOOM_EVENT));
}

/**
 * Whether the DOOM overlay is open. The game shares the page's main thread
 * (same-origin iframe), so animations hidden behind it check this and pause.
 */
export function isDoomPlaying() {
  return playing;
}

export function setDoomPlaying(value: boolean) {
  playing = value;
}
