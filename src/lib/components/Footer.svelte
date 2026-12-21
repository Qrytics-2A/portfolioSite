<script lang="ts">
	import { profile } from '$lib/data/profile';
	import { base } from '$app/paths';
</script>

<footer class="shell">
	<div>
		<a href="mailto:{profile.email}">{profile.email}</a>
		<a href="{base}/certifications">Certifications</a>
		<a href={profile.github}>GitHub ↗</a>
		<a href={profile.linkedin}>LinkedIn ↗</a>
	</div>
</footer>

<style>
	div { border-top:1px solid var(--border); margin-top:4rem; padding:2rem 0 3rem; display:flex; flex-wrap:wrap; gap:1rem 2rem; }
	a { color:var(--text); font-size:.95rem; text-decoration:none; }
	a:first-child { margin-right:auto; }
	a:hover { color:var(--accent); text-decoration:underline; }
</style>
