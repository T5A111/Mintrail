import {
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from 'react';
import {
  animate,
  motion,
  useInView,
  useMotionTemplate,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from 'framer-motion';

/** Smooth spring curve inspired by Family.co tactile motion */
export const FAMILY_SPRING = {
  type: 'spring' as const,
  stiffness: 380,
  damping: 32,
  mass: 0.85,
};

export const SOFT_SPRING = {
  type: 'spring' as const,
  stiffness: 240,
  damping: 28,
  mass: 1,
};

/** 1. Top Hairline Scroll Progress Filament */
export function ScrollProgressBar() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 280,
    damping: 34,
    restDelta: 0.001,
  });

  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX }}
      className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[2px] origin-left bg-gradient-to-r from-zinc-900 via-emerald-500 to-zinc-900 dark:from-zinc-100 dark:via-emerald-400 dark:to-zinc-100"
    />
  );
}

/** 2. Kinetic Masked Headline Line (Chronicle-style clean reveal) */
export function MaskedLine({
  children,
  delay = 0,
  className = '',
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <span className="block overflow-hidden pb-[0.06em]">
      <motion.span
        initial={{ y: '108%', opacity: 0 }}
        animate={{ y: '0%', opacity: 1 }}
        transition={{
          duration: 0.82,
          delay,
          ease: [0.16, 1, 0.3, 1],
        }}
        className={`block ${className}`}
      >
        {children}
      </motion.span>
    </span>
  );
}

/** 3. Family.co-Style Magnetic Tactile Wrapper for Primary Actions */
export function MagneticButton({
  children,
  className = '',
  strength = 0.22,
}: {
  children: ReactNode;
  className?: string;
  strength?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const x = useSpring(rawX, { stiffness: 320, damping: 22, mass: 0.4 });
  const y = useSpring(rawY, { stiffness: 320, damping: 22, mass: 0.4 });

  const handleMove = (e: MouseEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    rawX.set(dx * strength);
    rawY.set(dy * strength);
  };

  const handleLeave = () => {
    rawX.set(0);
    rawY.set(0);
  };

  return (
    <motion.div
      ref={ref}
      style={{ x, y }}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      whileTap={{ scale: 0.96 }}
      transition={FAMILY_SPRING}
      className={`inline-block ${className}`}
    >
      {children}
    </motion.div>
  );
}

/** 4. Subtle Ambient Drifting Light Halos (Hero Background Depth) */
export function AmbientOrbs() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <motion.div
        animate={{
          x: [0, 42, -24, 0],
          y: [0, -28, 18, 0],
          scale: [1, 1.08, 0.96, 1],
        }}
        transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -right-24 -top-24 h-[420px] w-[420px] rounded-full bg-emerald-400/[0.06] blur-3xl dark:bg-emerald-400/[0.08]"
      />
      <motion.div
        animate={{
          x: [0, -36, 28, 0],
          y: [0, 32, -20, 0],
          scale: [1, 0.94, 1.06, 1],
        }}
        transition={{ duration: 20, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -left-24 top-36 h-[360px] w-[360px] rounded-full bg-zinc-400/[0.06] blur-3xl dark:bg-zinc-500/[0.07]"
      />
    </div>
  );
}

/** 5. Chronicle-Style Scroll-Scrubbed Illuminated Manifesto */
function ScrubWord({
  word,
  progress,
  range,
  highlight,
}: {
  word: string;
  progress: MotionValue<number>;
  range: [number, number];
  highlight?: boolean;
}) {
  const opacity = useTransform(progress, range, [0.16, 1]);
  const y = useTransform(progress, range, [7, 0]);

  return (
    <motion.span
      style={{ opacity, y }}
      className={`inline-block will-change-transform ${
        highlight
          ? 'text-emerald-600 dark:text-emerald-400'
          : 'text-zinc-950 dark:text-white'
      }`}
    >
      {word}
    </motion.span>
  );
}

export function ScrollManifesto({
  segments,
  isCJK,
}: {
  segments: { text: string; highlight?: boolean }[];
  isCJK: boolean;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start 0.85', 'end 0.45'],
  });

  const tokens: { text: string; highlight?: boolean }[] = [];
  for (const seg of segments) {
    if (isCJK) {
      const chars = Array.from(seg.text);
      for (let i = 0; i < chars.length; i += 2) {
        tokens.push({
          text: chars.slice(i, i + 2).join(''),
          highlight: seg.highlight,
        });
      }
    } else {
      const words = seg.text.split(' ');
      for (const w of words) {
        if (!w) continue;
        tokens.push({ text: w, highlight: seg.highlight });
      }
    }
  }

  const total = Math.max(tokens.length, 1);

  return (
    <div ref={containerRef} className="py-24 sm:py-36">
      <p className="mx-auto max-w-4xl text-[26px] font-medium leading-[1.35] tracking-[-0.03em] sm:text-[40px] lg:text-[46px]">
        {tokens.map((tok, i) => {
          const start = i / total;
          const end = Math.min(1, start + 1.6 / total);
          return (
            <span key={`${tok.text}-${i}`}>
              <ScrubWord
                word={tok.text}
                progress={scrollYProgress}
                range={[start, end]}
                highlight={tok.highlight}
              />
              {!isCJK && ' '}
            </span>
          );
        })}
      </p>
    </div>
  );
}

/** 6. Smooth Rolling Counter (Chronicle / Family Numeric Motion) */
export function RollingCounter({
  value,
  prefix = '',
  suffix = '',
  duration = 1.1,
}: {
  value: number;
  prefix?: string;
  suffix?: string;
  duration?: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: '-40px' });
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (!inView) return;
    const controls = animate(0, value, {
      duration,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (latest) => setDisplay(Math.round(latest)),
    });
    return () => controls.stop();
  }, [inView, value, duration]);

  return (
    <span ref={ref} className="tabular-nums">
      {prefix}
      {display}
      {suffix}
    </span>
  );
}

/**
 * 7. Hero Kinetic Direct-Settlement Rail Artwork
 * Enhanced with Family-style 3D spring tilt, pointer sheen, interactive hover rails, and scroll parallax.
 */
export function KineticRailVisual({
  labels,
}: {
  labels: {
    leftTop: string;
    leftMid: string;
    leftBot: string;
    center: string;
    right: string;
  };
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [hoveredRail, setHoveredRail] = useState<number | null>(null);

  // Subtle 3D tilt on pointer move
  const rotXRaw = useMotionValue(0);
  const rotYRaw = useMotionValue(0);
  const rotateX = useSpring(rotXRaw, { stiffness: 220, damping: 24 });
  const rotateY = useSpring(rotYRaw, { stiffness: 220, damping: 24 });

  // Pointer radial sheen
  const sheenX = useMotionValue(460);
  const sheenY = useMotionValue(110);
  const sheenBg = useMotionTemplate`radial-gradient(380px circle at ${sheenX}px ${sheenY}px, rgba(16, 185, 129, 0.11), transparent 70%)`;

  // Scroll-driven gentle parallax lift
  const { scrollYProgress } = useScroll({
    target: cardRef,
    offset: ['start end', 'end start'],
  });
  const parallaxY = useTransform(scrollYProgress, [0, 1], [14, -18]);

  const handleMove = (e: MouseEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    rotYRaw.set(px * 5);
    rotXRaw.set(-py * 5);
    sheenX.set(e.clientX - rect.left);
    sheenY.set(e.clientY - rect.top);
  };

  const handleLeave = () => {
    rotXRaw.set(0);
    rotYRaw.set(0);
    setHoveredRail(null);
  };

  return (
    <motion.div
      ref={cardRef}
      initial={{ opacity: 0, y: 26, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.95, delay: 0.28, ease: [0.16, 1, 0.3, 1] }}
      style={{ y: parallaxY, perspective: 1000 }}
      className="relative mt-16 w-full select-none sm:mt-20"
    >
      <motion.div
        onMouseMove={handleMove}
        onMouseLeave={handleLeave}
        style={{ rotateX, rotateY, transformStyle: 'preserve-3d' }}
        className="relative mx-auto w-full overflow-hidden rounded-2xl border border-zinc-200/80 bg-zinc-50/75 px-4 py-8 transition-colors hover:border-zinc-300/90 sm:px-8 sm:py-10 dark:border-zinc-800/80 dark:bg-zinc-900/40 dark:hover:border-zinc-700/80"
      >
        {/* Interactive Pointer Sheen */}
        <motion.div
          aria-hidden="true"
          style={{ background: sheenBg }}
          className="pointer-events-none absolute inset-0"
        />

        <svg
          viewBox="0 0 920 220"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="relative h-auto w-full"
          role="img"
          aria-label="Direct payment settlement flow"
        >
          <defs>
            <linearGradient id="beamEmerald" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#10B981" stopOpacity="0" />
              <stop offset="50%" stopColor="#10B981" stopOpacity="1" />
              <stop offset="100%" stopColor="#34D399" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="beamNeutral" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#71717A" stopOpacity="0" />
              <stop offset="50%" stopColor="#A1A1AA" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#71717A" stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* Base structural hairlines */}
          <path
            d="M 176 44 C 290 44, 310 110, 420 110"
            className={`transition-colors duration-300 ${
              hoveredRail === 0
                ? 'stroke-emerald-400/70'
                : 'stroke-zinc-200 dark:stroke-zinc-800'
            }`}
            strokeWidth={hoveredRail === 0 ? 2 : 1.5}
          />
          <path
            d="M 176 110 L 420 110"
            className={`transition-colors duration-300 ${
              hoveredRail === 1
                ? 'stroke-emerald-400/80'
                : 'stroke-zinc-200 dark:stroke-zinc-800'
            }`}
            strokeWidth={hoveredRail === 1 ? 2 : 1.5}
          />
          <path
            d="M 176 176 C 290 176, 310 110, 420 110"
            className={`transition-colors duration-300 ${
              hoveredRail === 2
                ? 'stroke-emerald-400/70'
                : 'stroke-zinc-200 dark:stroke-zinc-800'
            }`}
            strokeWidth={hoveredRail === 2 ? 2 : 1.5}
          />
          <path
            d="M 500 110 L 734 110"
            className="stroke-zinc-200 dark:stroke-zinc-800"
            strokeWidth="1.5"
          />

          {/* Animated flowing light pulses along each rail */}
          <motion.path
            d="M 176 44 C 290 44, 310 110, 420 110"
            stroke={hoveredRail === 0 ? 'url(#beamEmerald)' : 'url(#beamNeutral)'}
            strokeWidth={hoveredRail === 0 ? 2.6 : 2}
            strokeLinecap="round"
            strokeDasharray="64 280"
            initial={{ strokeDashoffset: 344 }}
            animate={{ strokeDashoffset: 0 }}
            transition={{ duration: 2.5, repeat: Infinity, ease: 'linear', repeatDelay: 0.3 }}
          />
          <motion.path
            d="M 176 110 L 420 110"
            stroke="url(#beamEmerald)"
            strokeWidth={hoveredRail === 1 ? 3 : 2.3}
            strokeLinecap="round"
            strokeDasharray="72 260"
            initial={{ strokeDashoffset: 332 }}
            animate={{ strokeDashoffset: 0 }}
            transition={{ duration: 1.9, repeat: Infinity, ease: 'linear', delay: 0.25 }}
          />
          <motion.path
            d="M 176 176 C 290 176, 310 110, 420 110"
            stroke={hoveredRail === 2 ? 'url(#beamEmerald)' : 'url(#beamNeutral)'}
            strokeWidth={hoveredRail === 2 ? 2.6 : 2}
            strokeLinecap="round"
            strokeDasharray="64 280"
            initial={{ strokeDashoffset: 344 }}
            animate={{ strokeDashoffset: 0 }}
            transition={{ duration: 2.7, repeat: Infinity, ease: 'linear', delay: 0.8, repeatDelay: 0.2 }}
          />
          <motion.path
            d="M 500 110 L 734 110"
            stroke="url(#beamEmerald)"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeDasharray="84 236"
            initial={{ strokeDashoffset: 320 }}
            animate={{ strokeDashoffset: 0 }}
            transition={{ duration: 1.75, repeat: Infinity, ease: 'linear', delay: 0.12 }}
          />

          {/* Left interactive source nodes */}
          {[
            { y: 44, text: labels.leftTop, active: false },
            { y: 110, text: labels.leftMid, active: true },
            { y: 176, text: labels.leftBot, active: false },
          ].map((node, idx) => {
            const isHot = hoveredRail === idx || node.active;
            return (
              <g
                key={node.text}
                onMouseEnter={() => setHoveredRail(idx)}
                onMouseLeave={() => setHoveredRail(null)}
                className="cursor-pointer"
              >
                <rect x="8" y={node.y - 16} width="180" height="32" fill="transparent" />
                <motion.circle
                  cx="176"
                  cy={node.y}
                  r={hoveredRail === idx ? 5.5 : 4}
                  className={
                    isHot
                      ? 'fill-emerald-500'
                      : 'fill-zinc-400 dark:fill-zinc-500'
                  }
                  animate={{ scale: [1, 1.35, 1] }}
                  transition={{
                    duration: 2.4,
                    repeat: Infinity,
                    delay: idx * 0.45,
                    ease: 'easeInOut',
                  }}
                />
                <text
                  x="160"
                  y={node.y + 4}
                  textAnchor="end"
                  className={`font-mono text-[12px] font-medium transition-colors duration-200 ${
                    hoveredRail === idx
                      ? 'fill-zinc-950 dark:fill-white'
                      : 'fill-zinc-600 dark:fill-zinc-400'
                  }`}
                >
                  {node.text}
                </text>
              </g>
            );
          })}

          {/* Center hub: Mintrail on your server */}
          <g>
            <motion.circle
              cx="460"
              cy="110"
              r="52"
              className="stroke-emerald-500/15"
              strokeWidth="1"
              strokeDasharray="3 5"
              animate={{ rotate: 360 }}
              transition={{ duration: 28, repeat: Infinity, ease: 'linear' }}
              style={{ transformOrigin: '460px 110px' }}
            />
            <motion.circle
              cx="460"
              cy="110"
              r="38"
              className="fill-white stroke-zinc-200 dark:fill-zinc-950 dark:stroke-zinc-700"
              strokeWidth="1.5"
              animate={{ scale: [1, 1.035, 1] }}
              transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
            />
            <motion.circle
              cx="460"
              cy="110"
              r="45"
              className="stroke-emerald-500/25"
              strokeWidth="1"
              animate={{ scale: [0.96, 1.1, 0.96], opacity: [0.55, 0.08, 0.55] }}
              transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
            />
            <text
              x="460"
              y="108"
              textAnchor="middle"
              className="fill-zinc-950 text-[12.5px] font-semibold tracking-tight dark:fill-white"
            >
              Mintrail
            </text>
            <text
              x="460"
              y="123"
              textAnchor="middle"
              className="fill-zinc-400 font-mono text-[10px] dark:fill-zinc-500"
            >
              {labels.center}
            </text>
          </g>

          {/* Right destination: Direct to Your Wallet / Account */}
          <g>
            <motion.circle
              cx="738"
              cy="110"
              r="22"
              className="fill-emerald-500/12"
              animate={{ scale: [0.85, 1.55, 0.85], opacity: [0.75, 0, 0.75] }}
              transition={{ duration: 2.0, repeat: Infinity, ease: 'easeOut' }}
            />
            <motion.circle
              cx="738"
              cy="110"
              r="12"
              className="stroke-emerald-500/35"
              strokeWidth="1"
              animate={{ scale: [0.95, 1.2, 0.95] }}
              transition={{ duration: 2.0, repeat: Infinity, ease: 'easeInOut' }}
            />
            <circle cx="738" cy="110" r="6" className="fill-emerald-500" />
            <text
              x="760"
              y="114"
              textAnchor="start"
              className="fill-zinc-950 text-[13px] font-semibold tracking-tight dark:fill-white"
            >
              {labels.right}
            </text>
          </g>
        </svg>
      </motion.div>
    </motion.div>
  );
}

/** 8. Minimalist Animated Geometric Glyphs for Pillar Rows (Family-style tactile craft) */
export function PillarGlyph({ variant }: { variant: 0 | 1 | 2 }) {
  if (variant === 0) {
    // Direct ownership: concentric pulse ring + locked core
    return (
      <svg viewBox="0 0 28 28" fill="none" className="h-6 w-6 shrink-0" aria-hidden="true">
        <motion.circle
          cx="14"
          cy="14"
          r="10"
          className="stroke-zinc-300 transition-colors group-hover:stroke-emerald-500/70 dark:stroke-zinc-700"
          strokeWidth="1.25"
          animate={{ scale: [1, 1.08, 1] }}
          transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.circle
          cx="14"
          cy="14"
          r="4"
          className="fill-zinc-900 transition-colors group-hover:fill-emerald-500 dark:fill-zinc-100"
          animate={{ scale: [1, 0.85, 1] }}
          transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
        />
      </svg>
    );
  }
  if (variant === 1) {
    // Local + global: orbiting rail dots
    return (
      <svg viewBox="0 0 28 28" fill="none" className="h-6 w-6 shrink-0" aria-hidden="true">
        <circle
          cx="14"
          cy="14"
          r="9"
          className="stroke-zinc-300 dark:stroke-zinc-700"
          strokeWidth="1.25"
          strokeDasharray="2.5 3.5"
        />
        <motion.g
          animate={{ rotate: 360 }}
          transition={{ duration: 10, repeat: Infinity, ease: 'linear' }}
          style={{ transformOrigin: '14px 14px' }}
        >
          <circle cx="14" cy="5" r="2.2" className="fill-emerald-500" />
          <circle cx="21.8" cy="18.5" r="2" className="fill-zinc-400 dark:fill-zinc-500" />
          <circle cx="6.2" cy="18.5" r="2" className="fill-zinc-400 dark:fill-zinc-500" />
        </motion.g>
      </svg>
    );
  }
  // Lightweight deployment: breathing compact stack
  return (
    <svg viewBox="0 0 28 28" fill="none" className="h-6 w-6 shrink-0" aria-hidden="true">
      <motion.rect
        x="6"
        y="7"
        width="16"
        height="4"
        rx="2"
        className="fill-zinc-900 transition-colors group-hover:fill-emerald-500 dark:fill-zinc-100"
        animate={{ y: [7, 8.5, 7] }}
        transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
      />
      <rect
        x="6"
        y="12.5"
        width="16"
        height="3.5"
        rx="1.75"
        className="fill-zinc-300 dark:fill-zinc-700"
      />
      <motion.rect
        x="6"
        y="17.5"
        width="16"
        height="3.5"
        rx="1.75"
        className="fill-zinc-200 dark:fill-zinc-800"
        animate={{ y: [17.5, 16, 17.5] }}
        transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
      />
    </svg>
  );
}

/** 9. Whisper-Quiet Infinite Rail Marquee */
const SUPPORTED_RAILS = [
  'USDC',
  'USDT',
  'Base',
  'Arbitrum',
  'Polygon',
  'Solana',
  'TRON',
  'LINE Pay',
  'ECPay',
  'NewebPay',
  'WeChat Pay',
  'Alipay',
  'Stripe',
  'PayPal',
  'MCP',
  'x402',
];

export function RailMarquee() {
  return (
    <div
      aria-label="Supported payment rails"
      className="relative overflow-hidden py-5"
      style={{
        maskImage:
          'linear-gradient(to right, transparent, black 10%, black 90%, transparent)',
        WebkitMaskImage:
          'linear-gradient(to right, transparent, black 10%, black 90%, transparent)',
      }}
    >
      <div className="animate-marquee flex w-max items-center gap-10 hover:[animation-play-state:paused]">
        {[...SUPPORTED_RAILS, ...SUPPORTED_RAILS].map((item, idx) => (
          <span
            key={`${item}-${idx}`}
            className="whitespace-nowrap font-mono text-[12.5px] tracking-wide text-zinc-400 transition-colors hover:text-zinc-950 dark:text-zinc-500 dark:hover:text-white"
          >
            {item}
          </span>
        ))}
      </div>
    </div>
  );
}

/** 10. Family-Style Spring Reveal Container for Sections & Rows */
export function SpringReveal({
  children,
  delay = 0,
  className = '',
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-70px' }}
      transition={{ ...SOFT_SPRING, delay }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
