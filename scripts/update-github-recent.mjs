import fs from 'node:fs/promises';
import path from 'node:path';
import { readGithubUser } from './lib/profile-github.mjs';

const FETCH_TIMEOUT_MS = 8000;

function isWithinLastWeek(iso) {
	const t = Date.parse(iso);
	if (!Number.isFinite(t)) return false;
	return t >= Date.now() - 7 * 24 * 60 * 60 * 1000;
}

async function main() {
	const repoRoot = process.cwd();
	const outPath = path.join(repoRoot, 'static/github-recent.json');

	const githubUser = await readGithubUser(repoRoot);

	// Prefer the classic PAT you added as GH_TOKEN over the default Actions token.
	// This avoids rate limiting / 403s when GitHub's default token is constrained.
	const token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN;

	// Search rather than `/users/:u/repos`, which can't exclude forks: with 300+ forks pushed recently the
	// newest 100 were all forks and the `!r.fork` filter below emptied the feed. Keep in step with
	// src/routes/api/github-recent/+server.ts.
	const since = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
	const q = `user:${githubUser} fork:false pushed:>=${since}`;
	const res = await fetch(
		`https://api.github.com/search/repositories?q=${encodeURIComponent(q)}&sort=updated&order=desc&per_page=100`,
		{
			headers: {
				Accept: 'application/vnd.github+json',
				'User-Agent': 'portfolioSite',
				...(token ? { Authorization: `Bearer ${token}` } : {})
			},
			// Without this, a hung GitHub socket stalls the scheduled job until the runner's job
			// timeout (6 hours by default) rather than failing fast and keeping the committed data.
			signal: AbortSignal.timeout(FETCH_TIMEOUT_MS)
		}
	);

	if (!res.ok) {
		let apiMessage;
		try {
			const body = await res.json();
			apiMessage = body?.message;
		} catch {
			apiMessage = undefined;
		}

		const error = `GitHub request failed (${res.status})${apiMessage ? `: ${apiMessage}` : ''}`;
		await fs.writeFile(outPath, JSON.stringify({ repos: [], error }));
		// Exit non-zero, like the catch handler below. This path used to `return` with status 0, so a
		// rate-limited run looked successful to CI — and the refresh workflow would then commit this
		// empty `{ repos: [], error }` payload over the last known-good feed.
		console.error(`[update-github-recent] ${error}`);
		process.exit(1);
	}

	const body = await res.json();
	if (!Array.isArray(body?.items)) throw new Error('Unexpected GitHub search response shape.');
	const repos = body.items
		.filter((r) => !r.private && !r.fork)
		.filter((r) => isWithinLastWeek(r.pushed_at))
		.map((r) => ({
			id: r.id,
			name: r.name,
			full_name: r.full_name,
			html_url: r.html_url,
			description: r.description ?? null,
			pushed_at: r.pushed_at,
			private: r.private,
			fork: r.fork
		}));

	// Unindented: this file is served verbatim to browsers as the client-side fallback.
	await fs.writeFile(outPath, JSON.stringify({ repos }));
	console.log(`[update-github-recent] wrote ${repos.length} repo(s) pushed in the last 7 days.`);
}

main().catch(async (e) => {
	const repoRoot = process.cwd();
	const outPath = path.join(repoRoot, 'static/github-recent.json');
	const message = e instanceof Error ? e.message : 'Failed to update GitHub activity.';
	console.error(`[update-github-recent] ${message}`);
	await fs.writeFile(outPath, JSON.stringify({ repos: [], error: message }));
	process.exit(1);
});

