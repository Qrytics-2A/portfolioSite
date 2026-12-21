<script lang="ts">
	import { profile } from '$lib/data/profile';
	import { prefersReducedMotion } from '$lib/utils/secrets.svelte';
	import { headRest } from '$lib/data/headRest';
	import { createSpin, frameIndexForAngle } from '$lib/utils/spin';

	// The head is a set of real ASCII frames cut from a video of it turning a full circle. The
	// facing-the-viewer frame is inlined (so it renders on the server and on first paint); the rest
	// loads after mount. It turns slowly by itself, can be dragged around, and keeps spinning with
	// momentum when let go, easing back down to the slow turn.
	let portrait = $state(headRest);
	let portraitEl = $state<HTMLElement | undefined>(undefined);
	let paused = $state(false);
	let savedAngle = 0;
	let grabbing = $state(false);

	$effect(() => {
		const el = portraitEl;
		if (!el) return;

		const reduced = prefersReducedMotion() || paused;
		const spin = createSpin({ idleSpeed: reduced ? 0 : 0.26 }, savedAngle);
		let frames: string[] = [];
		let order: number[] = [];
		let steps = 1;
		// Not `portrait`: reading that state here would make this effect depend on what it writes, and
		// every frame change would tear it down and reset the head.
		let shown = headRest;
		let raf = 0;
		let last = 0;
		let dead = false;
		let visible = true;

		const show = () => {
			if (!frames.length) return;
			const next = frames[order[frameIndexForAngle(spin.angle, steps)]];
			if (next !== shown) {
				shown = next;
				portrait = next;
			}
		};

		const tick = (now: number) => {
			raf = 0;
			const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
			last = now;
			spin.step(dt);
			show();
			if (!dead && visible && !reduced) raf = requestAnimationFrame(tick);
		};
		const start = () => {
			if (!raf && frames.length) {
				last = 0;
				raf = requestAnimationFrame(tick);
			}
		};

		const onDown = (e: PointerEvent) => {
			if (!frames.length || (e.pointerType === 'mouse' && e.button !== 0)) return;
			el.setPointerCapture(e.pointerId);
			grabbing = true;
			spin.grab(e.clientX, e.timeStamp / 1000);
			start();
		};
		const onMove = (e: PointerEvent) => {
			if (!spin.dragging) return;
			spin.drag(e.clientX, e.timeStamp / 1000);
			show();
		};
		const onUp = (e: PointerEvent) => {
			if (!spin.dragging) return;
			grabbing = false;
			spin.release(e.timeStamp / 1000);
			if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
		};

		// No point animating while it's scrolled out of view.
		const io = new IntersectionObserver(([entry]) => {
			visible = entry.isIntersecting;
			if (visible) start();
		});
		io.observe(el);

		import('$lib/data/headSpin').then(({ spinFrames, spinOrder, SPIN_STEPS }) => {
			if (dead) return;
			frames = spinFrames;
			order = spinOrder;
			steps = SPIN_STEPS;
			start();
		});

		el.addEventListener('pointerdown', onDown);
		el.addEventListener('pointermove', onMove);
		el.addEventListener('pointerup', onUp);
		el.addEventListener('pointercancel', onUp);
		return () => {
			savedAngle = spin.angle;
			dead = true;
			io.disconnect();
			el.removeEventListener('pointerdown', onDown);
			el.removeEventListener('pointermove', onMove);
			el.removeEventListener('pointerup', onUp);
			el.removeEventListener('pointercancel', onUp);
			cancelAnimationFrame(raf);
		};
	});

</script>

<section id="about-me" class="shell intro">
	<div>
		<p class="discipline">{profile.tagline}</p>
		<h1>Mario A.<br/>Belmonte</h1>
		<p class="bio">I build embedded systems and the software that runs them. I studied ECE at Carnegie Mellon and now work as an associate consultant at IBM.</p>
		<div class="contact">
			<a href="mailto:{profile.email}">Email me ↗</a>
			<a href={profile.github}>GitHub ↗</a>
			<a href={profile.linkedin}>LinkedIn ↗</a>
		</div>
	</div>
	<figure>
		<div class="portrait" class:grabbing role="img" aria-label="Rotating ASCII portrait of Mario Belmonte" bind:this={portraitEl}>{portrait}</div>
		<figcaption>Drag to rotate <button onclick={() => paused = !paused}>{paused ? 'Resume' : 'Pause'}</button></figcaption>
	</figure>
</section>

<style>
	.intro { display:grid; grid-template-columns:1.25fr 1fr; gap:4%; align-items:center; padding-block:clamp(2.5rem,5vw,5rem); }
	.discipline, figcaption { font:500 .78rem var(--font-mono); color:var(--accent); }
	.discipline { text-transform:uppercase; letter-spacing:.08em; }
	h1 { font-size:clamp(4rem,8.25vw,7.4rem); line-height:.93; font-weight:600; letter-spacing:-.06em; margin:1.25rem 0 1.6rem; }
	.bio { max-width:27em; font-size:clamp(1.08rem,1.6vw,1.32rem); line-height:1.5; color:var(--muted); }
	.contact { display:flex; flex-wrap:wrap; gap:1.4rem; margin-top:1.7rem; }
	a, button { font:500 1rem var(--font-text); color:var(--text); text-decoration:underline; text-decoration-color:var(--border); text-underline-offset:.35em; }
	a:hover,button:hover { color:var(--accent); text-decoration-color:currentColor; }
	figure { margin:0; min-width:0; container-type:inline-size; }
	.portrait { white-space:pre; font:600 1.36cqw/1.05 var(--font-mono); letter-spacing:.22em; color:var(--accent); cursor:grab; touch-action:pan-y; user-select:none; -webkit-user-select:none; mask-image:linear-gradient(black 88%, transparent); }
	.grabbing { cursor:grabbing; }
	figcaption { display:flex; align-items:center; justify-content:center; color:var(--muter); gap:1rem; font-size:.72rem; }
	button { background:none; border:none; padding:.6rem; font:inherit; cursor:pointer; }
	@media(prefers-reduced-motion:reduce) { button {display:none} }
	@media(max-width:700px) {
		.intro { grid-template-columns:1fr; gap:1.4rem; padding-block:2rem 1.5rem; }
		figure { width:min(85%,20rem); margin:auto; }
		h1 { font-size:clamp(3.7rem,16vw,5rem); margin:1rem 0; }
		.discipline { font-size:.69rem; }
		.contact { margin-top:1rem; }
	}
</style>
