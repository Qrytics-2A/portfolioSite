import fs from 'node:fs/promises';
import path from 'node:path';
import { readGithubUser } from './lib/profile-github.mjs';

/**
 * How many years to fetch. Kept equal to `YEAR_SPAN` in `src/routes/api/github-contrib/+server.ts`:
 * the chart only ever exposes two year buttons, and three of the five years this script used to emit
 * were unreachable through any UI while still being downloaded by every visitor who hit the fallback.
 */
const YEAR_SPAN = 2;

/**
 * Behavioural twin of `sanitizeContributionWeeks` in `src/lib/utils/contribShape.ts` (called with
 * `requireDaysArray: false`, matching `api/github-contrib/+server.ts`). Plain Node can't import the TS
 * module or resolve `$lib`, which is why this exists twice — the same reason documented in
 * `scripts/lib/profile-github.mjs`. Keep the two in step: this script writes the committed fallback
 * that `contribShape.ts` then re-validates in the browser, so a divergence shows up as silently
 * dropped days rather than an error.
 */
function isRecord(value) {
	return typeof value === 'object' && value !== null;
}

function normalizeCalendar(calendar) {
	if (!isRecord(calendar)) throw new Error('Missing contribution calendar data');
	const weeksRaw = Array.isArray(calendar.weeks) ? calendar.weeks : [];

	const weeks = weeksRaw.map((week) => {
		if (!isRecord(week)) return { contributionDays: [] };
		const daysRaw = Array.isArray(week.contributionDays) ? week.contributionDays : [];
		const contributionDays = daysRaw
			.map((day) => {
				if (!isRecord(day) || typeof day.date !== 'string' || typeof day.contributionCount !== 'number') {
					return null;
				}

				if (!Number.isFinite(day.contributionCount) || day.contributionCount < 0) return null;
				if (!/^\d{4}-\d{2}-\d{2}$/.test(day.date)) return null;

				// No `color`: the chart derives its level from the count so it can theme with
				// `--accent`, and GitHub's hex was ~27% of the serialized file.
				return { date: day.date, contributionCount: day.contributionCount };
			})
			.filter(Boolean);

		return { contributionDays };
	});

	return {
		totalContributions:
			typeof calendar.totalContributions === 'number' && Number.isFinite(calendar.totalContributions)
				? calendar.totalContributions
				: 0,
		weeks
	};
}

async function main() {
	const repoRoot = process.cwd();
	const outPath = path.join(repoRoot, 'static/github-contrib.json');

	const githubUser = await readGithubUser(repoRoot);

	const token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN;
	if (!token) {
		console.error('Missing GH_TOKEN/GITHUB_TOKEN env var. Refusing to overwrite static/github-contrib.json.');
		process.exit(1);
	}

	const query = `
		query($login: String!, $from: DateTime!, $to: DateTime!) {
			user(login: $login) {
				contributionsCollection(from: $from, to: $to) {
					contributionCalendar {
						totalContributions
						weeks { contributionDays { date contributionCount } }
					}
				}
			}
		}
	`;

	// Use UTC years to keep ranges stable regardless of server time zone.
	const currentYear = new Date().getUTCFullYear();
	// Two years, matching `YEAR_SPAN` in src/routes/api/github-contrib/+server.ts and the chart's
	// two year buttons. Two calendar-year windows always cover the rolling-365 default view.
	const yearRange = Array.from({ length: YEAR_SPAN }, (_, i) => currentYear - i);

	const years = [];
	for (const year of yearRange) {
		// GitHub enforces that `from`..`to` must be <= 1 year. The calendar year exactly — see the
		// matching comment in `fetchYear` in src/routes/api/github-contrib/+server.ts for why this is
		// no longer a Monday-aligned 52-week window (it dropped Dec 28–31 every year).
		const fromDate = new Date(`${year}-01-01T00:00:00Z`);
		const toDate = new Date(`${year}-12-31T23:59:59Z`);

		const from = fromDate.toISOString();
		const to = toDate.toISOString();

		const res = await fetch('https://api.github.com/graphql', {
			method: 'POST',
			headers: {
				Accept: 'application/vnd.github+json',
				'User-Agent': 'portfolioSite',
				Authorization: `Bearer ${token}`
			},
			body: JSON.stringify({ query, variables: { login: githubUser, from, to } }),
			signal: AbortSignal.timeout(8000)
		});
		const json = await res.json();
		if (!res.ok || json.errors?.length) {
			throw new Error(json.errors?.[0]?.message ?? 'GitHub GraphQL request failed');
		}
		const calendar = json.data?.user?.contributionsCollection?.contributionCalendar;
		const normalized = normalizeCalendar(calendar);

		years.push({
			year,
			totalContributions: normalized.totalContributions,
			weeks: normalized.weeks
		});
	}

	await fs.writeFile(outPath, JSON.stringify({ currentYear, years }));
}

// Keep the last complete calendar if either year could not be fetched.
main().catch((error) => {
	console.error('[github-contrib]', error.message);
	process.exitCode = 1;
});
