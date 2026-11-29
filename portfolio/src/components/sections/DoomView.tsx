"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useLocale } from "@/lib/locale";
import { strings } from "@/lib/strings";
import { DOOM_EVENT, setDoomPlaying } from "@/lib/doom";
import { setScrollLocked } from "@/components/SmoothScroll";

const DOOM_DIR = "/doom/";
const DOOM_FILES = { wasm: "websockets-doom.wasm", wad: "doom1.wad", cfg: "default.cfg" } as const;

/** Download the game's files; they go to the sandboxed frame as ArrayBuffers. */
async function loadDoomFiles() {
  const entries = await Promise.all(
    Object.entries(DOOM_FILES).map(async ([key, file]) => {
      const res = await fetch(DOOM_DIR + file);
      if (!res.ok) throw new Error(`${file}: HTTP ${res.status}`);
      return [key, await res.arrayBuffer()] as const;
    }),
  );
  return Object.fromEntries(entries) as Record<keyof typeof DOOM_FILES, ArrayBuffer>;
}

/**
 * Full-screen DOOM player. The game itself is the static page in
 * public/doom/ (WebAssembly engine + shareware WAD), shown in an iframe so it
 * keeps its own window for SDL's keyboard and mouse handling. The iframe only
 * exists while the overlay is open, so closing it stops the game and its sound.
 *
 * The iframe is sandboxed without allow-same-origin: the game code (a
 * third-party build) gets an opaque origin and cannot touch this page, its
 * storage or its cookies, and its own CSP blocks all network access. This page
 * fetches the game's files and posts them in when the frame says it is ready.
 */
export function DoomView() {
  const { t } = useLocale();
  const [open, setOpen] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener(DOOM_EVENT, show);
    return () => window.removeEventListener(DOOM_EVENT, show);
  }, []);

  // Escape belongs to the game (its own menu), so only the button closes this.
  useEffect(() => {
    setScrollLocked(open);
    setDoomPlaying(open);
    if (!open) return;

    const files = loadDoomFiles();
    files.catch(() => {}); // reported to the frame below
    async function onMessage(e: MessageEvent) {
      const game = frame.current?.contentWindow;
      if (!game || e.source !== game || e.data?.type !== "doom:ready") return;
      try {
        const f = await files;
        // copies, so a reload of the frame can be served again from `files`
        const copy = { wasm: f.wasm.slice(0), wad: f.wad.slice(0), cfg: f.cfg.slice(0) };
        // the frame's origin is opaque ("null"), so it can only be addressed as "*"
        game.postMessage({ type: "doom:files", ...copy }, "*", [copy.wasm, copy.wad, copy.cfg]);
      } catch {
        game.postMessage({ type: "doom:error" }, "*");
      }
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          data-lenis-prevent
          role="dialog"
          aria-modal
          aria-label="DOOM"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          className="fixed inset-0 z-[60] flex flex-col bg-black text-white"
        >
          <div className="flex items-center justify-between gap-3 border-b border-white/20 px-4 py-2 font-mono text-[11px] uppercase">
            <span className="font-bold tracking-widest">DOOM</span>
            {/* by input type, not width: a phone in landscape still has no keyboard */}
            <span className="truncate text-white/60 normal-case pointer-coarse:hidden">{t(strings.doomControls)}</span>
            <span className="hidden truncate text-white/60 normal-case pointer-coarse:block">{t(strings.doomTouch)}</span>
            <button
              onClick={() => setOpen(false)}
              className="shrink-0 border border-white/40 px-3 py-1 transition-colors hover:bg-white hover:text-black"
            >
              ✕ {t(strings.closeDoom)}
            </button>
          </div>
          <iframe
            ref={frame}
            src={`${DOOM_DIR}index.html`}
            title="DOOM"
            sandbox="allow-scripts allow-pointer-lock"
            allow="autoplay; fullscreen"
            onLoad={() => frame.current?.focus()}
            className="min-h-0 w-full flex-1 border-0"
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
