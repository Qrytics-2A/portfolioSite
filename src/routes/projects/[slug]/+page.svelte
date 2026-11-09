<script lang="ts">
import type { PageData } from './$types';
import MediaSection from '$lib/components/MediaSection.svelte';
import { getTagKind } from '$lib/utils/tags';
import { getYouTubeId, isGitHubRepo } from '$lib/utils/urls';

let { data }: { data: PageData } = $props();
const project = $derived(data.project);
const siteHref = $derived(project.siteUrl ?? project.projectPageUrl);
const youTubeId = $derived(getYouTubeId(project.demo));

function escapeHtml(text: string): string {
	return text
		.replaceAll('&', '&amp;')
		.replaceAll('<', '&lt;')
		.replaceAll('>', '&gt;')
		.replaceAll('"', '&quot;')
		.replaceAll("'", '&#39;');
}

function formatLongDescription(text: string): string {
	const escaped = escapeHtml(text);
	return escaped
		.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
		.replace(/\n/g, '<br>');
}

/**
 * Turn bare URLs in `project.note` into links.
 *
 * `escapeHtml` runs **first**, then the linkifier — the reverse order would escape the anchor tags this
 * function just produced. It was previously missing entirely: the note was passed to `{@html}` raw while
 * its sibling `formatLongDescription` escaped correctly, so any `<` in a note was live markup. The data
 * is authored in this repo, which is why it never bit, but a `{@html}` sink with no escaping is a
 * one-typo-away bug and the escaping costs nothing.
 *
 * Escaping does not damage the URLs: `&` becomes `&amp;` and `'` becomes `&#39;`, both of which a
 * browser decodes back to the original character when it parses the `href`.
 */
function formatNote(text: string): string {
	return escapeHtml(text).replace(
		/(https?:\/\/[^\s]+)/g,
		'<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>'
	);
}
</script>

<!--
	No `<svelte:head>` here on purpose. Title, description, canonical, `og:*` and the JSON-LD
	`CreativeWork` for this page are all resolved in `+layout.svelte` from `page.data.project` — see
	`$lib/data/seo.ts`. A local block would ship a *second* description tag alongside the layout's,
	which is exactly the bug that made every route advertise the homepage blurb.
-->
<div class="page">
<div class="shell">
<nav class="breadcrumb" aria-label="Breadcrumb">
<a href="/">home</a>
<span class="sep" aria-hidden="true">/</span>
<a href="/projects">projects</a>
<span class="sep" aria-hidden="true">/</span>
<span class="current" aria-current="page">{project.slug}</span>
</nav>

<div class="card">
<!-- Termbar -->
<div class="termbar">
<h1 class="termbar__title">{project.title}</h1>
<span class="badge" data-type={project.type}>
{project.type === 'open-source' ? 'open source' : project.type === 'closed-source' ? 'closed source' : project.type}
</span>
</div>

<!-- Media -->
<MediaSection {project} />

<!-- Content -->
<div class="content">
<div class="meta-row">
<span class="year">{project.startMonth} {project.startYear} - {project.endMonth} {project.endYear}</span>
<div class="tech-badges">
{#each project.tags as tag (tag)}
<span class="tech-badge" data-kind={getTagKind(tag)}>{tag}</span>
{/each}
</div>
</div>

<p class="subtitle">{project.subtitle}</p>
<p class="desc">{project.description}</p>

{#if project.longDescription}
<div class="long-desc">{@html formatLongDescription(project.longDescription)}</div>
{/if}

{#if project.problem || project.architecture?.length || project.challenges?.length || project.tradeoffs?.length || project.outcome || project.whatYouLearned?.length}
<div class="case-study">
<h2 class="case-study__heading">Case Study</h2>

{#if project.problem}
<div class="cs-block">
<h3 class="cs-block__title">Problem</h3>
<p class="cs-block__text">{project.problem}</p>
</div>
{/if}

{#if project.architecture?.length}
<div class="cs-block">
<h3 class="cs-block__title">Architecture</h3>
<ul class="cs-list">
{#each project.architecture as item}
<li>{item}</li>
{/each}
</ul>
</div>
{/if}

{#if project.challenges?.length}
<div class="cs-block">
<h3 class="cs-block__title">Challenges</h3>
<ul class="cs-list">
{#each project.challenges as item}
<li>{item}</li>
{/each}
</ul>
</div>
{/if}

{#if project.tradeoffs?.length}
<div class="cs-block">
<h3 class="cs-block__title">Tradeoffs</h3>
<ul class="cs-list">
{#each project.tradeoffs as item}
<li>{item}</li>
{/each}
</ul>
</div>
{/if}

{#if project.outcome}
<div class="cs-block">
<h3 class="cs-block__title">Outcome</h3>
<p class="cs-block__text">{project.outcome}</p>
</div>
{/if}

{#if project.whatYouLearned?.length}
<div class="cs-block">
<h3 class="cs-block__title">What I Learned</h3>
<ul class="cs-list">
{#each project.whatYouLearned as item}
<li>{item}</li>
{/each}
</ul>
</div>
{/if}
</div>
{/if}

<div class="links">
{#if project.slug === 'smart-home-iot-dashboard' && project.liveDashboardUrl}
<div class="live-cta">
<a href={project.liveDashboardUrl} target="_blank" rel="noopener noreferrer" class="btn btn--warn">LIVE Dashboard ↗<span class="sr-only"> (opens in new tab)</span></a>
<p class="live-note">(Only works for in-person showcase)</p>
</div>
{/if}
{#if project.github}
<a href={project.github} target="_blank" rel="noopener noreferrer" class="btn btn--primary">
{#if isGitHubRepo(project.github)}
GitHub Repo ↗
{:else}
source ↗
{/if}<span class="sr-only"> (opens in new tab)</span>
</a>
{/if}
{#if siteHref}
<!-- One button even when both fields are set (they used to render as two identical "Visit Site"
     buttons). `data-sveltekit-reload` because a relative `siteUrl` (Moxel's `/Moxel/`) is a vendored
     build, not a route of this app. -->
<a href={siteHref} target="_blank" rel="external noopener noreferrer" class="btn btn--primary" data-sveltekit-reload>Visit Site ↗<span class="sr-only"> (opens in new tab)</span></a>
{/if}
{#if project.demo}
{#if /(\.mp4|\.webm|\.ogg)(\?|#|$)/i.test(project.demo) || youTubeId}
	<!-- video is embedded below -->
{:else}
<a href={project.demo} target="_blank" rel="noopener noreferrer" class="btn btn--ghost">
live demo ↗<span class="sr-only"> (opens in new tab)</span>
</a>
{/if}
{/if}
</div>

<!--
	Deliberately a sibling of `.links` rather than nested inside `{#if project.demo}`, where it used to
	live. A note has nothing to do with whether there is a demo, and both projects that currently carry
	one happen to have a demo too — so the gate dropped no content today, but the next note added to a
	demo-less project would have vanished with no error anywhere.
-->
{#if project.note && !project.slides}
	<div class="resources">
		<p class="resources__title">Additional resources</p>
		<p class="note">
			{@html formatNote(project.note)}
		</p>
	</div>
{/if}

{#if project.demo}
	{#if youTubeId}
		<div class="video">
			<iframe
				class="video__frame"
				title="{project.title} video"
				src={`https://www.youtube-nocookie.com/embed/${youTubeId}`}
				loading="lazy"
				referrerpolicy="strict-origin-when-cross-origin"
				allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
				allowfullscreen
			></iframe>
		</div>
	{:else if /(\.mp4|\.webm|\.ogg)(\?|#|$)/i.test(project.demo)}
		<div class="video">
			<!-- svelte-ignore a11y_media_has_caption -->
			<video class="video__native" controls preload="metadata" src={project.demo}></video>
		</div>
	{/if}
{/if}

{#if project.slides}
	{@const slidesId = project.slides.match(/\/presentation\/d\/([a-zA-Z0-9_-]+)/)?.[1]}
	{#if slidesId}
		<div class="slides">
			<iframe
				class="slides__frame"
				title="{project.title} presentation"
				src="https://docs.google.com/presentation/d/{slidesId}/embed"
				loading="lazy"
				frameborder="0"
				allowfullscreen
			></iframe>
		</div>
	{/if}
{/if}
</div>
</div>

{#if data.prev || data.next}
<nav class="pager" aria-label="More projects">
{#if data.prev}
<a class="pager__link" href="/projects/{data.prev.slug}" rel="prev"><span class="pager__dir">← prev</span> <span class="pager__title">{data.prev.title}</span></a>
{/if}
{#if data.next}
<a class="pager__link pager__link--next" href="/projects/{data.next.slug}" rel="next"><span class="pager__dir">next →</span> <span class="pager__title">{data.next.title}</span></a>
{/if}
</nav>
{/if}

<div class="back-link">
<a href="/projects">← back to projects</a>
</div>
</div>
</div>

<style>
.pager {
display: flex;
justify-content: space-between;
gap: 1rem;
margin-bottom: 1.25rem;
font-family: var(--font-mono);
font-size: 0.875rem;
}

.pager__link {
display: flex;
flex-direction: column;
gap: 0.2rem;
max-width: 48%;
padding: 0.6rem 0;
text-decoration: none;
min-height: 2.75rem;
}

/* No box: the title picks up the accent colour on hover instead. */
.pager__link:hover .pager__title,
.pager__link:focus-visible .pager__title {
color: var(--accent);
}

.pager__link--next {
margin-left: auto;
text-align: right;
}

.pager__dir {
color: var(--muter);
font-size: 0.75rem;
}

.pager__title {
color: var(--text);
}

.page {
position: relative;
z-index: 1;
padding-top: 1.5rem;
}

.shell {
/* Same width as the /projects grid and the home page (86rem). It was 56rem, which left the card
   800px wide on a 1440px screen with ~320px of empty page on each side. */
max-width: var(--page-max);
margin: 0 auto;
padding: clamp(1.25rem, 4vw, 3rem);
}

.breadcrumb {
font-family: var(--font-mono);
font-size: 0.75rem;
color: var(--muter);
display: flex;
align-items: center;
gap: 0.4rem;
margin-bottom: 1.75rem;
letter-spacing: 0;
}

.breadcrumb a {
color: var(--muter);
text-decoration: none;
transition: color 0.14s;
}

.breadcrumb a:hover {
color: var(--accent);
}

.current {
color: var(--accent);
}

.sep {
color: var(--border);
}

.card {
border: 1px solid var(--border);
background: var(--panel);
overflow: hidden;
margin-bottom: 1.5rem;
}

.termbar {
display: flex;
align-items: center;
justify-content: space-between;
gap: 0.85rem;
padding: 0.75rem 0.9rem;
border-bottom: 1px solid var(--border-2);
background: var(--panel-2);
}

.termbar__title {
margin: 0;
font-size: clamp(1rem, 2vw, 1.25rem);
letter-spacing: 0.02em;
color: var(--text);
font-weight: 700;
}

.badge {
font-size: 0.75rem;
color: var(--muted);
border: 1px solid var(--border-2);
padding: 0.2rem 0.55rem;
background: var(--panel-2);
text-transform: lowercase;
white-space: nowrap;
flex-shrink: 0;
}

.badge[data-type='open-source'] { border-color: color-mix(in srgb, var(--accent) 25%, transparent); color: var(--accent-text); background: color-mix(in srgb, var(--accent) 5%, transparent); }
.badge[data-type='closed-source'] { border-color: color-mix(in srgb, var(--accent-2) 22%, transparent); color: color-mix(in srgb, var(--accent-2) 92%, transparent); background: color-mix(in srgb, var(--accent-2) 5%, transparent); }

.content {
padding: 1.25rem;
display: grid;
gap: 1rem;
}

/* Wide monitors: one 3000px-wide screenshot over 300-character text lines is unreadable, so the
   card becomes two columns. The title bar spans both, the screenshot or video sits on the left and
   the write-up on the right, and the text keeps a comfortable line length. Reading order is
   unchanged (title, media, text). */
@media (min-width: 2200px) {
	.card {
		/* `clip`, not `hidden`: hidden makes the card a scroll container, which stops the sticky
		   screenshot from sticking. */
		overflow: clip;
		display: grid;
		grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
		align-items: start;
	}

	.card > .termbar {
		grid-column: 1 / -1;
	}

	.card > :global(.media) {
		grid-column: 1;
		position: sticky;
		top: 5rem;
		border-bottom: 0;
		border-right: 1px solid var(--border-2);
	}

	.card > .content {
		grid-column: 2;
	}
}

.meta-row {
display: flex;
align-items: center;
gap: 1rem;
flex-wrap: wrap;
}

.year {
font-family: var(--font-mono);
font-size: 0.75rem;
color: var(--muter);
}

.video {
margin-top: 0.25rem;
border-top: 1px solid var(--border-2);
padding-top: 1rem;
}

.video__frame {
display: block;
width: 100%;
aspect-ratio: 16 / 9;
border: 1px solid var(--border-2);
background: var(--panel-2);
}

.video__native {
display: block;
width: 100%;
border: 1px solid var(--border-2);
background: var(--panel-2);
}

.slides {
margin-top: 1rem;
border-top: 1px solid var(--border-2);
padding-top: 1rem;
}

.slides__frame {
display: block;
width: 100%;
aspect-ratio: 16 / 9;
min-height: 360px;
border: 1px solid var(--border-2);
background: var(--panel-2);
}

.resources {
margin-top: 1rem;
border-top: 1px solid var(--border-2);
padding-top: 0.75rem;
}

.resources__title {
margin: 0 0 0.35rem;
font-family: var(--font-mono);
font-size: 0.75rem;
letter-spacing: 0;
color: var(--muted);
}

.tech-badges {
display: flex;
flex-wrap: wrap;
gap: 0.4rem;
}

.tech-badge {
font-size: 0.75rem;
font-weight: 500;
color: var(--muted);
border: 1px solid var(--border-2);
padding: 0.18rem 0.45rem;
background: var(--panel-2);
text-transform: lowercase;
letter-spacing: 0.02em;
}

/* Palette tokens live in app.css (shared with ProjectCard). */
.tech-badge[data-kind] { border-color: color-mix(in srgb, var(--tag-c) 42%, transparent); color: color-mix(in srgb, var(--tag-fg) 95%, transparent); background: color-mix(in srgb, var(--tag-c) 13%, transparent); }
.tech-badge[data-kind='other'] { border-color: color-mix(in srgb, var(--tag-c) 35%, transparent); background: color-mix(in srgb, var(--tag-c) 10%, transparent); }

.subtitle {
margin: 0;
color: var(--muted);
font-size: 1rem;
line-height: 1.5;
}

.desc {
margin: 0;
color: var(--muted);
line-height: 1.7;
font-size: 0.875rem;
}

.long-desc {
color: var(--muted);
font-size: 0.875rem;
line-height: 1.8;
white-space: pre-wrap;
padding-top: 0.5rem;
border-top: 1px solid var(--border-2);
}

.note {
margin: 0;
color: var(--accent-2);
font-size: 0.875rem;
font-family: var(--font-mono);
}

.links {
display: flex;
flex-wrap: wrap;
gap: 0.6rem;
padding-top: 0.25rem;
}

.btn {
display: inline-flex;
align-items: center;
gap: 0.5rem;
padding: 0.55rem 0.75rem;
border: 1px solid var(--border);
text-decoration: none;
font-size: 0.875rem;
line-height: 1;
transition: transform 0.14s ease, background-color 0.14s ease, border-color 0.14s ease, color 0.14s ease;
font-family: var(--font-mono);
}

.btn:hover { transform: translateY(-1px); }

.btn--primary {
border-color: color-mix(in srgb, var(--accent) 45%, transparent);
background: color-mix(in srgb, var(--accent) 14%, transparent);
color: var(--accent);
}

.btn--primary:hover {
background: color-mix(in srgb, var(--accent) 20%, transparent);
border-color: color-mix(in srgb, var(--accent) 58%, transparent);
}

.btn--ghost {
background: var(--panel-2);
color: var(--muted);
border-color: var(--border);
}

.btn--ghost:hover {
background: color-mix(in srgb, var(--panel-2) 84%, var(--text));
border-color: var(--border-2);
}

:global([data-theme='light']) .btn--ghost {
	background: var(--clr-surface-tonal-a0);
	color: var(--clr-primary-a40);
	border-color: var(--clr-surface-tonal-a10);
}

:global([data-theme='light']) .btn--ghost:hover {
	background: color-mix(in srgb, var(--clr-primary-a0) 10%, var(--clr-surface-tonal-a0));
	color: var(--clr-primary-a0);
	border-color: var(--clr-primary-a30);
}

.btn--warn {
	border-color: color-mix(in srgb, #f59e0b 45%, transparent);
	background: color-mix(in srgb, #f59e0b 14%, transparent);
	color: color-mix(in srgb, #fcd34d 96%, transparent);
}

.btn--warn:hover {
	border-color: color-mix(in srgb, #f59e0b 62%, transparent);
	background: color-mix(in srgb, #f59e0b 22%, transparent);
}

/* Pale yellow text was ~1.4:1 on the light panel — effectively invisible. */
:global([data-theme='light']) .btn--warn {
	color: #92400e;
	border-color: color-mix(in srgb, #b45309 50%, transparent);
	background: color-mix(in srgb, #f59e0b 16%, transparent);
}

.live-note {
	margin: 0.15rem 0 0;
	width: 100%;
	color: var(--muter);
	font-size: 0.75rem;
	font-family: var(--font-mono);
}

.live-cta {
	width: 100%;
	display: flex;
	flex-direction: column;
	align-items: flex-start;
	gap: 0;
	margin-bottom: 0.55rem;
}

@media (max-width: 430px) {
	.links {
		gap: 0.45rem;
	}

	.btn {
		width: 100%;
		justify-content: center;
		min-height: 2.5rem;
	}

	.live-cta {
		margin-bottom: 0.4rem;
	}
}

.back-link a {
display: inline-flex;
align-items: center;
min-height: 2.75rem;
padding: 0 0.8rem;
border: 1px solid var(--border-2);
background: var(--panel);
font-family: var(--font-mono);
font-size: 0.875rem;
color: var(--muter);
text-decoration: none;
letter-spacing: 0;
transition: color 0.14s, border-color 0.14s;
}

.back-link a:hover,
.back-link a:focus-visible {
color: var(--accent);
border-color: color-mix(in srgb, var(--accent) 45%, transparent);
}

/* ── Case Study ── */
.case-study {
border-top: 1px solid var(--border-2);
padding-top: 1.25rem;
display: grid;
gap: 1.1rem;
}

.case-study__heading {
margin: 0 0 0.25rem;
font-size: 0.75rem;
font-family: var(--font-mono);
letter-spacing: 0;
color: var(--accent);
}

.cs-block {
display: grid;
gap: 0.45rem;
}

.cs-block__title {
margin: 0;
font-size: 0.75rem;
font-family: var(--font-mono);
letter-spacing: 0;
color: var(--muter);
}

.cs-block__text {
margin: 0;
color: var(--text);
font-size: 0.875rem;
line-height: 1.7;
}

.cs-list {
margin: 0;
padding: 0 0 0 1.1rem;
display: grid;
gap: 0.3rem;
}

.cs-list li {
color: var(--muted);
font-size: 0.875rem;
line-height: 1.6;
}

/* Phones: the shell gutter and the card's own padding stacked to 2.5rem a side, leaving the
   write-up in a column ~28 characters wide. Kept last so it wins over the base rules on source order. */
@media (max-width: 640px) {
	.page {
		padding-top: 0.5rem;
	}

	.shell {
		padding: 1rem;
	}

	.breadcrumb {
		margin-bottom: 1rem;
		flex-wrap: wrap;
	}

	.termbar {
		padding: 0.75rem 0.85rem;
	}

	.content {
		padding: 1rem 0.9rem 1.1rem;
		gap: 0.85rem;
	}

	.subtitle {
		color: var(--text);
		font-size: 0.875rem;
	}

	.desc,
	.long-desc,
	.cs-block__text {
		font-size: 0.875rem;
		line-height: 1.65;
	}

	.cs-list li {
		font-size: 0.875rem;
	}

	.slides__frame {
		min-height: 0;
	}

	.btn:hover {
		transform: none;
	}

	.pager {
		gap: 0.5rem;
	}

	.pager__link {
		flex: 1 1 0;
		max-width: none;
	}
}
</style>
