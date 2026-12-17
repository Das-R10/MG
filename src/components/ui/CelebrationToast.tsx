"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Sparkles } from "lucide-react";

export function CelebrationToast({ message }: { message: string | null }) {
  return (
    <AnimatePresence>
      {message && (
        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.96 }}
          transition={{ duration: 0.25 }}
          className="fixed bottom-24 right-4 z-50 flex items-center gap-2.5 rounded-2xl border border-sage/60 bg-forest px-4 py-3 text-sm font-medium text-cream shadow-xl sm:bottom-6 sm:right-6"
        >
          <motion.span
            initial={{ rotate: -20, scale: 0.8 }}
            animate={{ rotate: [0, 12, -8, 0], scale: 1 }}
            transition={{ duration: 0.5 }}
            className="flex h-7 w-7 items-center justify-center rounded-full bg-sage/25 text-ivory"
          >
            <Sparkles className="h-4 w-4" />
          </motion.span>
          <span>{message}</span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
