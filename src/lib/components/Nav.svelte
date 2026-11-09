<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { page } from '$app/state';
	import { profile } from '$lib/data/profile';
	import Search from '$lib/components/Search.svelte';
	import Terminal from '$lib/components/Terminal.svelte';
	import { assignAppLocation } from '$lib/utils/internalNav';
	import { lockScroll, unlockScroll } from '$lib/utils/scrollLock';
	import { getLocalItem, setLocalItem, getSessionItem, setSessionItem } from '$lib/utils/safeStorage';
	import { loadSoundPref, soundPref, toggleSound } from '$lib/utils/soundPref.svelte';
	import { sfx } from '$lib/utils/synth';

	const COMPACT_QUERY = '(max-width: 979px)';

	let scrolled = $state(false);
	let navOpen = $state(false);
	let searchOpen = $state(false);
	let terminalOpen = $state(false);

	/**
	 * The blocking script in `app.html` writes `data-theme` on `<html>` before first paint, so the
	 * real theme is readable synchronously here — no need for the `themeReady` gate that used to keep
	 * the toggle out of the server output and then reflow the whole header in when it appeared.
	 * SSR has no `document`, so the server renders the dark label; the glyph itself is CSS-driven off
	 * `[data-theme]` and is therefore correct in the very first paint either way.
	 */
	function initialTheme(): 'dark' | 'light' {
		if (typeof document === 'undefined') return 'dark';
		return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
	}

	let theme = $state<'dark' | 'light'>(initialTheme());
	const isOverlayOpen = $derived(searchOpen || terminalOpen);
	const isDarkTheme = $derived(theme === 'dark');

	function applyTheme(nextTheme: 'dark' | 'light') {
		document.documentElement.dataset.theme = nextTheme;
		document.documentElement.style.colorScheme = nextTheme;
		const themeColor = document.querySelector('meta[name="theme-color"]');
		themeColor?.setAttribute('content', nextTheme === 'dark' ? '#0b0e12' : '#f7faf9');
	}

	/*
	 * Theme swap. Measured before this existed: one click started 218 (`/`) to 1030 (`/projects`)
	 * separate CSS transitions — the global 140ms rule on every link/button plus 160/180ms component
	 * ones — costing 150–250ms of style recalculation at phone-class CPU, while plain text and the
	 * hero canvas changed on the very next frame. So the page changed in pieces, on staggered clocks.
	 *
	 * Now the swap is one View Transition: the browser snapshots the old page, the theme flips with
	 * every per-element transition suppressed (`theme-switching` in app.css), and the new page is
	 * revealed as a single composited image — a circle growing from the toggle. Without the API, or
	 * with reduced motion, the swap is instant, still with transitions suppressed so nothing trails.
	 * A click during a running reveal skips it rather than queueing (the "light switch rave" secret
	 * needs six fast flips to land).
	 */
	let themeTransition: { skipTransition(): void; finished: Promise<void> } | null = null;

	function suppressTransitions(): () => void {
		const root = document.documentElement;
		root.classList.add('theme-switching');
		return () => root.classList.remove('theme-switching');
	}

	function toggleTheme(e?: MouseEvent) {
		const next = isDarkTheme ? 'light' : 'dark';
		setLocalItem('theme', next);
		const commit = () => {
			theme = next;
			applyTheme(next);
		};

		themeTransition?.skipTransition();
		const doc = document as Document & {
			startViewTransition?: (cb: () => void | Promise<void>) => {
				ready: Promise<void>;
				finished: Promise<void>;
				skipTransition(): void;
			};
		};
		const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

		if (!doc.startViewTransition || reduced) {
			const release = suppressTransitions();
			commit();
			// Two frames: the first paints the new theme with transitions off, the second re-enables
			// them once there is nothing left to transition from.
			requestAnimationFrame(() => requestAnimationFrame(release));
			return;
		}

		const btn = e?.currentTarget as HTMLElement | undefined;
		const rect = btn?.getBoundingClientRect();
		const x = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
		const y = rect ? rect.top + rect.height / 2 : 0;
		const w = window.innerWidth;
		const h = window.innerHeight;
		// Percentages of the snapshot, not px: under page zoom the pseudo-element's px are scaled a
		// second time, which pulled the circle's origin up and left of the button. A circle()
		// radius percentage resolves against hypot(w, h) / √2.
		const cx = `${(x / w) * 100}%`;
		const cy = `${(y / h) * 100}%`;
		const radius = `${(Math.hypot(Math.max(x, w - x), Math.max(y, h - y)) / (Math.hypot(w, h) / Math.SQRT2)) * 100}%`;

		const release = suppressTransitions();
		const vt = doc.startViewTransition(async () => {
			commit();
			await tick();
		});
		themeTransition = vt;
		vt.ready
			.then(() => {
				document.documentElement.animate(
					{ clipPath: [`circle(0% at ${cx} ${cy})`, `circle(${radius} at ${cx} ${cy})`] },
					{ duration: 420, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', pseudoElement: '::view-transition-new(root)' }
				);
			})
			.catch(() => {});
		vt.finished.finally(() => {
			// A rapid re-click skips this transition and starts another; only the latest one may
			// re-enable transitions, or they would come back mid-reveal.
			if (themeTransition !== vt) return;
			themeTransition = null;
			release();
		});
	}

	// `onMount`, not `$effect`: `applyTheme(theme)` below reads the `theme` rune, so as an effect this
	// re-ran on every toggle and re-registered the media listener each time.
	onMount(() => {
		const savedTheme = getLocalItem('theme');
		if (savedTheme === 'dark' || savedTheme === 'light') {
			theme = savedTheme;
		} else {
			theme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
		}
		applyTheme(theme);

		const media = window.matchMedia('(prefers-color-scheme: dark)');
		const onPrefChange = (e: MediaQueryListEvent) => {
			if (getLocalItem('theme')) return;
			theme = e.matches ? 'dark' : 'light';
			applyTheme(theme);
		};
		media.addEventListener('change', onPrefChange);
		return () => media.removeEventListener('change', onPrefChange);
	});

	$effect(() => {
		function onScroll() {
			scrolled = window.scrollY > 8;
		}
		window.addEventListener('scroll', onScroll, { passive: true });
		onScroll();
		return () => window.removeEventListener('scroll', onScroll);
	});

	/**
	 * Compact layout is now decided entirely in CSS (`@media (max-width: 979px)` below). This used to
	 * be `compact = $state(false)` set from a `resize` listener, so every phone visitor got a full
	 * paint of the *desktop* nav — all five links laid out horizontally — before hydration collapsed
	 * it to the menu button.
	 *
	 * The one thing still needing JS is closing an open menu when the viewport crosses back to
	 * desktop, where the menu button is `display: none` and would otherwise leave the dropdown
	 * stranded open with no way to dismiss it. `matchMedia` fires only at the boundary, unlike the
	 * `resize` handler that ran on every pixel of a drag.
	 */
	$effect(() => {
		const media = window.matchMedia(COMPACT_QUERY);
		const onChange = (e: MediaQueryListEvent | MediaQueryList) => {
			if (!e.matches) navOpen = false;
		};
		onChange(media);
		media.addEventListener('change', onChange);
		return () => media.removeEventListener('change', onChange);
	});

	let menuBtn = $state<HTMLButtonElement | undefined>(undefined);
	let navEl = $state<HTMLElement | undefined>(undefined);

	/**
	 * The compact menu had no Escape and left focus on the toggle, so a keyboard user opening it
	 * then had to Tab past the rest of the header to reach the links it had just revealed. Opening
	 * now moves focus to the first link; Escape closes and hands focus back to the toggle.
	 */
	$effect(() => {
		if (!navOpen) return;
		navEl?.querySelector<HTMLElement>('a, button')?.focus({ preventScroll: true });
		function onKey(e: KeyboardEvent) {
			if (e.key !== 'Escape') return;
			navOpen = false;
			menuBtn?.focus({ preventScroll: true });
		}
		window.addEventListener('keydown', onKey);
		return () => window.removeEventListener('keydown', onKey);
	});

	/** Only one overlay at a time so scroll-lock stays balanced and the header stays usable. */
	$effect(() => {
		if (searchOpen) terminalOpen = false;
	});
	$effect(() => {
		if (terminalOpen) searchOpen = false;
	});

	$effect(() => {
		if (!isOverlayOpen) return;
		const lock = lockScroll();
		return () => unlockScroll(lock);
	});

	// function toggleTheme() { ... }

	/** Plain routes use SvelteKit client nav; hash links use native scroll-to-id on `/`. */
	const navLinks: Array<{ href: string; label: string; external?: boolean }> = [
		{ href: '/games', label: 'games' },
		{ href: '/projects', label: 'projects' },
		{ href: '/#about-me', label: 'about me' },
		{ href: '/certifications', label: 'certs' },
		{ href: '/resume', label: 'resume' },
		// Relative so the Pi and preview hosts stay on their own host; every host proxies `/tutoring`.
		{ href: '/tutoring', label: 'tutoring', external: true }
	];

	onMount(loadSoundPref);

	function onSoundToggle() {
		if (toggleSound()) sfx.blip(true);
	}

	function openTerminalFromMenu() {
		navOpen = false;
		terminalOpen = true;
	}

	function handleNavClick(e: MouseEvent, href: string) {
		navOpen = false;

		if (href !== '/#about-me') return;
		if (typeof window === 'undefined') return;

		// Same-page click should keep native smooth hash scrolling.
		const onHome = window.location.pathname === '/';
		if (onHome) return;

		// Cross-page click should "teleport" after navigation/hydration.
		e.preventDefault();
		setSessionItem('instant-home-hash-scroll', href.replace('/#', '#'));
		document.documentElement.classList.add('instant-home-jump-pending');
		assignAppLocation('/');
	}
</script>

<a href="#main" class="skip">Skip to content</a>

<!-- A real `<button>`, not a `<div role="button" tabindex="0">` with a hand-rolled keydown handler.
     The div gave it none of Enter/Space/form semantics for free and needed the handler to fake them. -->
{#if navOpen}
	<button
		type="button"
		class="nav-backdrop"
		aria-label="Close navigation menu"
		onclick={() => (navOpen = false)}
	></button>
{/if}

<header
	class="site-header"
	class:site-header--scrolled={scrolled}
>
	<div class="site-header__inner" class:site-header__inner--with-title={true}>
		<a href="/" class="site-header__title">{profile.handle}</a>

		<div class="site-header__tools">
			<Search bind:open={searchOpen} />
			<div class="terminal-tool">
				<Terminal bind:open={terminalOpen} />
			</div>
			<!-- Site-wide mute for every sound (mp3 and synthesized). Desktop only here; the compact
			     menu carries the same control below, as it does for the terminal. -->
			<button
				type="button"
				class="sound-toggle"
				aria-pressed={!soundPref.enabled}
				aria-label={soundPref.enabled ? 'Mute sounds' : 'Unmute sounds'}
				title={soundPref.enabled ? 'Mute sounds' : 'Unmute sounds'}
				onclick={onSoundToggle}
			>
				{#if soundPref.enabled}
					<svg viewBox="0 0 16 16" width="0.9375rem" height="0.9375rem" aria-hidden="true"><path d="M2 6h3l4-3v10L5 10H2Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" /><path d="M11.5 5.5a3.5 3.5 0 0 1 0 5M13.5 3.5a6.3 6.3 0 0 1 0 9" fill="none" stroke="currentColor" stroke-width="1.5" /></svg>
				{:else}
					<svg viewBox="0 0 16 16" width="0.9375rem" height="0.9375rem" aria-hidden="true"><path d="M2 6h3l4-3v10L5 10H2Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" /><path d="M11 6l4 4M15 6l-4 4" stroke="currentColor" stroke-width="1.5" /></svg>
				{/if}
			</button>
			<button
				type="button"
				class="theme-toggle"
				onclick={toggleTheme}
				aria-label="Light mode"
				aria-pressed={!isDarkTheme}
				title={isDarkTheme ? 'Switch to light mode' : 'Switch to dark mode'}
			>
				<!-- Glyph comes from CSS keyed on `[data-theme]`, which the blocking `app.html` script
				     has already set. Rendering it from the `theme` rune would show the dark-mode sun for
				     one paint to every light-mode visitor. -->
				<svg class="theme-toggle__icon theme-toggle__icon--sun" viewBox="0 0 16 16" width="0.9375rem" height="0.9375rem" aria-hidden="true"><circle cx="8" cy="8" r="3" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 1v2M8 13v2M1 8h2M13 8h2M3.05 3.05l1.4 1.4M11.55 11.55l1.4 1.4M3.05 12.95l1.4-1.4M11.55 4.45l1.4-1.4" stroke="currentColor" stroke-width="1.5"/></svg>
				<svg class="theme-toggle__icon theme-toggle__icon--moon" viewBox="0 0 16 16" width="0.9375rem" height="0.9375rem" aria-hidden="true"><path d="M13.5 9.6A5.75 5.75 0 0 1 6.4 2.5a5.75 5.75 0 1 0 7.1 7.1Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>
			</button>
		</div>

		<!-- No aria-label: it replaced the visible word "menu", so a voice-control user saying "click
		     menu" matched nothing (WCAG 2.5.3, label in name). The visible text is the name. -->
		<button
			bind:this={menuBtn}
			type="button"
			class="site-header__menu"
			aria-expanded={navOpen}
			aria-controls="site-nav"
			onclick={() => (navOpen = !navOpen)}
		>
			menu
		</button>

		<nav
			bind:this={navEl}
			id="site-nav"
			class="site-nav"
			class:site-nav--open={navOpen}
			aria-label="Main navigation"
		>
			<ul>
				{#each navLinks as link (link.href)}
					<li>
						<a
							href={link.href}
							target={link.external ? '_blank' : undefined}
							rel={link.external ? 'external noopener noreferrer' : undefined}
							aria-current={!link.external && page.url.pathname === link.href ? 'page' : undefined}
							onclick={(e) => handleNavClick(e, link.href)}
						>
							{link.label}{#if link.external}<span class="sr-only"> (opens in new tab)</span>{/if}
						</a>
					</li>
				{/each}
				<!--
					The terminal's own trigger lives in `.site-header__tools`, which is hidden below 900px
					so the header bar doesn't wrap — so the easter egg was unreachable on every phone,
					with no fallback and no `Ctrl+\`` available either (a touch keyboard has no Ctrl).
					The dropdown is where the compact layout already puts navigation, so it goes here
					rather than back into a header that has no room for it. Shown at exactly the width
					where `.terminal-tool` disappears, so the two never both appear.
				-->
				<li class="site-nav__compact-only">
					<button type="button" class="site-nav__action" onclick={openTerminalFromMenu}>
						terminal
					</button>
				</li>
				<li class="site-nav__compact-only">
					<button
						type="button"
						class="site-nav__action site-nav__action--sound"
						aria-pressed={!soundPref.enabled}
						onclick={onSoundToggle}
					>
						sound: {soundPref.enabled ? 'on' : 'off'}
					</button>
				</li>
			</ul>
		</nav>
	</div>
</header>

<style>
	.nav-backdrop {
		position: fixed;
		inset: 0;
		z-index: 99;
		background: color-mix(in srgb, var(--ink-black) 55%, transparent);
		backdrop-filter: blur(4px);
		/* Button reset: this is a real <button> now, so the UA border/padding/appearance go. */
		appearance: none;
		border: 0;
		padding: 0;
		cursor: default;
	}

	/*
	 * Phones pay the full cost of `backdrop-filter` and get the least from it. The sticky header
	 * blur re-composites the entire scrolling page behind it on every frame; the menu backdrop is a
	 * second full-viewport blur layered on top of that. Both are replaced with a slightly more
	 * opaque flat fill, which reads the same at this size for none of the per-frame GPU work.
	 * Mirrors what `app.css` already does with the full-page grid overlay at the same breakpoint.
	 */
	@media (max-width: 900px) {
		.nav-backdrop {
			backdrop-filter: none;
			background: color-mix(in srgb, var(--ink-black) 68%, transparent);
		}
	}

	.skip {
		position: absolute;
		left: -9999px;
		top: 0.75rem;
		padding: 0.6rem 0.85rem;
		border: 1px solid var(--border);
		background: var(--panel);
		color: var(--text);
		font-family: var(--font-mono);
		z-index: 300;
		text-decoration: none;
	}
	.skip:focus {
		left: 1rem;
	}

	.site-header {
		/* Above in-page cards (~2); keep moderate — extreme z-index + isolation caused main content to disappear in some browsers. */
		z-index: 200;
		/* The frosted bar is opted *into* at desktop widths below rather than opted out of on phones:
		   an override in a `max-width` query would have to come after this rule to win, and this rule
		   is early in the file. See the `min-width: 901px` block just after. */
		background: color-mix(in srgb, var(--panel) 94%, transparent);
		border-bottom: 1px solid var(--border);
		/* `backdrop-filter` is deliberately *not* transitioned. Animating a blur radius re-blurs the
		   entire scrolling page behind the header on every frame of the transition. */
		transition: background-color 0.18s, border-color 0.18s;
		position: sticky;
		top: 0;
		/* Restrict hit-testing to actual controls; prevents sticky backdrop area from stealing clicks. */
		pointer-events: none;
	}

	.site-header--scrolled {
		background: var(--panel);
		border-bottom-color: var(--border);
	}

	/*
	 * Phones pay the full cost of `backdrop-filter` and get the least from it: the sticky header
	 * spans a page that is always scrolling, so the compositor re-blurs everything behind it every
	 * single frame. The flat fill above reads the same at this size for none of that work. Mirrors
	 * what `app.css` already does with the full-page grid overlay at the same breakpoint. This block
	 * must stay after both base rules — a media query adds no specificity, so source order decides.
	 */
	@media (min-width: 901px) {
		.site-header {
			backdrop-filter: blur(10px);
			-webkit-backdrop-filter: blur(10px);
			background: color-mix(in srgb, var(--panel) 84%, transparent);
		}

		.site-header--scrolled {
			background: color-mix(in srgb, var(--panel) 92%, transparent);
		}
	}

	.site-header__inner {
		display: flex;
		justify-content: flex-end;
		align-items: center;
		gap: 0.5rem;
		max-width: var(--page-max);
		min-height: 2rem;
		margin: 0 auto;
		padding: 0.9rem clamp(1.25rem, 4vw, 3rem);
		position: relative;
		pointer-events: auto;
	}

	.site-header__tools {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		margin-right: 0;
		/* Keep header tools directly interactive. */
		pointer-events: auto;
		position: relative;
		z-index: 4;
	}

	.terminal-tool {
		display: inline-flex;
	}

	/* Hide terminal trigger earlier to avoid header crowding on medium widths. The `.site-nav__action`
	   dropdown entry takes over at exactly this breakpoint so the terminal is never unreachable; its
	   own media query has to live *after* the base rules, further down. */
	@media (max-width: 900px) {
		.terminal-tool {
			display: none;
		}
	}

	/* Wide desktop: title | tools | links. The tools used to be absolutely centred at 50%, which
	   ignores the links beside them — once the link list grew (certs), the two overlapped from 1200px
	   to ~1340px. In a grid whose side columns are at least their content's width, the tools sit
	   dead centre whenever there is room and give way, rather than overlap, when there is not. */
	@media (min-width: 1200px) {
		.site-header__inner--with-title {
			display: grid;
			grid-template-columns: minmax(max-content, 1fr) auto minmax(max-content, 1fr);
			column-gap: 1.5rem;
		}

		.site-header__inner--with-title .site-header__title {
			justify-self: start;
		}

		.site-header__inner--with-title .site-header__tools {
			justify-self: center;
		}

		.site-header__inner--with-title .site-nav {
			justify-self: end;
		}
	}

	.theme-toggle {
		display: inline-grid;
		place-items: center;
		padding: 0.25rem 0.55rem;
		min-width: 2.05rem;
		border: 1px solid var(--border-2);
		background: linear-gradient(180deg, color-mix(in srgb, var(--paper-white) 4.5%, transparent), color-mix(in srgb, var(--paper-white) 1%, transparent)), var(--panel-2);
		color: var(--text);
		font-family: var(--font-mono);
		font-size: 0.875rem;
		line-height: 1.2;
		cursor: pointer;
		transition: border-color 0.14s, color 0.14s, transform 0.14s, background-color 0.14s;
	}

	.sound-toggle {
		display: inline-grid;
		place-items: center;
		min-width: 2.05rem;
		padding: 0.25rem 0.5rem;
		border: 1px solid var(--border-2);
		background: var(--panel-2);
		color: var(--text);
		cursor: pointer;
	}

	.sound-toggle:hover {
		border-color: color-mix(in srgb, var(--accent) 50%, transparent);
		color: var(--accent);
	}

	.sound-toggle[aria-pressed='true'] {
		color: var(--muter);
	}

	@media (max-width: 900px) {
		.sound-toggle {
			display: none;
		}
	}

	.theme-toggle:hover {
		border-color: color-mix(in srgb, var(--accent) 50%, transparent);
		color: var(--accent);
	}

	.theme-toggle:active {
		transform: translateY(1px);
	}

	.theme-toggle__icon {
		display: block;
		opacity: 0.9;
	}

	/* Sun in dark mode ("switch to light"), moon in light mode. Driven by the attribute the blocking
	   theme script sets, so it is correct in the first paint rather than after hydration. */
	.theme-toggle__icon--moon {
		display: none;
	}

	:global([data-theme='light']) .theme-toggle__icon--sun {
		display: none;
	}

	:global([data-theme='light']) .theme-toggle__icon--moon {
		display: block;
	}

	@media (max-width: 979px) {
		.theme-toggle {
			padding: 0.25rem 0.5rem;
			min-width: 1.95rem;
		}
	}

	.site-header__inner--with-title {
		justify-content: space-between;
	}

	.site-header__title {
		position: relative;
		z-index: 2;
		color: var(--accent);
		font-family: var(--font-mono);
		font-size: clamp(1rem, 1.5vw, 1.15rem);
		font-weight: 600;
		line-height: 1.2;
		min-width: 0;
		text-decoration: none;
		transition: color 0.18s;
	}

	.site-header__title:hover,
	.site-header__title:focus-visible {
		color: var(--text);
	}

	.site-header__menu {
		font: inherit;
		color: var(--text);
		cursor: pointer;
		background: none;
		border: none;
		padding: 0.25rem 0;
		font-family: var(--font-mono);
		line-height: 1.2;
		text-decoration: none;
		display: none;
		border-radius: 0;
	}

	.site-nav {
		display: block;
		position: relative;
		z-index: 2;
	}

	.site-nav ul {
		display: flex;
		align-items: center;
		gap: 1.2rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.site-nav a {
		color: var(--text);
		padding: 0.2rem 0;
		font-family: var(--font-mono);
		font-size: 0.875rem;
		line-height: 1.4;
		text-decoration: none;
		transition: color 0.18s;
		display: inline-block;
		position: relative;
	}

	.site-nav a::after {
		content: '';
		opacity: 0;
		pointer-events: none;
		background: currentColor;
		height: 1px;
		transition: opacity 0.18s, transform 0.18s;
		position: absolute;
		bottom: -0.1rem;
		left: 0;
		right: 0;
		transform: translateY(3px);
	}

	.site-nav a:hover,
	.site-nav a:focus-visible {
		color: var(--accent);
	}

	.site-nav a:hover::after,
	.site-nav a:focus-visible::after {
		opacity: 0.85;
		transform: translateY(0);
	}

	/* Menu-only terminal entry: hidden until the header trigger goes away (see the `max-width: 900px`
	   block further down), and styled to sit in the same rhythm as the links above it. */
	.site-nav__compact-only {
		display: none;
	}

	.site-nav__action {
		appearance: none;
		border: 0;
		background: none;
		padding: 0.2rem 0;
		color: var(--accent);
		font-family: var(--font-mono);
		font-size: 0.875rem;
		line-height: 1.4;
		cursor: pointer;
		text-align: left;
	}

	.site-nav__action:hover,
	.site-nav__action:focus-visible {
		color: var(--text);
	}

	/* Must come after the `display: none` above — a media query adds no specificity, so source order
	   is what decides. Same breakpoint as the `.terminal-tool { display: none }` block earlier, so
	   exactly one of the two controls exists at any width. */
	@media (max-width: 900px) {
		.site-nav__compact-only {
			display: block;
		}

		.site-nav__action {
			width: 100%;
			padding: 0.45rem 0;
			display: block;
		}
	}

	/*
	 * Compact / mobile. Was `.site-header--compact <descendant>`, with the class toggled from a
	 * `resize` listener — so the desktop nav painted first on every phone load and collapsed on
	 * hydration. The breakpoint (979px) is the same number the old `window.innerWidth < 980` check
	 * used, so the layout is unchanged; it just no longer waits for JavaScript to be right.
	 */
	@media (max-width: 979px) {
		.site-header__menu {
			display: inline-block;
			position: relative;
			z-index: 3;
			flex-shrink: 0;
		}

		.site-header__title {
			max-width: clamp(8.5rem, 42vw, 13rem);
			overflow: hidden;
			text-overflow: ellipsis;
			white-space: nowrap;
		}

		.site-header__tools {
			margin-left: auto;
			gap: 0.35rem;
		}

		.site-nav {
			/* Compact mode is phones, where the backdrop behind this panel is no longer blurred either —
			   a frosted dropdown over a flat scrim looked like two different design languages. Solid
			   `--panel` also means the links behind it can't bleed through and hurt legibility. */
			background: var(--panel);
			border: 1px solid var(--border);
			min-width: 10rem;
			display: none;
			position: absolute;
			top: calc(100% + 0.25rem);
			right: clamp(1.25rem, 4vw, 3rem);
			z-index: 10;
		}

		.site-nav--open {
			display: block;
		}

		.site-nav ul {
			flex-direction: column;
			align-items: flex-start;
			gap: 0;
			padding: 0.5rem 0.9rem;
		}

		.site-nav li {
			width: 100%;
		}

		.site-nav a {
			width: 100%;
			padding: 0.45rem 0;
			display: block;
		}
	}

	/* Belt and braces: above the compact breakpoint the menu button is hidden, so an open dropdown
	   could otherwise be stranded with no dismiss control if JS hasn't run yet. */
	@media (min-width: 980px) {
		.nav-backdrop {
			display: none;
		}
	}

	@media (max-width: 1199px) and (min-width: 980px) {
		.site-header__inner {
			flex-wrap: wrap;
			row-gap: 0.45rem;
		}

		.site-header__tools {
			order: 2;
			margin-left: auto;
		}

		.site-nav {
			order: 3;
			width: 100%;
		}

		.site-nav ul {
			justify-content: flex-end;
			flex-wrap: wrap;
			gap: 0.8rem 1rem;
		}
	}

	@media (max-width: 640px) {
		.site-header__inner {
			padding: 0.6rem 1rem;
		}

		.site-header__title {
			font-size: 0.875rem;
		}

		/* All three header controls are the same 2.75rem (44px) tall box, so the bar reads as one row
		   of buttons rather than a wide box, a narrow box and a bare word. */
		.theme-toggle {
			width: 2.75rem;
			height: 2.75rem;
			padding: 0;
		}

		.site-header__menu {
			display: inline-flex;
			align-items: center;
			gap: 0.45rem;
			height: 2.75rem;
			padding: 0 0.75rem;
			border: 1px solid var(--border-2);
			background: var(--panel-2);
			font-size: 0.875rem;
		}

		.site-header__menu[aria-expanded='true'] {
			border-color: color-mix(in srgb, var(--accent) 50%, transparent);
			color: var(--accent);
		}

		/* Full-width sheet under the header instead of a small floating box: bigger tap targets,
		   and it no longer half-covers the hero text it is drawn over. */
		.site-nav {
			top: calc(100% + 1px);
			left: 0;
			right: 0;
			min-width: 0;
			border-left: 0;
			border-right: 0;
			box-shadow: 0 18px 40px color-mix(in srgb, var(--ink-black) 45%, transparent);
		}

		.site-nav ul {
			padding: 0.35rem 0;
		}

		.site-nav li + li {
			border-top: 1px solid var(--border-2);
		}

		.site-nav a,
		.site-nav__action {
			padding: 0.9rem 1.25rem;
			font-size: 1rem;
		}

		.site-nav a::after {
			display: none;
		}

		.site-nav a[aria-current='page'] {
			color: var(--accent);
			background: color-mix(in srgb, var(--accent) 6%, transparent);
			box-shadow: inset 2px 0 0 var(--accent);
		}

		.site-nav__action::before {
			content: '>_ ';
			opacity: 0.7;
		}

		.site-nav__action--sound::before {
			content: '♪ ';
		}
	}

</style>
