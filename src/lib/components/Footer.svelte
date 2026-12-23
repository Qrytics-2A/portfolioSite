<script lang="ts">
	import { profile } from '$lib/data/profile';
	import { copyEmail } from '$lib/utils/copyEmail';

	const year = new Date().getFullYear();
	function backToTop() {
		window.scrollTo({ top: 0 });
	}
</script>

<footer class="footer">
	<div class="footer__inner">
		<span class="footer__copy">© {year} {profile.name}</span>
		<button
			type="button"
			class="email-btn footer-link"
			onclick={copyEmail}
			aria-label="Copy email address {profile.email}"
			title="Copy email address"
		>
			{profile.email}
		</button>
		<a href={profile.github} target="_blank" rel="noopener noreferrer" class="footer-link">
			github<span class="sr-only"> (opens in new tab)</span>
		</a>
		<a href={profile.linkedin} target="_blank" rel="noopener noreferrer" class="footer-link">
			linkedin<span class="sr-only"> (opens in new tab)</span>
		</a>
		<!-- `rel="external"`: /tutoring is a proxy rewrite, not a route — it tells the prerender crawler
		     not to follow it (it would 404 the build) and the client router not to handle it. -->
		<a href="/tutoring" target="_blank" rel="external noopener noreferrer" class="footer-link">
			tutoring<span class="sr-only"> (opens in new tab)</span>
		</a>
		{#if profile.twitter}
			<a href={profile.twitter} target="_blank" rel="noopener noreferrer" class="footer-link">
				twitter<span class="sr-only"> (opens in new tab)</span>
			</a>
		{/if}
	</div>
	<button class="back-to-top footer-link" type="button" onclick={backToTop}>back to top ↑</button>
</footer>

<style>
	.footer {
		margin-top: clamp(2.25rem, 5vw, 3.5rem);
		padding: 1.25rem clamp(1.25rem, 4vw, 3rem);
		border-top: 1px solid var(--border-2);
		position: relative;
		z-index: 1;
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: center;
		column-gap: 1rem;
	}

	.footer__inner {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem;
		align-items: center;
		justify-content: center;
		color: var(--muted);
		font-size: 0.9375rem;
		max-width: var(--page-max);
		margin: 0 auto;
		font-family: var(--font-mono);
	}


	@media (max-width: 64rem) {
		.footer {
			display: flex;
			flex-direction: column;
			align-items: center;
			text-align: center;
		}

		/* Copyright and email each get a line; the short links share one row instead of stacking
		   into a five-line column. */
		.footer__inner {
			display: grid;
			grid-template-columns: repeat(3, auto);
			justify-content: center;
			justify-items: center;
			gap: 0.5rem 1.4rem;
			font-size: 0.9375rem;
		}

		.footer__copy,
		.email-btn {
			grid-column: 1 / -1;
		}

		.footer__copy {
			color: var(--muter);
			font-size: 0.9375rem;
		}

		.email-btn {
			margin-bottom: 0.35rem;
		}


		.back-to-top {
			position: static;
			transform: none;
			margin-top: 1rem;
		}
	}

	.footer-link {
		color: var(--accent-text);
		text-decoration: none;
		border-bottom: 1px solid color-mix(in srgb, var(--accent) 30%, transparent);
		transition: border-color 0.14s ease, color 0.14s ease;
		font-family: var(--font-mono);
	}

	.footer-link:hover {
		color: var(--accent);
		border-color: color-mix(in srgb, var(--accent) 55%, transparent);
	}

	.email-btn {
		background: none;
		border: none;
		border-bottom: 1px solid color-mix(in srgb, var(--accent) 30%, transparent);
		padding: 0;
		font: inherit;
		cursor: pointer;
	}

	.back-to-top {
		position: static;
		transform: none;
		justify-self: end;
		white-space: nowrap;
		background: none;
		border: none;
		padding: 0;
		cursor: pointer;
	}

	.back-to-top:focus-visible {
		outline: 2px solid color-mix(in srgb, var(--accent) 60%, transparent);
		outline-offset: 4px;
	}

</style>
