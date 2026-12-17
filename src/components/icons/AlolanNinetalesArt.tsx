import { useId, type SVGProps } from 'react';

export interface AlolanArtworkProps {
  className?: string;
}

/**
 * Crisp, unmistakable Alolan Ninetales (Cửu Vĩ Hồ) nine-tailed fox crest icon.
 * Renders a sculpted fox head (swept pointed ears, cascading forehead plume,
 * tapered fox snout) cradled inside a symmetric 9-tail aurora halo.
 * Designed to stay sharp from 16px favicon/button sizes up to modal headers.
 */
export function AlolanFoxCrestIcon({
  className = 'w-5 h-5',
  ...rest
}: SVGProps<SVGSVGElement>) {
  const uid = useId();
  const tailFillId = `an-crest-tail-${uid}`;
  const headFillId = `an-crest-head-${uid}`;

  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      data-icon="alolan-ninetales-fox"
      className={className}
      {...rest}
    >
      <defs>
        <linearGradient id={tailFillId} x1="4" y1="3" x2="28" y2="27" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#D6EEFC" stopOpacity="0.92" />
          <stop offset="52%" stopColor="#FFFDF6" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#F6E5AF" stopOpacity="0.92" />
        </linearGradient>
        <linearGradient id={headFillId} x1="16" y1="9" x2="16" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFDF9" />
          <stop offset="68%" stopColor="#FFF8E0" />
          <stop offset="100%" stopColor="#E6F4FC" />
        </linearGradient>
      </defs>

      {/* 9 fanned aurora tails cradling the fox head (5 upper crown/sides + 4 lower sweep) */}
      <g
        fill={`url(#${tailFillId})`}
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {/* Tail 5: Center crown plume */}
        <path d="M16 13.6 C14.5 9.6, 14.5 5.4, 16 2.6 C17.5 5.4, 17.5 9.6, 16 13.6 Z" />
        {/* Tail 4 & 6: High upper pair */}
        <path d="M14.3 13.9 C12.4 10.2, 11.4 6.6, 11.7 3.8 C13.5 5.6, 14.4 9.5, 14.3 13.9 Z" />
        <path d="M17.7 13.9 C19.6 10.2, 20.6 6.6, 20.3 3.8 C18.5 5.6, 17.6 9.5, 17.7 13.9 Z" />
        {/* Tail 3 & 7: Mid-upper fanned pair */}
        <path d="M11.6 16.4 C7.7 14.4, 4.4 12.1, 3.0 9.6 C5.8 9.6, 9.2 12.4, 11.6 16.4 Z" />
        <path d="M20.4 16.4 C24.3 14.4, 27.6 12.1, 29.0 9.6 C26.2 9.6, 22.8 12.4, 20.4 16.4 Z" />
        {/* Tail 2 & 8: Mid-lower fanned pair */}
        <path d="M11.3 19.6 C6.9 19.4, 3.4 17.9, 2.2 15.3 C4.9 14.4, 8.6 16.3, 11.3 19.6 Z" />
        <path d="M20.7 19.6 C25.1 19.4, 28.6 17.9, 29.8 15.3 C27.1 14.4, 23.4 16.3, 20.7 19.6 Z" />
        {/* Tail 1 & 9: Lower cradle tails curling softly beneath cheeks */}
        <path d="M12.9 22.8 C8.8 24.4, 5.4 24.2, 4.2 21.5 C6.6 20.2, 9.8 20.7, 12.9 22.8 Z" />
        <path d="M19.1 22.8 C23.2 24.4, 26.6 24.2, 27.8 21.5 C25.4 20.2, 22.2 20.7, 19.1 22.8 Z" />
      </g>

      {/* Soft chest ruff under snout */}
      <path
        d="M12.4 24.6 C13.1 27.2, 14.6 28.5, 16 28.9 C17.4 28.5, 18.9 27.2, 19.6 24.6 Z"
        fill="#FFFDF6"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />

      {/* Swept pointed fox ears */}
      <path
        d="M12.1 16.2 L8.7 8.9 L14.4 13.7 Z"
        fill={`url(#${headFillId})`}
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinejoin="round"
      />
      <path
        d="M19.9 16.2 L23.3 8.9 L17.6 13.7 Z"
        fill={`url(#${headFillId})`}
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinejoin="round"
      />
      {/* Icy inner ears */}
      <path d="M11.7 15.0 L10.0 10.9 L13.4 13.7 Z" fill="#9CCCE3" />
      <path d="M20.3 15.0 L22.0 10.9 L18.6 13.7 Z" fill="#9CCCE3" />

      {/* Tapered fox head & cheeks */}
      <path
        d="M11.8 15.8 C10.0 17.8, 10.4 20.9, 12.6 22.6 C14.0 24.3, 15.1 25.5, 16 25.9 C16.9 25.5, 18.0 24.3, 19.4 22.6 C21.6 20.9, 22.0 17.8, 20.2 15.8 C19.0 14.0, 17.6 13.4, 16 13.4 C14.4 13.4, 13.0 14.0, 11.8 15.8 Z"
        fill={`url(#${headFillId})`}
        stroke="currentColor"
        strokeWidth="1.35"
        strokeLinejoin="round"
      />

      {/* Signature flowing Alolan Ninetales forehead crest locks */}
      <path
        d="M15.4 13.2 C14.8 10.9, 16.2 9.4, 17.8 10.3 C16.9 11.0, 16.6 12.1, 16.8 13.2"
        fill="#D6EEFC"
        stroke="currentColor"
        strokeWidth="1.15"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M16 12.9 C14.4 12.6, 13.0 13.9, 12.9 16.0 C14.1 15.1, 15.1 14.8, 16 15.7 C16.9 14.8, 17.9 15.1, 19.1 16.0 C19.0 13.9, 17.6 12.6, 16 12.9 Z"
        fill="#D6EEFC"
        stroke="currentColor"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />

      {/* Serene icy-blue almond fox eyes */}
      <path d="M12.5 18.8 Q13.8 18.4 14.7 19.6 Q13.5 20.1 12.5 18.8 Z" fill="#5CA6CE" stroke="currentColor" strokeWidth="0.75" strokeLinejoin="round" />
      <path d="M19.5 18.8 Q18.2 18.4 17.3 19.6 Q18.5 20.1 19.5 18.8 Z" fill="#5CA6CE" stroke="currentColor" strokeWidth="0.75" strokeLinejoin="round" />

      {/* Delicate fox nose */}
      <circle cx="16" cy="23.4" r="0.9" fill="currentColor" />
    </svg>
  );
}

/**
 * Full-body seated Alolan Ninetales (Cửu Vĩ Hồ) multi-layer Buttercream Aurora SVG
 * flanking the desktop layout (`>= 960px`) without obstructing card content.
 */
export function AlolanNinetalesCompanionArt({ className = '' }: AlolanArtworkProps) {
  const uid = useId();
  const auraId = `an-comp-aura-${uid}`;
  const tailCreamId = `an-comp-tail-cream-${uid}`;
  const tailAuroraId = `an-comp-tail-aurora-${uid}`;
  const bodyPearlId = `an-comp-body-${uid}`;
  const plumeSilkId = `an-comp-plume-${uid}`;
  const snowBaseId = `an-comp-snow-${uid}`;

  return (
    <svg
      viewBox="0 0 360 440"
      fill="none"
      aria-hidden="true"
      data-alolan-fox-art="companion"
      className={`pointer-events-none select-none ${className}`.trim()}
    >
      <defs>
        <radialGradient id={auraId} cx="50%" cy="48%" r="48%">
          <stop offset="0%" stopColor="#FFF8E0" stopOpacity="0.88" />
          <stop offset="58%" stopColor="#D6EEFC" stopOpacity="0.52" />
          <stop offset="100%" stopColor="#D6EEFC" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={tailCreamId} x1="40" y1="360" x2="220" y2="50" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFDF6" />
          <stop offset="52%" stopColor="#FFF8E0" />
          <stop offset="82%" stopColor="#D6EEFC" />
          <stop offset="100%" stopColor="#9CCCE3" />
        </linearGradient>
        <linearGradient id={tailAuroraId} x1="30" y1="330" x2="260" y2="90" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFDF9" />
          <stop offset="45%" stopColor="#F6E5AF" stopOpacity="0.85" />
          <stop offset="78%" stopColor="#CBE8FA" />
          <stop offset="100%" stopColor="#93C6E2" />
        </linearGradient>
        <linearGradient id={bodyPearlId} x1="170" y1="120" x2="260" y2="390" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="55%" stopColor="#FFFDF5" />
          <stop offset="100%" stopColor="#E6F3FB" />
        </linearGradient>
        <linearGradient id={plumeSilkId} x1="180" y1="88" x2="270" y2="210" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFDF9" />
          <stop offset="55%" stopColor="#D6EEFC" />
          <stop offset="100%" stopColor="#A7D5EC" />
        </linearGradient>
        <linearGradient id={snowBaseId} x1="90" y1="382" x2="315" y2="416" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFDF6" stopOpacity="0" />
          <stop offset="28%" stopColor="#FFF8E0" stopOpacity="0.72" />
          <stop offset="72%" stopColor="#D6EEFC" stopOpacity="0.65" />
          <stop offset="100%" stopColor="#D6EEFC" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Luminous Buttercream Aurora ambient halo behind the seated fox */}
      <circle cx="176" cy="218" r="164" fill={`url(#${auraId})`} />

      {/* Soft snowdrift cushion underneath paws & foreground tail */}
      <ellipse cx="204" cy="396" rx="116" ry="20" fill={`url(#${snowBaseId})`} />

      {/* Back Layer — 5 lush flowing upper/left ribbon tails fanning upward & outward */}
      <g stroke="#5B7E96" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round">
        {/* Tail 1: Far lower-left sweeping plume */}
        <path
          d="M174 344 C112 354, 48 334, 24 278 C14 252, 24 222, 46 218 C36 244, 52 278, 86 294 C118 308, 150 314, 178 326 Z"
          fill={`url(#${tailCreamId})`}
        />
        {/* Tail 2: Mid-left sweeping ribbon */}
        <path
          d="M176 322 C108 304, 44 252, 34 188 C28 152, 48 124, 72 132 C56 156, 66 202, 102 238 C132 268, 160 288, 184 304 Z"
          fill={`url(#${tailAuroraId})`}
        />
        {/* Tail 3: Upper-left arching plume */}
        <path
          d="M182 302 C122 258, 72 182, 76 112 C80 72, 106 46, 130 62 C110 82, 108 134, 136 188 C154 224, 174 260, 192 288 Z"
          fill={`url(#${tailCreamId})`}
        />
        {/* Tail 4: High crown-left soaring tail */}
        <path
          d="M188 286 C152 216, 126 126, 146 62 C156 32, 186 20, 204 42 C180 54, 170 108, 182 174 C190 218, 198 254, 204 282 Z"
          fill={`url(#${tailAuroraId})`}
        />
        {/* Tail 5: High crown-right curling tail */}
        <path
          d="M198 286 C198 206, 208 118, 240 66 C258 38, 290 36, 298 62 C272 64, 252 108, 238 176 C228 220, 218 256, 212 284 Z"
          fill={`url(#${tailCreamId})`}
        />
      </g>

      {/* Mid Layer — Tails 6, 7, 8 sweeping softly to the upper/mid right */}
      <g stroke="#5B7E96" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round">
        {/* Tail 6: Upper-right cascading tail */}
        <path
          d="M204 298 C234 228, 268 156, 310 120 C332 102, 350 112, 342 136 C324 134, 294 166, 262 222 C240 260, 224 286, 212 308 Z"
          fill={`url(#${tailAuroraId})`}
        />
        {/* Tail 7: Mid-right billowing ribbon */}
        <path
          d="M206 318 C254 274, 298 222, 336 206 C354 198, 360 220, 342 238 C320 232, 286 254, 246 294 C228 312, 216 322, 206 330 Z"
          fill={`url(#${tailCreamId})`}
        />
        {/* Tail 8: Lower-right curling plume */}
        <path
          d="M202 340 C252 326, 304 300, 334 306 C350 310, 346 336, 322 344 C298 334, 266 340, 224 352 C210 356, 200 354, 198 348 Z"
          fill={`url(#${tailAuroraId})`}
        />
      </g>

      {/* Graceful Seated Alolan Ninetales Body */}
      <g stroke="#4A3F32" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round">
        {/* Curved back & seated haunch */}
        <path
          d="M214 212 C188 224, 168 266, 174 318 C178 352, 194 374, 222 378 C246 380, 260 364, 256 326 C254 294, 252 254, 244 222 Z"
          fill={`url(#${bodyPearlId})`}
        />
        {/* Subtle icy hind-leg shadow fold */}
        <path
          d="M188 320 C196 346, 216 362, 238 358"
          stroke="#9CCCE3"
          strokeWidth="1.4"
        />

        {/* Dainty seated front legs & tucked paws */}
        <path
          d="M236 276 C244 312, 246 348, 240 374 C236 386, 252 388, 258 378 C264 366, 262 316, 254 274"
          fill={`url(#${bodyPearlId})`}
        />
        <path
          d="M254 282 C264 318, 268 352, 262 376 C259 386, 274 388, 280 378 C286 366, 280 318, 268 278"
          fill={`url(#${bodyPearlId})`}
        />

        {/* Fluffy multi-petal chest ruff cascading down the front */}
        <path
          d="M218 208 C206 232, 206 260, 220 280 C226 268, 232 266, 236 286 C246 272, 254 270, 258 288 C268 272, 276 254, 270 226 C266 212, 256 202, 244 200 Z"
          fill="#FFFDF8"
        />
        <path
          d="M222 222 C230 238, 240 242, 248 228 C254 242, 262 240, 266 226"
          stroke="#F6E5AF"
          strokeWidth="1.6"
        />

        {/* Arched slender neck */}
        <path
          d="M214 214 C216 184, 222 158, 236 144 C250 144, 260 162, 258 206"
          fill={`url(#${bodyPearlId})`}
        />

        {/* Back swept pointed ear */}
        <path
          d="M232 138 C214 114, 192 94, 174 88 C186 108, 204 128, 222 146 Z"
          fill={`url(#${bodyPearlId})`}
        />
        <path d="M222 138 C208 118, 194 104, 182 97 C194 112, 206 126, 218 140 Z" fill="#A7D5EC" stroke="none" />

        {/* Sculpted Alolan Ninetales fox head (3/4 profile facing gracefully right) */}
        <path
          d="M222 144 C224 128, 240 120, 258 126 C272 132, 282 146, 294 156 C298 160, 294 166, 286 168 C272 172, 262 176, 248 176 C230 174, 218 162, 222 144 Z"
          fill={`url(#${bodyPearlId})`}
        />

        {/* Foreground swept pointed ear */}
        <path
          d="M226 138 C206 112, 180 96, 158 94 C174 116, 196 136, 218 152 Z"
          fill={`url(#${bodyPearlId})`}
        />
        <path d="M218 142 C202 122, 186 109, 170 104 C184 118, 198 134, 214 146 Z" fill="#9CCCE3" stroke="none" />

        {/* Cascading silky Alolan Ninetales forehead plume & cheek locks */}
        <path
          d="M242 124 C232 96, 204 80, 178 88 C196 96, 210 110, 216 126 C202 122, 186 134, 184 156 C198 142, 214 142, 222 160 C216 178, 218 198, 232 212 C230 192, 234 176, 242 162 C250 144, 252 132, 242 124 Z"
          fill={`url(#${plumeSilkId})`}
        />
        <path
          d="M244 126 C254 110, 270 106, 282 116 C272 120, 264 128, 258 138"
          fill="#FFF8E0"
        />

        {/* Serene icy-blue almond fox eye + subtle glint */}
        <path
          d="M256 146 Q266 142 274 149 Q265 154 256 146 Z"
          fill="#5CA6CE"
          stroke="#2F5D78"
          strokeWidth="1.05"
        />
        <circle cx="264" cy="147.5" r="1.4" fill="#FFFFFF" stroke="none" />

        {/* Dainty fox nose & gentle serene mouth */}
        <ellipse cx="292.5" cy="158.5" rx="2.4" ry="1.8" fill="#211B14" stroke="none" />
        <path d="M278 166 Q284 166 289 163" stroke="#665B4C" strokeWidth="1" />
      </g>

      {/* Foreground Layer — Tail 9 gracefully curled across the haunch & snowdrift */}
      <path
        d="M180 356 C140 374, 114 396, 134 412 C158 424, 216 408, 244 388 C216 392, 174 398, 164 384 C156 372, 170 364, 186 360 Z"
        fill={`url(#${tailCreamId})`}
        stroke="#5B7E96"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Delicate silk flow lines on tails & gentle frost sparkles */}
      <g stroke="#9CCCE3" strokeWidth="0.95" strokeLinecap="round" opacity="0.72">
        <path d="M62 252 C88 282, 124 300, 164 314" />
        <path d="M66 174 C86 218, 124 260, 168 292" />
        <path d="M108 110 C120 166, 144 224, 178 278" />
        <path d="M170 76 C168 134, 178 202, 194 272" />
        <path d="M256 88 C240 144, 224 206, 208 272" />
      </g>
      <g fill="#F6E5AF" stroke="#8A6D3B" strokeWidth="0.6">
        <path d="M98 46 L100 52 L106 54 L100 56 L98 62 L96 56 L90 54 L96 52 Z" />
        <path d="M318 82 L320 87 L325 89 L320 91 L318 96 L316 91 L311 89 L316 87 Z" />
      </g>
      <g fill="#D6EEFC" opacity="0.9">
        <circle cx="54" cy="96" r="3" />
        <circle cx="318" cy="176" r="2.6" />
        <circle cx="88" cy="368" r="2.8" />
      </g>
    </svg>
  );
}

/**
 * Translucent Alolan Ninetales arched-tail & fox-ear silhouette watermark
 * tucked softly behind the profile card header aura (visible on desktop & mobile).
 */
export function AlolanFoxHeaderWatermark({ className = '' }: AlolanArtworkProps) {
  const uid = useId();
  const wingGradId = `an-hdr-wm-${uid}`;

  return (
    <svg
      viewBox="0 0 420 210"
      fill="none"
      aria-hidden="true"
      data-alolan-fox-art="header-watermark"
      className={`pointer-events-none select-none ${className}`.trim()}
    >
      <defs>
        <linearGradient id={wingGradId} x1="40" y1="20" x2="380" y2="190" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#9CCCE3" stopOpacity="0.45" />
          <stop offset="50%" stopColor="#F6E5AF" stopOpacity="0.52" />
          <stop offset="100%" stopColor="#9CCCE3" stopOpacity="0.45" />
        </linearGradient>
      </defs>

      {/* Symmetric nine-tail wing fan radiating softly behind the avatar halo */}
      <g
        fill={`url(#${wingGradId})`}
        stroke="#5B7E96"
        strokeWidth="1.05"
        strokeOpacity="0.42"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {/* Left 4 fanning tails */}
        <path d="M188 122 C136 86, 86 48, 56 18 C78 16, 128 52, 188 108 Z" />
        <path d="M182 132 C122 108, 66 84, 30 64 C56 54, 114 78, 182 120 Z" />
        <path d="M180 144 C118 136, 62 128, 22 118 C48 102, 108 112, 180 134 Z" />
        <path d="M184 156 C132 166, 84 174, 46 168 C72 148, 124 146, 184 148 Z" />

        {/* Center soaring crown plume */}
        <path d="M210 112 C196 68, 198 28, 210 8 C222 28, 224 68, 210 112 Z" />

        {/* Right 4 fanning tails */}
        <path d="M232 122 C284 86, 334 48, 364 18 C342 16, 292 52, 232 108 Z" />
        <path d="M238 132 C298 108, 354 84, 390 64 C364 54, 306 78, 238 120 Z" />
        <path d="M240 144 C302 136, 358 128, 398 118 C372 102, 312 112, 240 134 Z" />
        <path d="M236 156 C288 166, 336 174, 374 168 C348 148, 296 146, 236 148 Z" />
      </g>

      {/* Delicate fox ear tips & forehead plume peeking just above avatar crown */}
      <g stroke="#5B7E96" strokeWidth="1.05" strokeOpacity="0.45" strokeLinejoin="round">
        <path d="M174 88 L158 44 L192 72 Z" fill="#FFFDF6" fillOpacity="0.55" />
        <path d="M246 88 L262 44 L228 72 Z" fill="#FFFDF6" fillOpacity="0.55" />
        <path d="M204 72 C198 52, 212 40, 224 48 C216 54, 214 64, 216 72" fill="#D6EEFC" fillOpacity="0.55" />
      </g>

      {/* Whisper-soft frost stars */}
      <g fill="#87B8D6" opacity="0.55">
        <path d="M114 34 L115.5 38.5 L120 40 L115.5 41.5 L114 46 L112.5 41.5 L108 40 L112.5 38.5 Z" />
        <path d="M306 34 L307.5 38.5 L312 40 L307.5 41.5 L306 46 L304.5 41.5 L300 40 L304.5 38.5 Z" />
      </g>
    </svg>
  );
}

/**
 * Miniature seated Alolan Ninetales nine-tailed fox medallion centered between
 * champagne-gold and icy-aurora hairline rules above the footer CTA.
 */
export function AlolanFoxFooterDivider({ className = '' }: AlolanArtworkProps) {
  const uid = useId();
  const tailGradId = `an-ftr-tail-${uid}`;

  return (
    <div
      aria-hidden="true"
      data-alolan-fox-art="footer-divider"
      className={`pointer-events-none select-none w-full max-w-[300px] flex items-center gap-3 ${className}`.trim()}
    >
      <span className="h-px flex-1 bg-gradient-to-r from-transparent via-[rgba(216,198,152,0.85)] to-[rgba(156,204,227,0.9)]" />
      <svg viewBox="0 0 88 46" fill="none" className="w-16 h-9 shrink-0">
        <defs>
          <linearGradient id={tailGradId} x1="8" y1="8" x2="80" y2="40" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#D6EEFC" />
            <stop offset="50%" stopColor="#FFFDF6" />
            <stop offset="100%" stopColor="#F6E5AF" />
          </linearGradient>
        </defs>

        {/* Soft medallion backdrop */}
        <ellipse cx="44" cy="24" rx="34" ry="18" fill="#FFFDF6" fillOpacity="0.82" stroke="#D8C698" strokeWidth="0.9" />

        {/* 9 miniature curved tails fanning symmetrically behind the miniature seated fox */}
        <g fill={`url(#${tailGradId})`} stroke="#5B7E96" strokeWidth="0.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M40 24 C30 16, 22 10, 14 10 C18 14, 26 20, 38 25 Z" />
          <path d="M39 26 C27 22, 18 19, 10 21 C15 24, 24 26, 38 27 Z" />
          <path d="M40 29 C30 30, 20 31, 14 34 C21 35, 30 33, 40 31 Z" />
          <path d="M42 22 C37 13, 35 6, 33 3 C38 6, 40 13, 43 22 Z" />
          <path d="M44 21 C43 13, 43 6, 44 2 C45 6, 45 13, 44 21 Z" />
          <path d="M46 22 C51 13, 53 6, 55 3 C50 6, 48 13, 45 22 Z" />
          <path d="M48 24 C58 16, 66 10, 74 10 C70 14, 62 20, 50 25 Z" />
          <path d="M49 26 C61 22, 70 19, 78 21 C73 24, 64 26, 50 27 Z" />
          <path d="M48 29 C58 30, 68 31, 74 34 C67 35, 58 33, 48 31 Z" />
        </g>

        {/* Miniature seated fox silhouette front-center */}
        <g stroke="#4A3F32" strokeWidth="0.95" strokeLinejoin="round">
          <path d="M39 36 C39 31, 41 27, 44 26 C47 27, 49 31, 49 36 Z" fill="#FFFDF8" />
          <path d="M40 23 L38 16 L43 20 Z" fill="#FFFDF8" />
          <path d="M48 23 L50 16 L45 20 Z" fill="#FFFDF8" />
          <circle cx="44" cy="23.5" r="3.6" fill="#FFFDF8" />
          <path d="M43 20.3 C42.5 18.2, 44.3 17.5, 45.4 18.4" fill="#D6EEFC" strokeLinecap="round" />
          <circle cx="42.7" cy="23.5" r="0.55" fill="#5CA6CE" stroke="none" />
          <circle cx="45.3" cy="23.5" r="0.55" fill="#5CA6CE" stroke="none" />
          <circle cx="44" cy="25.1" r="0.55" fill="#211B14" stroke="none" />
        </g>

        {/* Tiny flanking frost stars */}
        <circle cx="19" cy="16" r="1.1" fill="#9CCCE3" />
        <circle cx="69" cy="16" r="1.1" fill="#F6E5AF" />
      </svg>
      <span className="h-px flex-1 bg-gradient-to-r from-[rgba(156,204,227,0.9)] via-[rgba(216,198,152,0.85)] to-transparent" />
    </div>
  );
}

/**
 * Framed museum-style Buttercream Aurora portrait card showcasing the full
 * multi-layer Alolan Ninetales (#038) illustration inside AlolanAboutModal.
 */
export function AlolanNinetalesPortrait({ className = '' }: AlolanArtworkProps) {
  const uid = useId();
  const skyGradId = `an-port-sky-${uid}`;
  const auroraBandId = `an-port-band-${uid}`;
  const tailGradId = `an-port-tail-${uid}`;
  const foxGradId = `an-port-fox-${uid}`;

  return (
    <div
      aria-hidden="true"
      data-alolan-fox-art="modal-portrait"
      className={`pointer-events-none select-none relative rounded-[20px] border border-[rgba(216,198,152,0.9)] bg-gradient-to-b from-[#EAF6FD]/90 via-[#FFFDF6] to-[#FFF5D6]/90 p-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_8px_20px_rgba(91,126,150,0.08)] overflow-hidden ${className}`.trim()}
    >
      <div className="relative rounded-[14px] border border-[rgba(182,214,232,0.65)] overflow-hidden">
        <svg viewBox="0 0 320 184" fill="none" className="w-full h-auto block">
          <defs>
            <linearGradient id={skyGradId} x1="0" y1="0" x2="320" y2="184" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#D6EEFC" />
              <stop offset="48%" stopColor="#FFFDF6" />
              <stop offset="100%" stopColor="#FFF4D1" />
            </linearGradient>
            <linearGradient id={auroraBandId} x1="20" y1="30" x2="300" y2="110" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#9CCCE3" stopOpacity="0.45" />
              <stop offset="50%" stopColor="#F6E5AF" stopOpacity="0.52" />
              <stop offset="100%" stopColor="#B8E0F6" stopOpacity="0.42" />
            </linearGradient>
            <linearGradient id={tailGradId} x1="60" y1="150" x2="250" y2="18" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFDF6" />
              <stop offset="54%" stopColor="#FFF8E0" />
              <stop offset="84%" stopColor="#D6EEFC" />
              <stop offset="100%" stopColor="#9CCCE3" />
            </linearGradient>
            <linearGradient id={foxGradId} x1="120" y1="44" x2="200" y2="165" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="68%" stopColor="#FFFDF5" />
              <stop offset="100%" stopColor="#E6F3FB" />
            </linearGradient>
          </defs>

          {/* Aurora sky & snowdrift ridge */}
          <rect width="320" height="184" fill={`url(#${skyGradId})`} />
          <path
            d="M0 54 C68 22, 134 72, 214 34 C258 14, 294 28, 320 44 L320 88 C264 62, 206 98, 136 74 C76 54, 34 74, 0 86 Z"
            fill={`url(#${auroraBandId})`}
          />
          <path
            d="M0 152 C74 134, 168 136, 246 146 C282 150, 304 154, 320 150 L320 184 L0 184 Z"
            fill="#FFFDF6"
            fillOpacity="0.88"
          />

          {/* Subtle corner museum filigree */}
          <path d="M12 24 V12 H24 M296 12 H308 V24 M12 160 V172 H24 M296 172 H308 V160" stroke="#8A6D3B" strokeOpacity="0.38" strokeWidth="1.2" strokeLinecap="round" />

          {/* 9 fanned ribbon tails surrounding the seated fox */}
          <g stroke="#5B7E96" strokeWidth="1.15" strokeLinecap="round" strokeLinejoin="round">
            {/* Far left & mid-left 4 tails */}
            <path d="M148 142 C100 144, 58 130, 44 102 C54 96, 74 114, 104 122 C124 128, 138 132, 150 138 Z" fill={`url(#${tailGradId})`} />
            <path d="M148 134 C98 118, 60 88, 56 54 C68 50, 82 78, 108 102 C126 118, 140 124, 152 130 Z" fill={`url(#${tailGradId})`} />
            <path d="M152 126 C112 96, 86 58, 92 26 C106 28, 114 58, 130 90 C140 108, 148 118, 156 124 Z" fill={`url(#${tailGradId})`} />
            <path d="M156 120 C134 80, 126 42, 140 18 C154 24, 152 56, 156 90 C158 104, 160 114, 162 120 Z" fill={`url(#${tailGradId})`} />
            {/* Center soaring tail */}
            <path d="M164 118 C162 74, 168 36, 184 16 C194 26, 184 58, 174 92 C170 106, 168 114, 166 118 Z" fill={`url(#${tailGradId})`} />
            {/* Right 4 tails */}
            <path d="M170 122 C188 80, 212 48, 238 36 C242 48, 216 74, 194 102 C182 116, 176 122, 172 126 Z" fill={`url(#${tailGradId})`} />
            <path d="M174 130 C208 98, 244 74, 272 72 C272 86, 238 102, 206 120 C190 128, 180 132, 174 134 Z" fill={`url(#${tailGradId})`} />
            <path d="M174 138 C216 124, 256 112, 282 118 C276 132, 242 132, 206 138 C188 140, 178 142, 172 142 Z" fill={`url(#${tailGradId})`} />
            {/* Foreground curl */}
            <path d="M148 148 C118 156, 108 168, 128 174 C150 178, 186 168, 198 158 C178 160, 152 162, 146 154 Z" fill={`url(#${tailGradId})`} />
          </g>

          {/* Seated Alolan Ninetales */}
          <g stroke="#4A3F32" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M158 84 C144 96, 138 122, 146 146 C152 158, 168 162, 182 158 C192 154, 192 130, 184 94 Z" fill={`url(#${foxGradId})`} />
            {/* Tucked front paws */}
            <path d="M168 114 C172 134, 174 150, 170 160 C168 166, 178 166, 180 158 C184 148, 180 128, 176 112" fill={`url(#${foxGradId})`} />
            <path d="M180 116 C186 134, 188 150, 184 160 C182 166, 192 166, 194 158 C196 148, 192 128, 186 114" fill={`url(#${foxGradId})`} />
            {/* Fluffy chest ruff */}
            <path d="M160 84 C154 96, 156 110, 164 118 C168 112, 172 112, 176 120 C182 112, 188 106, 186 90 Z" fill="#FFFDF8" />
            {/* Ears */}
            <path d="M166 56 L142 32 L156 60 Z" fill={`url(#${foxGradId})`} />
            <path d="M163 55 L146 37 L157 58 Z" fill="#A7D5EC" stroke="none" />
            <path d="M170 55 L148 26 L160 56 Z" fill={`url(#${foxGradId})`} />
            {/* Head */}
            <path d="M160 56 C164 46, 178 44, 188 50 C196 55, 202 62, 208 66 C210 68, 208 72, 202 74 C192 76, 184 78, 174 78 C164 76, 158 66, 160 56 Z" fill={`url(#${foxGradId})`} />
            {/* Cascading forehead plume */}
            <path d="M172 48 C166 34, 150 28, 138 34 C148 38, 156 46, 158 54 C148 54, 140 62, 142 74 C150 66, 158 68, 162 78 C164 68, 168 62, 174 56 Z" fill="#D6EEFC" />
            <path d="M174 48 C182 38, 194 38, 200 45 C192 46, 186 52, 182 58" fill="#FFF8E0" />
            {/* Serene icy eye & dainty nose */}
            <path d="M184 58 Q190 56 194 60 Q189 63 184 58 Z" fill="#5CA6CE" stroke="#2F5D78" strokeWidth="0.9" />
            <circle cx="189" cy="59" r="0.9" fill="#FFFFFF" stroke="none" />
            <circle cx="207" cy="67.5" r="1.4" fill="#211B14" stroke="none" />
          </g>

          {/* Twinkling frost stars */}
          <g fill="#F6E5AF" stroke="#8A6D3B" strokeWidth="0.45">
            <path d="M44 36 L45.5 40 L50 41.5 L45.5 43 L44 47 L42.5 43 L38 41.5 L42.5 40 Z" />
            <path d="M276 42 L277.2 45.2 L280.5 46.4 L277.2 47.6 L276 50.8 L274.8 47.6 L271.5 46.4 L274.8 45.2 Z" />
          </g>
          <g fill="#9CCCE3" opacity="0.85">
            <circle cx="72" cy="144" r="2.2" />
            <circle cx="256" cy="142" r="2.2" />
            <circle cx="222" cy="24" r="1.8" />
          </g>
        </svg>
      </div>
    </div>
  );
}
