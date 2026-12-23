<script lang="ts">
	import { profile } from '$lib/data/profile';
	import { assignAppLocation, assignDocumentLocation } from '$lib/utils/internalNav';
	import { games } from '$lib/data/games';
	import { portal } from '$lib/utils/portal';
	import { focusTrap } from '$lib/utils/focusTrap';
	import { loadProjectsIndex, type ProjectIndexEntry } from '$lib/utils/projectsIndex';
	import { setSoundOn, soundPref, loadSoundPref } from '$lib/utils/soundPref.svelte';

	let { open = $bindable(false) } = $props();

	/**
	 * Slug, title and year, fetched on first open, instead of importing `$lib/data/projects`. That
	 * import pulled the whole 72 KB module into the shared layout chunk — this component lives in
	 * `Nav`, so every route paid for it whether or not the terminal was ever opened.
	 */
	let projects = $state<ProjectIndexEntry[]>([]);
	let inputValue = $state('');
	let lines = $state<Array<{ type: 'input' | 'output' | 'error'; text: string }>>([
		{
			type: 'output',
			text: 'Welcome to mario-belmonte terminal. Type "help" for commands. Use ↑ / ↓ in the input for history.'
		}
	]);

	let inputEl: HTMLInputElement = $state(undefined as unknown as HTMLInputElement);
	let containerEl: HTMLElement = $state(undefined as unknown as HTMLElement);
	let history = $state<string[]>([]);
	let historyCursor = $state(-1);
	let draftInput = $state('');
	let cwd = $state('/home/mario');
	const files = [
		{
			name: 'projects',
			type: 'dir' as const
		},
		{
			name: 'documents',
			type: 'dir' as const
		},
		{
			name: 'README.md',
			type: 'file' as const
		},
		{
			name: 'skills.txt',
			type: 'file' as const
		}
	];
	const commandSuggestions = [
		'help',
		'ls',
		'pwd',
		'cd <dir>',
		'cat <file>',
		'projects',
		'project <n>',
		'open <slug|n>',
		'games',
		'play <game>',
		'history',
		'home',
		'resume',
		'certs',
		'github',
		'sound <on|off>',
		'playground',
		'clear',
		'exit'
	];

	$effect(() => {
		function onKey(e: KeyboardEvent) {
			if ((e.ctrlKey || e.metaKey) && e.key === '`') {
				e.preventDefault();
				toggleOpen();
			}
			if (e.key === 'Escape' && open) {
				open = false;
			}
		}
		window.addEventListener('keydown', onKey);
		return () => window.removeEventListener('keydown', onKey);
	});

	$effect(() => {
		if (!open) return;

		// `loadProjectsIndex` caches its promise, so re-opening doesn't re-request.
		void loadProjectsIndex().then((entries) => (projects = entries));

		// Focus input after DOM updates
		const focusTimer = setTimeout(() => {
			// preventScroll avoids the page jumping to top on focus
			(inputEl as unknown as { focus: (opts?: { preventScroll?: boolean }) => void })?.focus?.({
				preventScroll: true
			});
		}, 10);

		// Previously never cleared: closing within 10 ms left the timeout to fire and steal focus into
		// a dialog that no longer existed.
		return () => clearTimeout(focusTimer);
	});

	function toggleOpen() {
		open = !open;
	}

	function scrollToBottom() {
		setTimeout(() => {
			if (containerEl) containerEl.scrollTop = containerEl.scrollHeight;
		}, 0);
	}

	function parseInput(raw: string): { cmd: string; args: string[] } {
		const parts = raw.trim().split(/\s+/).filter(Boolean);
		if (parts.length === 0) return { cmd: '', args: [] };
		return { cmd: parts[0].toLowerCase(), args: parts.slice(1) };
	}

	function promptPath() {
		return cwd === '/home/mario' ? '~' : cwd.replace('/home/mario', '~');
	}

	function normalizeDir(input: string): string {
		if (!input || input === '~') return '/home/mario';
		if (input === '..') return cwd === '/home/mario' ? '/home/mario' : '/home/mario';
		if (input.startsWith('/')) return input;
		if (input.startsWith('~/')) return `/home/mario/${input.slice(2)}`;
		return `${cwd}/${input}`.replace(/\/+/g, '/');
	}

	const playableGames = games.filter((g) => g.playUrl !== '#');

	/** Commands that read the project index. */
	const INDEX_COMMANDS = new Set(['projects', 'project', 'open', 'ls', 'dir']);

	async function run(raw: string) {
		const trimmed = raw.trim();
		const { cmd, args } = parseInput(trimmed);
		lines.push({ type: 'input', text: `${profile.handle}@portfolio:${promptPath()}$ ${trimmed}` });

		if (!cmd) {
			scrollToBottom();
			return;
		}

		// The index is fetched when the terminal opens, but a fast typist (or a slow network) could
		// run `projects` before it landed and get an empty list that looked like "no projects".
		if (INDEX_COMMANDS.has(cmd) && projects.length === 0) {
			projects = await loadProjectsIndex();
		}

		if (trimmed && (history.length === 0 || history[history.length - 1] !== trimmed)) {
			history = [...history, trimmed];
		}
		historyCursor = -1;
		draftInput = '';

		if (cmd === 'help') {
			lines.push({
				type: 'output',
				text: [
					'GNU bash (portfolio edition)',
					'',
					'Navigation:',
					'  pwd                 print current working directory',
					'  ls [dir]            list directory contents',
					'  cd <dir>            change directory',
					'  cat <file>          print file contents',
					'',
					'Portfolio:',
					'  whoami              display handle',
					'  about               show quick bio',
					'  skills              list technical skills',
					'  projects            list projects',
					'  project <n>         open project by index',
					'  open <slug|n>       open project by slug/index',
					'  games               list playable games',
					'  play <game>         launch a game by name or number',
					'  github              open GitHub profile',
					'  resume              open resume page',
					'  certs               open certifications',
					'  home                go to landing page',
					'',
					'Shell:',
					'  echo <msg>          print text',
					'  history             show recent commands',
					'  clear               clear the terminal',
					'  exit                close terminal',
					'',
					'Fun:',
					'  playground          visit the duck pond',
					'  sound [on|off]      mute or unmute every sound on the site',
					'  (some commands are not listed here.)',
					'',
					'Use ↑ / ↓ for command history.'
				].join('\n')
			});
		} else if (cmd === 'ls' || cmd === 'dir') {
			const target = args[0] ? normalizeDir(args[0]) : cwd;
			if (target === '/home/mario') {
				lines.push({ type: 'output', text: files.map((entry) => entry.name).join('   ') });
			} else if (target === '/home/mario/projects') {
				lines.push({ type: 'output', text: projects.map((p) => p.slug).join('\n') });
			} else if (target === '/home/mario/documents') {
				lines.push({ type: 'output', text: 'resume.txt\ncontact.txt' });
			} else {
				lines.push({ type: 'error', text: `ls: cannot access '${args[0] ?? ''}': No such file or directory` });
			}
		} else if (cmd === 'cd') {
			const next = normalizeDir(args[0] ?? '/home/mario');
			const allowed = ['/home/mario', '/home/mario/projects', '/home/mario/documents'];
			if (!allowed.includes(next)) {
				lines.push({ type: 'error', text: `cd: ${args[0] ?? ''}: No such file or directory` });
			} else {
				cwd = next;
			}
		} else if (cmd === 'pwd') {
			lines.push({ type: 'output', text: cwd });
		} else if (cmd === 'cat') {
			const file = args[0]?.toLowerCase();
			if (!file) {
				lines.push({ type: 'error', text: 'cat: missing file operand' });
			} else if (file === 'readme.md' || file === 'readme') {
				lines.push({
					type: 'output',
					text: [
						'# mario-belmonte terminal',
						'Use this terminal to navigate projects and quickly open pages.',
						'Run `help` to see all supported commands.'
					].join('\n')
				});
			} else if (file === 'skills.txt') {
				lines.push({
					type: 'output',
					text: profile.skills.map((group) => `${group.category}: ${group.items.join(', ')}`).join('\n')
				});
			} else if (file === 'resume.txt') {
				lines.push({ type: 'output', text: 'Run `resume` to open the full resume page.' });
			} else if (file === 'contact.txt') {
				lines.push({ type: 'output', text: `${profile.email}\n${profile.github}\n${profile.linkedin}` });
			} else {
				lines.push({ type: 'error', text: `cat: ${args[0]}: No such file or directory` });
			}
		} else if (cmd === 'about') {
			lines.push({
				type: 'output',
				text: profile.bio
			});
		} else if (cmd === 'skills') {
			const skillText = profile.skills
				.map((g) => `  ${g.category}:\n    ${g.items.join(', ')}`)
				.join('\n');
			lines.push({ type: 'output', text: 'Skills:\n' + skillText });
		} else if (cmd === 'whoami') {
			lines.push({ type: 'output', text: `${profile.handle} (${profile.name})` });
		} else if (cmd === 'echo') {
			lines.push({ type: 'output', text: args.join(' ') });
		} else if (cmd === 'github') {
			lines.push({ type: 'output', text: `Opening ${profile.github}…` });
			if (typeof window !== 'undefined') window.open(profile.github, '_blank', 'noopener,noreferrer');
		} else if (cmd === 'projects') {
			const list = projects
				.map((p, i) => `  ${String(i + 1).padStart(2, '0')}. ${p.title} (${p.year})`)
				.join('\n');
			lines.push({
				type: 'output',
				text:
					'Projects:\n' +
					list +
					'\n\n  Navigate to /projects for the full list or type "project <number>" for details.'
			});
		} else if (cmd === 'games') {
			const list = playableGames
				.map((g, i) => `  ${String(i + 1).padStart(2, '0')}. ${g.slug.padEnd(18)} ${g.subtitle}`)
				.join('\n');
			lines.push({ type: 'output', text: `Games:\n${list}\n\n  Type "play <name>" or "play <number>".` });
		} else if (cmd === 'play') {
			const arg = (args[0] ?? '').trim().toLowerCase();
			const asIndex = Number.parseInt(arg, 10);
			const game =
				(Number.isFinite(asIndex) ? playableGames[asIndex - 1] : undefined) ??
				playableGames.find((g) => g.slug.toLowerCase() === arg || g.title.toLowerCase() === arg);
			if (!game) {
				lines.push({ type: 'error', text: `play: no game "${arg}". Try "games".` });
			} else {
				lines.push({ type: 'output', text: `Launching ${game.title}…` });
				open = false;
				if (game.route) assignAppLocation(game.playUrl);
				else assignDocumentLocation(game.playUrl);
				return;
			}
		} else if (cmd === 'history') {
			if (history.length === 0) {
				lines.push({ type: 'output', text: 'No command history yet.' });
			} else {
				const last = history.slice(-12);
				const list = last.map((entry, i) => `  ${String(i + 1).padStart(2, '0')}. ${entry}`).join('\n');
				lines.push({ type: 'output', text: `Recent commands:\n${list}` });
			}
		} else if (cmd === 'home') {
			lines.push({ type: 'output', text: 'Returning home…' });
			open = false;
			assignAppLocation('/');
		} else if (cmd === 'project') {
			const idx = parseInt(args[0] ?? '', 10) - 1;
			const p = projects[idx];
			if (p) {
				lines.push({ type: 'output', text: `Navigating to ${p.title}…` });
				open = false;
				assignAppLocation(`/projects/${p.slug}`);
			} else {
				lines.push({ type: 'error', text: `project: no project at index ${idx + 1}` });
			}
		} else if (cmd === 'open') {
			const arg = (args[0] ?? '').trim().toLowerCase();
			if (!arg) {
				lines.push({ type: 'error', text: 'open: missing slug or index. Try "open <slug|n>"' });
				scrollToBottom();
				return;
			}
			const asIndex = Number.parseInt(arg, 10);
			const byIndex = Number.isFinite(asIndex) ? projects[asIndex - 1] : undefined;
			const bySlug = projects.find((p) => p.slug.toLowerCase() === arg);
			const target = byIndex ?? bySlug;

			if (target) {
				lines.push({ type: 'output', text: `Opening ${target.title}…` });
				open = false;
				assignAppLocation(`/projects/${target.slug}`);
			} else {
				lines.push({
					type: 'error',
					text: `open: no project found for "${arg}". Try "projects" or "open <number>".`
				});
			}
		} else if (cmd === 'certs' || cmd === 'certifications') {
			lines.push({ type: 'output', text: 'Opening certifications…' });
			open = false;
			assignAppLocation('/certifications');
		} else if (cmd === 'resume') {
			lines.push({ type: 'output', text: 'Opening resume…' });
			open = false;
			assignAppLocation('/resume');
		} else if (cmd === 'sound' || cmd === 'mute' || cmd === 'unmute') {
			loadSoundPref();
			const arg = args[0]?.toLowerCase();
			const on = cmd === 'mute' ? false : cmd === 'unmute' ? true : arg === 'on' ? true : arg === 'off' ? false : null;
			if (on === null) {
				lines.push({ type: 'output', text: `sound is ${soundPref.enabled ? 'on' : 'off'}. usage: sound on | sound off` });
			} else {
				setSoundOn(on);
				lines.push({ type: 'output', text: on ? '🔊 sound on' : '🔇 sound off — every toy is silent now' });
			}
		} else if (cmd === 'playground' || cmd === 'toys') {
			lines.push({ type: 'output', text: 'Opening the pond…' });
			open = false;
			assignAppLocation('/#playground');
			return;
		} else if (cmd === 'coffee' || cmd === 'brew') {
			lines.push({
				type: 'output',
				text: ['      ( (', '       ) )', '    ........', '    |      |]', '    \\      /', "     `----'", '', 'brewing… ☕ 418: I\'m a teapot, actually.'].join('\n')
			});
		} else if (cmd === 'hire' || cmd === 'hire-me' || cmd === 'hireme') {
			lines.push({
				type: 'output',
				text: `Excellent decision.\n  email:    ${profile.email}\n  linkedin: ${profile.linkedin}\n  resume:   run \`resume\``
			});
		} else if (cmd === 'vim' || cmd === 'vi' || cmd === 'emacs') {
			lines.push({
				type: 'output',
				text: cmd === 'emacs' ? 'emacs: a great operating system, lacking only a decent editor.' : 'you are now trapped in vim. (type :q — or just keep going, nobody ever escapes)'
			});
		} else if (cmd === ':q' || cmd === ':wq' || cmd === ':q!') {
			lines.push({ type: 'output', text: 'you escaped vim. put that on your resume.' });
		} else if (cmd === 'hello' || cmd === 'hi' || cmd === 'hey') {
			lines.push({ type: 'output', text: `type help to see available commands.` });
		} else if (cmd === 'clear') {
			lines = [{ type: 'output', text: 'Terminal cleared.' }];
			scrollToBottom();
			return;
		} else if (cmd === 'exit') {
			open = false;
			return;
		} else {
			lines.push({ type: 'error', text: `${cmd}: command not found. Type "help" for commands.` });
		}

		scrollToBottom();
	}

	function handleKey(e: KeyboardEvent) {
		if (e.key === 'Enter') {
			void run(inputValue);
			inputValue = '';
			return;
		}
		if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'l') {
			e.preventDefault();
			lines = [{ type: 'output', text: 'Terminal cleared. Use "help" for commands.' }];
			inputValue = '';
			historyCursor = -1;
			draftInput = '';
			scrollToBottom();
			return;
		}
		if (e.key === 'Tab' && !e.shiftKey) {
			e.preventDefault();
			const current = inputValue.trim().toLowerCase();
			if (!current) {
				lines.push({ type: 'output', text: `Suggestions: ${commandSuggestions.join(', ')}` });
				scrollToBottom();
				return;
			}
			const matches = commandSuggestions.filter((entry) => entry.startsWith(current));
			if (matches.length === 1) {
				inputValue = matches[0].replace(' <n>', '').replace(' <slug|n>', '');
			} else if (matches.length > 1) {
				lines.push({ type: 'output', text: `Matches: ${matches.join(', ')}` });
				scrollToBottom();
			}
			return;
		}
		if (e.key === 'ArrowUp') {
			e.preventDefault();
			if (history.length === 0) return;
			if (historyCursor === -1) draftInput = inputValue;
			historyCursor = Math.min(historyCursor + 1, history.length - 1);
			inputValue = history[history.length - 1 - historyCursor] ?? '';
			return;
		}
		if (e.key === 'ArrowDown') {
			e.preventDefault();
			if (history.length === 0 || historyCursor < 0) return;
			if (historyCursor === 0) {
				historyCursor = -1;
				inputValue = draftInput;
				return;
			}
			historyCursor -= 1;
			inputValue = history[history.length - 1 - historyCursor] ?? '';
		}
	}

</script>

<!-- Trigger button -->
<button type="button" class="trigger" aria-label="Open terminal (Ctrl+`)" onclick={toggleOpen}>
	<span class="trigger__icon" aria-hidden="true">{'>'}_</span>
	<span class="trigger__label">terminal</span>
</button>

{#if open}
	<div class="portal" use:portal>
		<!--
			Decorative scrim, pointer-only, redundant with the `✕` in the title bar. It used to be
			`<div role="button" tabindex="0" aria-label="Close terminal">`, i.e. a tab stop *inside* an
			`aria-modal` dialog — Tab from the command input landed on it rather than cycling back.
			`aria-hidden` plus no tabindex is the correct shape for a scrim.
		-->
		<!-- svelte-ignore a11y_click_events_have_key_events -->
		<!-- svelte-ignore a11y_no_static_element_interactions -->
		<div class="backdrop" aria-hidden="true" onclick={() => (open = false)}></div>

		<div class="terminal" role="dialog" aria-modal="true" aria-label="Terminal" use:focusTrap>
			<div class="terminal__bar">
				<span class="terminal__title">mario-belmonte: bash</span>
				<button type="button" class="terminal__close" aria-label="Close terminal" onclick={() => (open = false)}>✕</button>
			</div>

			<!--
				`role="log"` on the container rather than `role="alert"` per error line. Typing `help`
				produces 25 lines of output that a screen reader previously never announced at all —
				only errors were, and an error here is no more urgent than the answer to the command
				you just typed. One polite live region on the scroll container announces every append,
				and nesting an `alert` inside it would have double-announced the errors.
			-->
			<div
				class="terminal__output"
				bind:this={containerEl}
				role="log"
				aria-live="polite"
				aria-label="Terminal output"
			>
				{#each lines as line (line)}
					<div class="line line--{line.type}">
						{#each line.text.split('\n') as row}
							<span>{row}</span>
						{/each}
					</div>
				{/each}
			</div>

			<!-- Input row -->
			<div class="terminal__input-row">
				<span class="terminal__prompt" aria-hidden="true">{'>'}</span>
				<input
					bind:this={inputEl}
					bind:value={inputValue}
					onkeydown={handleKey}
					class="terminal__input"
					data-trap-owns-tab
					type="text"
					spellcheck="false"
					autocomplete="off"
					aria-label="Terminal input"
					placeholder="type a command…"
				/>
			</div>
		</div>
	</div>
{/if}

<style>
	.portal {
		display: contents;
	}

	.trigger {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		padding: 0.25rem 0.55rem;
		border: 1px solid var(--border-2);
		background: color-mix(in srgb, var(--paper-white) 3%, transparent);
		color: var(--muter);
		font-family: var(--font-mono);
		font-size: 0.875rem;
		cursor: pointer;
		transition: background 0.14s, border-color 0.14s, color 0.14s;
		border-radius: 0;
	}

	.trigger:hover {
		background: color-mix(in srgb, var(--accent) 7%, transparent);
		border-color: color-mix(in srgb, var(--accent) 30%, transparent);
		color: var(--accent);
	}

	/* No breakpoint on the trigger here. `Nav` — the only consumer — hides the whole `.terminal-tool`
	   wrapper below 900px and puts a `terminal` entry in the mobile dropdown instead, so a second
	   `display: none` at 639px was dead and made the effective breakpoint look like 639px. */

	.trigger__icon {
		font-weight: 700;
		color: var(--accent);
	}

	.backdrop {
		position: fixed;
		inset: 0;
		z-index: 7000;
		/* Darker scrim in place of a full-viewport blur on phones; blur restored at desktop widths
		   below, where the GPU cost of re-compositing the page behind it is affordable. */
		background: color-mix(in srgb, var(--ink-black) 70%, transparent);
	}

	@media (min-width: 901px) {
		.backdrop {
			background: color-mix(in srgb, var(--ink-black) 55%, transparent);
			backdrop-filter: blur(4px);
			-webkit-backdrop-filter: blur(4px);
		}
	}

	.terminal {
		position: fixed;
		top: 50%;
		left: 50%;
		transform: translate(-50%, -50%);
		z-index: 7010;
		width: min(720px, 94vw);
		/* `dvh` so the panel can't extend under iOS Safari's URL bar. */
		max-height: min(480px, 80dvh);
		display: flex;
		flex-direction: column;
		border: 1px solid var(--border);
		background: #060a0e;
		font-family: var(--font-mono);
		font-size: 0.875rem;
		overflow: hidden;
	}


	.terminal__bar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 0.45rem 0.75rem;
		background: color-mix(in srgb, var(--paper-white) 4%, transparent);
		border-bottom: 1px solid var(--border-2);
		flex-shrink: 0;
	}

	.terminal__title {
		font-size: 0.75rem;
		color: var(--muted);
		letter-spacing: 0;
	}

	.terminal__close {
		background: none;
		border: none;
		color: var(--muter);
		font-size: 0.875rem;
		cursor: pointer;
		padding: 0.1rem 0.25rem;
		font-family: inherit;
		transition: color 0.14s;
		border-radius: 0;
	}

	.terminal__close:hover {
		color: color-mix(in srgb, var(--text) 95%, transparent);
	}

	.terminal__output {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		padding: 0.75rem;
		display: flex;
		flex-direction: column;
		gap: 0.35rem;
		scrollbar-width: thin;
		scrollbar-color: color-mix(in srgb, var(--accent) 20%, transparent) transparent;
	}

	.line {
		display: flex;
		flex-direction: column;
		gap: 0.05rem;
		line-height: 1.55;
	}

	.line span {
		white-space: pre-wrap;
		word-break: break-word;
	}

	.line--input span {
		color: var(--muter);
	}

	.line--output span {
		color: color-mix(in srgb, var(--text) 90%, transparent);
	}

	.line--error span {
		color: color-mix(in srgb, #ff5a5a 90%, transparent);
	}

	:global([data-theme='light']) .line--error span {
		color: #b91c1c;
	}

	.terminal__input-row {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.6rem 0.75rem;
		border-top: 1px solid var(--border-2);
		background: color-mix(in srgb, var(--paper-white) 2%, transparent);
		flex-shrink: 0;
	}

	.terminal__prompt {
		color: var(--accent);
		font-weight: 700;
		font-size: 0.875rem;
		flex-shrink: 0;
	}

	.terminal__input {
		flex: 1;
		background: transparent;
		border: none;
		outline: none;
		font-family: var(--font-mono);
		/* Never below 16px: iOS Safari zooms the whole page into any smaller focused input. */
		font-size: max(16px, 0.88rem);
		color: var(--text);
		caret-color: var(--accent);
		min-width: 0;
	}

	.terminal__input::placeholder {
		color: var(--muter);
	}
</style>
