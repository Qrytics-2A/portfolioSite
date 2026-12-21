<script lang="ts">
	import { base } from '$app/paths';
	import { page } from '$app/state';
	import { setLocalItem } from '$lib/utils/safeStorage';
	const links = ['Projects', 'About', 'Résumé'];
	function toggle() {
		const el = document.documentElement;
		const theme = el.dataset.theme === 'dark' ? 'light' : 'dark';
		el.dataset.theme = theme;
		el.style.colorScheme = theme;
		document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#141619' : '#f8f7f2');
		setLocalItem('theme', theme);
	}
</script>

<a class="skip" href="#main">Skip to content</a>
<header class="shell">
	<nav aria-label="Main">
		<a class="brand" href="{base}/" aria-label="Mario Belmonte home">MB<span>.</span></a>
		{#each links as label}
			{@const path = base + '/' + (label === 'Résumé' ? 'resume' : label.toLowerCase())}
			<a href={path} aria-current={page.url.pathname.startsWith(path) ? 'page' : undefined}>{label}</a>
		{/each}
		<button onclick={toggle} aria-label="Toggle light and dark theme">
			<svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" aria-hidden="true">
				<circle cx="10" cy="10" r="8" stroke-width="1.6"/><path d="M10 2a8 8 0 0 0 0 16Z" fill="currentColor"/>
			</svg>
		</button>
	</nav>
</header>

<style>
	.skip { position: fixed; top: -5rem; background: var(--panel); z-index: 10; }
	.skip:focus { top: 0; }
	nav { display:flex; align-items:center; gap:clamp(.65rem,3vw,2.25rem); min-height:4.75rem; border-bottom:1px solid var(--border); }
	a, button { color:var(--text); text-decoration:none; font:500 clamp(.8rem,3vw,1rem) var(--font-text); }
	.brand { margin-right:auto; font:700 1.45rem var(--font-mono); letter-spacing:-.1em; }
	span, a:hover, [aria-current], button:hover { color:var(--accent); }
	button { display:grid; place-items:center; cursor:pointer; background:none; border:none; padding:.6rem .15rem; }
</style>
