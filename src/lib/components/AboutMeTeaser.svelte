<script lang="ts">
	import { onMount } from 'svelte';
	import FunSection from '$lib/components/FunSection.svelte';
	import { aboutPhotos } from '$lib/data/about-photos';
	import { spotifyFavorites } from '$lib/data/spotify-favorites';
	import { burstCounter, discover, prefersReducedMotion } from '$lib/utils/secrets.svelte';
	import { playSound } from '$lib/utils/sound';

	/**
	 * Was 1500 ms. Each tick downloads a full-size photo (23 files, 105-397 KB, ~200 KB average)
	 * into a 44-76 px thumbnail, so the old cadence burned roughly 8 MB per minute of cellular data
	 * for as long as the home page stayed open. 4 s is still lively at this size and cuts that by
	 * nearly two thirds before the visibility and connection gates below take their share.
	 */
	const PHOTO_ROTATION_INTERVAL_MS = 4000;
	const PHOTO_FADE_DURATION_MS = 250;
	const PORTRAIT_FADE_DURATION_MS = 160;
	const portraitPhotos = [
		{
			src: '/about/IMG_7164.jpg',
			alt: 'Portrait of Mario Belmonte in a blue suit and tie',
			style: ''
		},
		{
			src: '/about/IMG_7163.jpg',
			alt: 'Portrait of Mario Belmonte in a blue suit and tie',
			style: 'object-position: 50% 5%;'
		}
	] as const;

	let teaserPhoto = $state(aboutPhotos[0]);
	let isPhotoVisible = $state(false);
	let portraitIndex = $state(0);
	let isPortraitFading = $state(false);
	let thumbEl = $state<HTMLImageElement | undefined>(undefined);
	const portraitPhoto = $derived(portraitPhotos[portraitIndex]);

	type NetworkInformation = { saveData?: boolean; effectiveType?: string };

	/**
	 * A decorative thumbnail is not worth metered data or an ignored motion preference. Rotation is
	 * also gated on visibility below — the old interval ran forever regardless of whether the
	 * element was anywhere near the viewport, and on the home page the component never unmounts.
	 */
	function rotationAllowed(): boolean {
		const connection = (navigator as Navigator & { connection?: NetworkInformation }).connection;
		if (connection?.saveData === true) return false;
		if (/(^|-)(2g|3g)$/.test(connection?.effectiveType ?? '')) return false;
		return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	}

	function getNextTeaserPhoto() {
		if (aboutPhotos.length <= 1) {
			return aboutPhotos[0];
		}

		const availablePhotos = aboutPhotos.filter((photo) => photo.src !== teaserPhoto.src);

		return availablePhotos[Math.floor(Math.random() * availablePhotos.length)];
	}

	function preloadPhoto(src: string): Promise<void> {
		return new Promise((resolve) => {
			const image = new Image();

			image.onload = () => resolve();
			image.onerror = () => resolve();
			image.src = src;
		});
	}

	/**
	 * Hover/focus on the photos card pauses the 4 s rotation (WCAG 2.2.2): someone pointing at, or
	 * tabbed onto, the thumbnail is looking at it, and it changed under them indefinitely.
	 */
	let rotationHeld = $state(false);

	/** Held so unmount can clear it; it used to fire into a destroyed component. */
	let portraitTimer: ReturnType<typeof setTimeout> | undefined;

	/**
	 * Secret: six fast taps on the portrait and the "camera" goes off — one soft flash and a caption.
	 * A single fade, never a repeating flash, so it stays well clear of photosensitivity limits.
	 */
	const portraitTaps = burstCounter(6, 3000);
	let flashKey = $state(0);
	let cheese = $state(false);
	let cheeseTimer: ReturnType<typeof setTimeout> | undefined;

	function onPortraitClick() {
		if (portraitTaps.hit()) {
			if (!prefersReducedMotion()) flashKey++;
			cheese = true;
			clearTimeout(cheeseTimer);
			cheeseTimer = setTimeout(() => (cheese = false), 2600);
			playSound('ui-click', 1);
			discover('portrait');
		}
		togglePortrait();
	}

	function togglePortrait() {
		if (isPortraitFading) return;

		isPortraitFading = true;

		portraitTimer = setTimeout(() => {
			portraitIndex = 1 - portraitIndex;
			isPortraitFading = false;
			portraitTimer = undefined;
		}, PORTRAIT_FADE_DURATION_MS);
	}

	onMount(() => {
		let isMounted = true;
		let transitioning = false;
		let fadeTimeout: ReturnType<typeof setTimeout> | undefined;
		let revealTimeout: ReturnType<typeof setTimeout> | undefined;

		// Show initial photo after mount
		isPhotoVisible = true;

		const rotatePhoto = async () => {
			if (transitioning || rotationHeld) return;

			const nextPhoto = getNextTeaserPhoto();

			if (nextPhoto.src === teaserPhoto.src) return;

			transitioning = true;
			await preloadPhoto(nextPhoto.src);

			if (!isMounted) return;

			isPhotoVisible = false;

			fadeTimeout = setTimeout(() => {
				if (!isMounted) return;

				teaserPhoto = nextPhoto;
				fadeTimeout = undefined;

				// Small delay to ensure DOM update completes before revealing
				revealTimeout = setTimeout(() => {
					if (!isMounted) return;

					isPhotoVisible = true;
					transitioning = false;
					revealTimeout = undefined;
				}, 50); // Increased from 0 to 50ms to prevent flicker
			}, PHOTO_FADE_DURATION_MS);
		};

		let rotationInterval: ReturnType<typeof setInterval> | undefined;

		function startRotation() {
			if (rotationInterval !== undefined) return;
			rotationInterval = setInterval(() => void rotatePhoto(), PHOTO_ROTATION_INTERVAL_MS);
		}

		function stopRotation() {
			if (rotationInterval === undefined) return;
			clearInterval(rotationInterval);
			rotationInterval = undefined;
		}

		let observer: IntersectionObserver | undefined;

		if (thumbEl && rotationAllowed()) {
			observer = new IntersectionObserver(
				(entries) => {
					if (entries[0]?.isIntersecting) startRotation();
					else stopRotation();
				},
				{ threshold: 0 }
			);
			observer.observe(thumbEl);
		}

		return () => {
			isMounted = false;
			observer?.disconnect();
			stopRotation();
			clearTimeout(fadeTimeout);
			clearTimeout(revealTimeout);
			clearTimeout(portraitTimer);
		};
	});
</script>

<section id="about-me" aria-label="About me" class="section">
	<div class="shell">
		<div class="termbar">
			<h2 class="termbar__title">about me</h2>
		</div>

		<div class="bio-row">
			<!--
				A real `<button>`, not a bare `<img onpointerenter>`. The swap used to be reachable only
				by hovering a mouse: keyboard users had no way to trigger it at all, and on a touchscreen
				`pointerenter` fires on the tap that precedes a scroll, so the portrait changed out from
				under anyone who so much as brushed it while reading.

				Hover is kept as a mouse-only nicety (the `pointerType` gate) because it is the
				interaction the card was designed around; click/Enter/Space now do the same thing
				deliberately. The `aria-label` names the action rather than letting the button inherit
				the image's alt, which describes the photo instead of what pressing it does.
			-->
			<button
				type="button"
				class="portrait-card"
				aria-label="Show a different portrait of Mario Belmonte"
				onclick={onPortraitClick}
				onpointerenter={(event) => {
					if (event.pointerType === 'mouse') togglePortrait();
				}}
			>
				<img
					class={['portrait', isPortraitFading && 'portrait--fading']}
					src={portraitPhoto.src}
					alt={portraitPhoto.alt}
					loading="lazy"
					decoding="async"
					style={portraitPhoto.style}
				/>
				{#if flashKey > 0}
					{#key flashKey}<span class="portrait__flash" aria-hidden="true"></span>{/key}
				{/if}
				{#if cheese}
					<span class="portrait__caption" aria-hidden="true">📸 ok ok, that's enough photos</span>
				{/if}
			</button>

			<div class="card card--bio">
				<div class="card__inner">
					<h3 class="bio-heading">Mario Belmonte</h3>
					<p class="excerpt">
						<span class="highlight">Carnegie Mellon</span> <span class="highlight">Electrical and Computer Engineering</span> graduate, now an <span class="highlight">Associate Consultant at IBM</span> with a focus on <span class="highlight">Software Engineering</span>. Experienced in building complex systems from the ground up ranging from FPGA-based game development in SystemVerilog to <span class="highlight">full-stack</span> logic design.
					</p>
					<p class="excerpt">
						I enjoy solving algorithmic challenges and building scalable software that bridges the gap between low-level hardware and high-level applications. My background in digital design and embedded systems has given me a deep understanding of memory management, concurrency, and performance optimization. Passionate about systems programming, backend development, and building software that demands a high degree of technical precision.
					</p>
				</div>
			</div>
		</div>

		<div class="about-lower">
			<div class="fun-wrap">
				<FunSection embedded />
			</div>

			<div class="side-grid">
				<a class="card card--rhythm" href="/rhythm-games">
					<div class="card__inner card__inner--media">
						<div class="media-copy">
							<div class="title-row">
								<h3 class="title">rhythm games</h3>
								<!-- `→`, not `↗`. Every other arrow of this kind in the codebase sits on a
								     `target="_blank"` link, so `↗` reads as "leaves the site / opens a new
								     tab" here too - but `/rhythm-games` is an in-app route in the same tab. -->
								<div class="cta">videos →</div>
							</div>
							<p class="excerpt">A few clips from my favorite rhythm games.</p>
						</div>

						<!--
							The file behind this path was 750px wide while `.rhythm-icon` caps at 160px -
							a 4.7x oversample costing 161,030 B on the home page. It has been downscaled
							in place to 320px (2x the largest box it is ever painted into, so still crisp
							on a retina phone) for 44,477 B: a 116 KB saving with no visible difference.
							Regenerate with `scripts/resize-image.ps1`; git holds the original.

							Deliberately *not* swapped for the `rhythm-arrows.svg` sitting beside it,
							despite that file being 719 B: the two are not the same drawing. The PNG is
							five colour LED arrow pads; the SVG is a flat blue four-arrow line sketch.
							Trading one for the other is a visual downgrade, not an optimisation.

							`width`/`height` give the intrinsic ratio before the bytes arrive, so the
							card does not reflow when a lazy image resolves. CSS still sizes it.
						-->
						<img
							class="rhythm-icon"
							src="/icons/rhythm-arrows.png"
							alt="Rhythm game arrow symbols"
							width="320"
							height="61"
							loading="lazy"
							decoding="async"
						/>
					</div>
				</a>

				<a
					class="card card--photos"
					href="/about"
					onpointerenter={() => (rotationHeld = true)}
					onpointerleave={() => (rotationHeld = false)}
					onfocus={() => (rotationHeld = true)}
					onblur={() => (rotationHeld = false)}
				>
					<div class="card__inner card__inner--media">
						<div class="media-copy">
							<div class="title-row">
								<h3 class="title">photos</h3>
								<div class="cta">gallery →</div>
							</div>
							<p class="excerpt">
								A look into my life outside the keyboard. Friends, family, the moments that matter.
							</p>
						</div>

						<img
							class={['photo-thumbnail', !isPhotoVisible && 'photo-thumbnail--hidden']}
							src={teaserPhoto.src}
							alt="Gallery preview from Mario's life"
							bind:this={thumbEl}
							loading="lazy"
							decoding="async"
							style={`object-position: ${teaserPhoto.position ?? '50% 50%'}`}
						/>
					</div>
				</a>

				<div class="card card--spotify" role="group" aria-label="Spotify favorites">
					<div class="card__inner">
						<div class="title-row">
							<h3 class="title">spotify</h3>
						</div>

						<div class="spotify-grid">
							<a
								class="spotify-tile spotify-tile--compact"
								href={spotifyFavorites.artist.href}
								target="_blank"
								rel="noopener noreferrer"
								aria-label={`Open ${spotifyFavorites.artist.label} on Spotify`}
							>
								<img
									class="spotify-shape spotify-shape--circle"
									src={spotifyFavorites.artist.image}
									alt={`${spotifyFavorites.artist.label} artist image`}
									loading="lazy"
								/>
								<div class="spotify-tile__meta">
									<div class="spotify-tile__label">{spotifyFavorites.artist.label}</div>
									<div class="spotify-tile__sub">{spotifyFavorites.artist.subtitle}</div>
								</div>
							</a>

							<a
								class="spotify-tile spotify-tile--compact"
								href={spotifyFavorites.album.href}
								target="_blank"
								rel="noopener noreferrer"
								aria-label={`Open ${spotifyFavorites.album.label} on Spotify`}
							>
								<img
									class="spotify-shape spotify-shape--square"
									src={spotifyFavorites.album.image}
									alt={`${spotifyFavorites.album.label} album cover`}
									loading="lazy"
								/>
								<div class="spotify-tile__meta">
									<div class="spotify-tile__label">{spotifyFavorites.album.label}</div>
									<div class="spotify-tile__sub">{spotifyFavorites.album.subtitle}</div>
								</div>
							</a>

							<a
								class="spotify-tile spotify-tile--track"
								href={spotifyFavorites.track.href}
								target="_blank"
								rel="noopener noreferrer"
								aria-label={`Open ${spotifyFavorites.track.label} on Spotify`}
							>
								<img
									class="spotify-shape spotify-shape--square"
									src={spotifyFavorites.track.image}
									alt={`${spotifyFavorites.track.label} cover art`}
									loading="lazy"
								/>
								<div class="spotify-tile__meta">
									<div class="spotify-tile__label">{spotifyFavorites.track.label}</div>
									<div class="spotify-tile__sub">{spotifyFavorites.track.subtitle}</div>
								</div>
							</a>
						</div>
					</div>
				</div>
			</div>
		</div>
	</div>
</section>

<style>
	.section {
		position: relative;
		z-index: 1;
		padding-top: clamp(1rem, 2vw, 1.5rem);
		padding-bottom: clamp(2.5rem, 5vw, 4rem);
	}

	.shell {
		max-width: var(--page-max);
		margin: 0 auto;
		padding: 0 clamp(1.25rem, 4vw, 3rem);
	}

	.termbar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.85rem;
		padding: 0 0 0.75rem;
		border-bottom: 1px solid var(--border-2);
		margin-bottom: 0.9rem;
	}

	.termbar__title {
		margin: 0;
		font-size: 0.9375rem;
		letter-spacing: 0.02em;
		color: color-mix(in srgb, var(--text) 90%, transparent);
		font-weight: 600;
		font-family: var(--font-mono);
		text-transform: lowercase;
	}

	.bio-row {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1rem;
		align-items: stretch;
	}

	.about-lower {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1rem;
		align-items: start;
	}

	.fun-wrap {
		margin: 1rem 0 0;
		width: 100%;
		max-width: 29rem;
		justify-self: start;
		display: flex;
		flex-direction: column;
	}

	.side-grid {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1rem;
		margin-top: 1rem;
	}

	@media (min-width: 720px) {
		.bio-row {
			grid-template-columns: minmax(220px, 300px) minmax(0, 1fr);
			gap: 1.25rem;
		}

		.about-lower {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 1rem;
			align-items: stretch;
		}

		.fun-wrap {
			max-width: none;
			display: flex;
			flex-direction: column;
		}

		.side-grid {
			display: flex;
			flex-direction: column;
			gap: 1rem;
		}

		/* The column is stretched to the height of the fun-facts column beside it; the three cards
		   share that height, so both columns end on the same line. */
		.side-grid > .card {
			flex: 1 1 auto;
			display: flex;
			flex-direction: column;
		}

		.side-grid > .card > .card__inner {
			flex: 1;
			align-content: center;
		}
	}

	@media (min-width: 1200px) {
		.about-lower {
			grid-template-columns: minmax(0, 29rem) minmax(0, 1fr);
		}

		.fun-wrap {
			max-width: 29rem;
		}
	}


	.card {
		display: block;
		grid-column: 1 / -1;
		width: 100%;
		text-decoration: none;
		border: 1px solid var(--border);
		background: linear-gradient(180deg, color-mix(in srgb, var(--paper-white) 3%, transparent), transparent 52%), var(--panel);
		box-shadow: var(--shadow);
		transition: border-color 0.16s ease;
	}

	.card:hover {
		border-color: color-mix(in srgb, #dee8ff 22%, transparent);
	}

	.card--bio:hover {
		transform: none;
		border-color: var(--border);
	}

	.card--bio {
		grid-column: auto;
	}

	.card--bio .excerpt {
		max-width: none;
	}

	/* Now a `<button>` (see the markup for why), so it needs the UA button resets it did not need as a
	   `<div>`. `display: block` in particular: a button defaults to an inline-level box with baseline
	   alignment, which would leave a descender gap under the portrait inside `.bio-row`'s grid. */
	.portrait-card {
		appearance: none;
		display: block;
		padding: 0;
		font: inherit;
		text-align: inherit;
		cursor: pointer;
		border: 1px solid var(--border);
		background: linear-gradient(180deg, color-mix(in srgb, var(--paper-white) 3%, transparent), transparent 52%), var(--panel);
		box-shadow: var(--shadow);
		overflow: hidden;
	}

	.portrait {
		display: block;
		width: 100%;
		height: 100%;
		aspect-ratio: 4 / 5;
		object-fit: cover;
		opacity: 1;
		transition: opacity 0.16s ease;
	}

	.portrait--fading {
		opacity: 0;
	}

	.card__inner {
		padding: 1.1rem 1.25rem;
		display: grid;
		gap: 0.6rem;
	}

	.card__inner--media {
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: center;
		column-gap: 1.5rem;
	}

	.media-copy {
		display: grid;
		gap: 0.6rem;
		min-width: 0;
	}

	.photo-thumbnail {
		width: clamp(44px, 5.2vw, 76px);
		height: clamp(31px, 3.7vw, 54px);
		justify-self: end;
		align-self: center;
		object-fit: cover;
		object-position: 50% 50%;
		border: 1px solid color-mix(in srgb, var(--accent) 24%, transparent);
		border-radius: 10px;
		background: color-mix(in srgb, var(--panel) 82%, var(--bg) 18%);
		box-shadow: 0 10px 22px color-mix(in srgb, var(--ink-black) 30%, transparent);
		opacity: 1;
		transition: opacity 0.25s ease;
	}

	.photo-thumbnail--hidden {
		opacity: 0;
	}

	.rhythm-icon {
		width: clamp(82px, 14vw, 160px);
		height: auto;
		justify-self: end;
		align-self: center;
		filter: drop-shadow(0 8px 18px color-mix(in srgb, var(--ink-black) 26%, transparent));
	}

	.title {
		margin: 0;
		font-family: var(--font-mono);
		font-size: 0.9375rem;
		letter-spacing: 0;
		line-height: 1.1;
		color: var(--text);
		font-weight: 600;
	}

	.bio-heading {
		margin: 0;
		font-size: clamp(1.25rem, 2.5vw, 1.7rem);
		line-height: 1.2;
		letter-spacing: 0.01em;
		/* Was a hardcoded `var(--paper-white)` with no light-mode override, i.e. white text on a light panel —
		   the name was effectively invisible with the theme toggled. `--text` is near-white in dark
		   mode, so this is a no-op there and a fix in light mode. */
		color: var(--text);
		margin-bottom: 0.95rem;
	}

	.title-row {
		display: flex;
		align-items: baseline;
		justify-content: flex-start;
		gap: 0.55rem;
	}

	.title-row .cta {
		margin-top: 0;
	}

	.excerpt {
		margin: 0;
		/* `0.88rem` = the 14.08px this used to hardcode, but it now scales with the user's root font
		   size instead of pinning body copy to one pixel value. */
		font-size: 0.9375rem;
		color: var(--muted);
		line-height: 1.65;
		max-width: 95ch;
	}

	.cta {
		font-family: var(--font-mono);
		font-size: 0.9375rem;
		font-weight: 400;
		color: var(--accent-text);
		margin-top: 0;
		line-height: 1.1;
	}

	.spotify-grid {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.55rem;
	}

	.card--spotify .card__inner {
		padding: 0.9rem 1rem;
		gap: 0.9rem;
		height: 100%;
		align-content: start;
	}

	.spotify-tile {
		display: grid;
		grid-template-columns: 40px minmax(0, 1fr);
		align-items: center;
		gap: 0.65rem;
		padding: 0.55rem 0.7rem;
		border: 1px solid var(--border-2);
		background: color-mix(in srgb, var(--panel) 72%, var(--bg) 28%);
		text-decoration: none;
		color: inherit;
		min-width: 0;
	}

	.spotify-tile--compact {
		justify-self: start;
	}

	.spotify-tile:hover {
		border-color: var(--border);
	}

	.spotify-shape {
		width: 40px;
		height: 40px;
		display: block;
		object-fit: cover;
		border: 1px solid color-mix(in srgb, var(--accent) 22%, transparent);
		background: color-mix(in srgb, var(--panel) 82%, var(--bg) 18%);
	}

	.spotify-shape--circle {
		border-radius: 999px;
	}

	.spotify-shape--square {
		border-radius: 10px;
	}

	.spotify-tile__meta {
		min-width: 0;
	}

	.spotify-tile__label {
		font-family: var(--font-mono);
		font-size: 0.9375rem;
		color: var(--text);
		line-height: 1.2;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.spotify-tile__sub {
		font-family: var(--font-mono);
		font-size: 0.8125rem;
		color: var(--muted);
		line-height: 1.2;
	}

	@media (min-width: 900px) {
		.card--spotify {
			min-height: calc(8rem);
		}

		.spotify-grid {
			grid-template-columns: max-content max-content minmax(0, 1fr);
		}

		.spotify-tile--compact {
			width: fit-content;
			max-width: 100%;
		}
	}

	.highlight {
		color: var(--accent-text);
	}

	@media (max-width: 640px) {
		.section {
			padding-bottom: 2.2rem;
		}

		.shell {
			padding: 0 clamp(0.85rem, 3.5vw, 1.1rem);
		}

		.bio-row {
			gap: 0.85rem;
		}

		.about-lower,
		.side-grid {
			gap: 0.85rem;
		}

		.portrait-card {
			max-width: 240px;
			width: 100%;
			justify-self: center;
		}

		.card__inner {
			padding: 0.95rem 1rem;
		}

		.card__inner--media {
			grid-template-columns: minmax(0, 1fr);
			row-gap: 0.7rem;
		}

		.title-row {
			flex-wrap: wrap;
			gap: 0.4rem 0.65rem;
		}

		/* One tile per row: in two columns at phone width the artist name truncated to "Mustard S…". */
		.spotify-grid {
			grid-template-columns: minmax(0, 1fr);
		}

		.spotify-tile--compact {
			justify-self: stretch;
			width: auto;
		}

		/* A full-width banner rather than an 88px stamp: it is the only preview of the gallery. */
		.photo-thumbnail {
			justify-self: stretch;
			width: 100%;
			height: auto;
			aspect-ratio: 16 / 9;
			border-radius: 0;
		}

		.rhythm-icon {
			width: clamp(82px, 40vw, 140px);
			justify-self: center;
		}
	}

	/* The black drop-shadows that lift these off the dark panel read as grey smudges on white. */
	:global([data-theme='light']) .rhythm-icon {
		filter: drop-shadow(0 2px 4px color-mix(in srgb, #14211f 14%, transparent));
	}

	:global([data-theme='light']) .photo-thumbnail {
		border-color: var(--border);
		box-shadow: var(--shadow-sm);
	}

	.portrait-card {
		position: relative;
	}

	.portrait__flash {
		position: absolute;
		inset: 0;
		background: var(--paper-white);
		pointer-events: none;
		animation: portrait-flash 0.7s ease-out forwards;
	}

	@keyframes portrait-flash {
		from {
			opacity: 0.9;
		}
		to {
			opacity: 0;
		}
	}

	.portrait__caption {
		position: absolute;
		left: 0.5rem;
		right: 0.5rem;
		bottom: 0.5rem;
		padding: 0.4rem 0.55rem;
		background: color-mix(in srgb, var(--bg) 88%, transparent);
		border: 1px solid var(--border);
		color: var(--text);
		font-family: var(--font-mono);
		font-size: 0.8125rem;
		text-align: center;
		pointer-events: none;
		animation: caption-in 0.25s ease-out;
	}

	@keyframes caption-in {
		from {
			opacity: 0;
			transform: translateY(6px);
		}
	}
</style>

