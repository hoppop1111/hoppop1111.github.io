// DOOM runs in a full-screen overlay (see DoomView); the menu opens it
// through a window event, the same way it opens the resume view.

export const DOOM_EVENT = "doom:open";

/** Open the full-screen DOOM player. */
export function openDoom() {
  window.dispatchEvent(new Event(DOOM_EVENT));
}
