"use client";

import { motion } from "framer-motion";

export function BotanicalSprig({
  className = "",
  variant = "olive",
}: {
  className?: string;
  variant?: "olive" | "sage" | "wreath";
}) {
  if (variant === "wreath") {
    return (
      <svg
        viewBox="0 0 120 40"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        <path
          d="M12 24C28 24 44 18 60 12C76 18 92 24 108 24"
          stroke="#858B68"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        <path
          d="M30 21C25 14 29 8 36 12C38 15 36 20 30 21Z"
          fill="#9BAF96"
          fillOpacity="0.4"
          stroke="#405747"
          strokeWidth="1"
        />
        <path
          d="M46 16C44 9 50 5 55 10C55 14 51 17 46 16Z"
          fill="#858B68"
          fillOpacity="0.35"
          stroke="#405747"
          strokeWidth="1"
        />
        <path
          d="M90 21C95 14 91 8 84 12C82 15 84 20 90 21Z"
          fill="#9BAF96"
          fillOpacity="0.4"
          stroke="#405747"
          strokeWidth="1"
        />
        <path
          d="M74 16C76 9 70 5 65 10C65 14 69 17 74 16Z"
          fill="#858B68"
          fillOpacity="0.35"
          stroke="#405747"
          strokeWidth="1"
        />
        <circle cx="60" cy="11" r="2.2" fill="#405747" fillOpacity="0.65" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 80 120"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M40 112C39 84 41 52 46 16"
        stroke={variant === "sage" ? "#9BAF96" : "#858B68"}
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path
        d="M41 88C25 84 16 74 20 62C30 62 39 72 41 88Z"
        fill="#9BAF96"
        fillOpacity="0.28"
        stroke="#405747"
        strokeWidth="1.1"
      />
      <path
        d="M41 72C57 68 66 57 61 46C51 47 43 57 41 72Z"
        fill="#858B68"
        fillOpacity="0.25"
        stroke="#405747"
        strokeWidth="1.1"
      />
      <path
        d="M43 54C28 48 22 36 28 26C37 29 42 40 43 54Z"
        fill="#9BAF96"
        fillOpacity="0.3"
        stroke="#405747"
        strokeWidth="1.1"
      />
      <path
        d="M45 36C56 31 61 20 55 12C47 16 44 26 45 36Z"
        fill="#858B68"
        fillOpacity="0.25"
        stroke="#405747"
        strokeWidth="1.1"
      />
    </svg>
  );
}

export function FloatingBotanicalField() {
  const specks = [
    { top: "14%", left: "8%", size: 8, delay: 0 },
    { top: "28%", right: "10%", size: 10, delay: 1.2 },
    { top: "62%", left: "6%", size: 7, delay: 2.1 },
    { top: "75%", right: "12%", size: 9, delay: 0.7 },
  ];

  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden"
      aria-hidden="true"
    >
      <motion.div
        animate={{ y: [0, -8, 0], rotate: [-2, 1, -2] }}
        transition={{ duration: 9, repeat: Infinity, ease: "easeInOut" }}
        className="absolute -left-4 top-10 w-24 opacity-45 sm:left-4 sm:w-28"
      >
        <BotanicalSprig variant="sage" />
      </motion.div>

      <motion.div
        animate={{ y: [0, 8, 0], rotate: [2, -1, 2] }}
        transition={{ duration: 10, repeat: Infinity, ease: "easeInOut" }}
        className="absolute -right-4 bottom-8 w-24 rotate-180 opacity-40 sm:right-6 sm:w-28"
      >
        <BotanicalSprig variant="olive" />
      </motion.div>

      {specks.map((s, idx) => (
        <motion.span
          key={idx}
          animate={{ y: [0, -10, 0], opacity: [0.25, 0.55, 0.25] }}
          transition={{
            duration: 6 + idx,
            repeat: Infinity,
            delay: s.delay,
            ease: "easeInOut",
          }}
          style={{
            top: s.top,
            left: s.left,
            right: s.right,
            width: s.size,
            height: s.size,
          }}
          className="absolute rounded-full bg-sage/50"
        />
      ))}
    </div>
  );
}
