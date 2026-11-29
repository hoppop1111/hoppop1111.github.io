"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useLocale } from "@/lib/locale";
import { strings } from "@/lib/strings";
import { DOOM_EVENT, setDoomPlaying } from "@/lib/doom";
import { setScrollLocked } from "@/components/SmoothScroll";

/**
 * Full-screen DOOM player. The game itself is the static page in
 * public/doom/ (WebAssembly engine + shareware WAD), shown in an iframe so it
 * keeps its own window for SDL's keyboard and mouse handling. The iframe only
 * exists while the overlay is open, so closing it stops the game and its sound.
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
            <span className="hidden truncate text-white/60 normal-case md:block">{t(strings.doomControls)}</span>
            <span className="truncate text-white/60 normal-case md:hidden">{t(strings.doomKeyboard)}</span>
            <button
              onClick={() => setOpen(false)}
              className="shrink-0 border border-white/40 px-3 py-1 transition-colors hover:bg-white hover:text-black"
            >
              ✕ {t(strings.closeDoom)}
            </button>
          </div>
          <iframe
            ref={frame}
            src="/doom/index.html"
            title="DOOM"
            allow="autoplay; fullscreen"
            onLoad={() => frame.current?.focus()}
            className="min-h-0 w-full flex-1 border-0"
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
