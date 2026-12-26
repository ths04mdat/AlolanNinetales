import { ArrowLeft } from '@phosphor-icons/react';

/**
 * Minimal code-split placeholder for `/studio` until Task 14 lands the live editor.
 */
export default function StudioApp() {
  return (
    <main className="mc-chalkboard-surface min-h-screen flex items-center justify-center p-6 text-[var(--chalk-white)]">
      <section className="mc-voxel-panel max-w-md w-full p-6 flex flex-col items-start gap-4">
        <span className="mc-mono text-xs uppercase tracking-wider text-[var(--mc-torch)]">
          /studio
        </span>
        <h1 className="m-0 mc-display text-3xl leading-tight text-[var(--chalk-white)]">
          Studio Workspace
        </h1>
        <p className="m-0 text-sm leading-relaxed text-[var(--chalk-dust)]">
          The live split-screen editor is lazy-loaded on this route and is not yet enabled.
        </p>
        <a
          href="/"
          className="min-h-11 px-4 inline-flex items-center gap-2 rounded-[var(--radius-voxel)] bg-[var(--mc-torch)] text-[var(--chalk-on-accent)] border border-[var(--mc-torch)] shadow-[2px_2px_0_var(--chalk-shadow-hard)] text-sm font-semibold"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Back to Overworld</span>
        </a>
      </section>
    </main>
  );
}
