<script lang="ts">
	type RhythmVideo = {
		title: string;
		/** YouTube ID (e.g. `dQw4w9WgXcQ`). */
		youtubeId: string;
		kind: 'video' | 'short';
	};

	// Add your YouTube videos here by ID.
	const videos: RhythmVideo[] = [
		{
			title: 'Rhythm game video',
			youtubeId: 'IOKLSRCfqqk',
			kind: 'video'
		},
		{
			title: 'Rhythm game short',
			youtubeId: 'kaQ5OThg3mM',
			kind: 'short'
		}
	];

	const youtubeVids = videos.filter((v) => v.kind === 'video');
	const youtubeShorts = videos.filter((v) => v.kind === 'short');
</script>

<!-- Head metadata for this route lives in $lib/data/seo.ts, resolved once in +layout.svelte. -->

<div class="page">
	<section class="section">
		<div class="shell">
			<h1 class="title">rhythm games</h1>
			<p class="subtitle">YouTube clips of me playing rhythm games.</p>

			<section class="video-section" aria-label="YouTube videos">
				<h2 class="section-title">videos</h2>
				<div class="video-grid">
					{#if youtubeVids.length === 0}
						<!-- Visitor-facing copy; this used to tell the *visitor* to edit the source file. -->
						<div class="empty">No videos yet — check back soon.</div>
					{:else}
						{#each youtubeVids as v (v.youtubeId)}
							<figure class="video">
								<iframe
									class="video__frame video__frame--vid"
									title={v.title}
									src={`https://www.youtube-nocookie.com/embed/${v.youtubeId}`}
									loading="lazy"
									referrerpolicy="strict-origin-when-cross-origin"
									allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
									allowfullscreen
								></iframe>
							</figure>
						{/each}
					{/if}
				</div>
			</section>

			<section class="video-section" aria-label="YouTube shorts">
				<h2 class="section-title">shorts</h2>
				<div class="video-grid">
					{#if youtubeShorts.length === 0}
						<div class="empty">No shorts yet — check back soon.</div>
					{:else}
						{#each youtubeShorts as v (v.youtubeId)}
							<figure class="video">
								<iframe
									class="video__frame video__frame--short"
									title={v.title}
									src={`https://www.youtube-nocookie.com/embed/${v.youtubeId}`}
									loading="lazy"
									referrerpolicy="strict-origin-when-cross-origin"
									allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
									allowfullscreen
								></iframe>
							</figure>
						{/each}
					{/if}
				</div>
			</section>

			<div class="bottom-row">
				<div class="back-link">
					<a href="/#about-me">← back to about me</a>
				</div>
			</div>
		</div>
	</section>
</div>

<style>
	.page {
		position: relative;
		isolation: isolate;
	}

	.section {
		position: relative;
		z-index: 1;
		padding: clamp(1.25rem, 4vw, 3rem);
	}

	.shell {
		max-width: var(--page-max);
		margin: 0 auto;
	}

	.title {
		margin: 0 0 0.35rem;
		font-family: var(--font-mono);
		font-size: clamp(1.35rem, 3.2vw, 1.9rem);
		letter-spacing: 0.02em;
		color: var(--text);
		text-transform: lowercase;
	}

	.subtitle {
		margin: 0 0 1.25rem;
		color: var(--muted);
		max-width: 80ch;
		line-height: 1.7;
	}

	.video-section {
		margin-top: 2rem;
	}

	.section-title {
		margin: 0 0 1rem;
		font-family: var(--font-mono);
		font-size: 0.875rem;
		letter-spacing: 0;
		color: var(--muter);
	}

	.video-grid {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1.25rem;
	}

	@media (min-width: 720px) {
		.video-grid {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			max-width: 60rem;
		}
	}

	.video {
		border: 1px solid var(--border);
		background: var(--panel);
		box-shadow: var(--shadow);
		padding: 0.75rem;
		margin: 0;
	}

	.video__frame {
		display: block;
		width: 100%;
		border: 1px solid var(--border-2);
		background: var(--panel-2);
	}

	.video__frame--vid {
		aspect-ratio: 16 / 9;
	}

	.video__frame--short {
		aspect-ratio: 9 / 16;
	}

	.empty {
		border: 1px dashed var(--border);
		border-radius: 0.5rem;
		padding: 1.25rem;
		color: var(--muted);
	}

	.bottom-row {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto 1fr;
		align-items: center;
		gap: 1rem;
		margin-top: 1.5rem;
	}

	.back-link {
		grid-column: 1;
	}

	.back-link a {
		font-family: var(--font-mono);
		font-size: 0.875rem;
		color: var(--muter);
		text-decoration: none;
		letter-spacing: 0;
		transition: color 0.14s;
	}

	.back-link a:hover {
		color: var(--accent);
	}

	@media (max-width: 640px) {
		.bottom-row {
			grid-template-columns: minmax(0, 1fr);
		}

		.back-link {
			grid-column: 1;
		}
	}
</style>

