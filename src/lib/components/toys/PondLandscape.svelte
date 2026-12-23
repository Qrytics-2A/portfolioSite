<script lang="ts">
	let { width, horizon, camera, sunX }: {
		width: number; horizon: number; camera: number; sunX: number;
	} = $props();
	const uid = $props.id();
	// The three shores share one continuous skyline. Distant ridges move more slowly.
	const stars = Array.from({ length: 65 }, (_, i) => ({
		x: ((i * 239) % 641) / 641, y: ((i * i * 67 + i * 11) % 113) / 113,
		r: .55 + (i % 4) * .23
	}));
	const trees = Array.from({ length: 43 }, (_, i) => ({
		x: (i + .5) / 43, size: .38 + ((i * 43) % 17) / 18
	}));
</script>

<defs>
	<linearGradient id="{uid}-sky" x1="0" y1="0" x2="0" y2="1">
		<stop stop-color="var(--zenith)"/>
		<stop offset=".68" stop-color="var(--haze)"/>
		<stop offset="1" stop-color="var(--glow)"/>
	</linearGradient>
	<radialGradient id="{uid}-halo">
		<stop stop-color="var(--shine)" stop-opacity=".48"/>
		<stop offset="1" stop-color="var(--shine)" stop-opacity="0"/>
	</radialGradient>
	<linearGradient id="{uid}-beam">
		<stop stop-color="#fff2aa" stop-opacity=".45"/>
		<stop offset="1" stop-color="#fff2aa" stop-opacity="0"/>
	</linearGradient>
	<g id="{uid}-pine">
		<path d="M-2 0v-13h4V0Z M0-61l-9 22 4-1-9 17 6-2-11 18Q0-3 19-7L8-25l6 2-9-17 4 1Z"/>
	</g>
	<g id="{uid}-reeds">
		<path d="M0 0q-1-31-14-39Q-7-26-6 0m10 0q3-37 13-44Q5-26 0 0m3 0q8-20 20-26Q13-15 8 0"/>
		<path stroke="currentColor" stroke-width="2" fill="none" d="M0 0l-5-47M4 0l5-34"/>
		<path stroke="var(--rush)" stroke-width="5" stroke-linecap="round" d="M-5-47l-1-11M9-34l2-9"/>
	</g>
</defs>

<rect width={width} height={horizon + 12} fill="url(#{uid}-sky)"/>
<g class="night" fill="#fffae5" transform="translate({-camera*width*.025} 0)">
	{#each stars as star}
		<circle cx={star.x*width} cy={star.y*(horizon-25)+4} r={star.r}/>
	{/each}
</g>
<g transform="translate({sunX} {horizon-73})">
	<circle r="78" fill="url(#{uid}-halo)"/>
	<circle class="day" r="23" fill="#ffb451"/>
	<path class="night" d="M9-22C-18-33-38 4-13 20C3 30 21 18 23 4C2 16-13-10 9-22Z" fill="#fff8d6"/>
</g>

<g transform="translate(0 {horizon})">
	<g transform="translate({-width*(1+camera*.26)} 0) scale({width/600} 1)">
		<path fill="var(--ridge)" d="M0 0V-72L120-42 206-92 280-51 375-74 462-27 536-43 635-22 747-66 840-28 910-45 1044-16 1170-52 1220-28 1330-88 1400-59 1460-81 1600-30 1800-66V10H0Z"/>
	</g>
	<g transform="translate({-width*(1+camera*.56)} 0) scale({width/600} 1)">
		<path fill="var(--hill)" d="M0 8V-42Q110-85 256-36T585-45Q670-8 775-26T1000-14Q1100-59 1250-27T1490-36T1800-47V8Z"/>
	</g>

	<g transform="translate({-width*(1+camera)} 0)">
		<!-- West shore, among the pines -->
		{#each trees as tree}
			<use href="#{uid}-pine" fill="var(--fir)" transform="translate({tree.x*width} -4) scale({tree.size*(.86+.22*Math.cos(tree.x*9))})"/>
		{/each}
		<path fill="var(--bank)" d={`M0 8V-14Q${width*.5}-27 ${width}-6V8Z`}/>
		<g transform="translate({width*.35} -12)">
			<path fill="#6c443a" d="M-31-34h65v35h-65z"/>
			<path fill="#ab6443" d="M-35-33l24-20 24 20V1h-48Z"/>
			<path fill="var(--roof)" d="M-42-30l30-27h36l20 27H12L-12-50-35-30Z"/>
			<path fill="var(--roof)" d="M16-51v-14h8v15M-18 0v-23h12V0"/>
			<path fill="var(--window)" d="M-29-28h7v9h-7zm28 0h7v9h-7zm20 4h9v10h-9z"/>
			<path stroke="#493c38" d="M-36-8h75M-36-4h75M-36 0h75"/>
			<path class="night" fill="#ffda80" opacity=".55" d="M-16-21h8v8h-8Z"/>
		</g>

		<!-- Centre, open water and cattails -->
		<g transform="translate({width} 0)" fill="var(--bank)">
			<path d={`M0 5V-6Q${width*.12}-27 ${width*.28}-5Q${width*.42} 2 ${width*.57}-9T${width}-5V6Z`}/>
			{#each [.02,.048,.064,.115,.14,.91,.937,.97,.99] as x,i}
				<use href="#{uid}-pine" transform="translate({width*x} -7) scale({.34+(i*7%9)*.066})"/>
			{/each}
			{#each [.06,.085,.17,.93,.97] as x,i}
				<use href="#{uid}-reeds" color="var(--bank)" transform="translate({width*x} -4) scale({.5+i*.07})"/>
			{/each}
		</g>

		<!-- East shore, rocky headland and a sailing dinghy -->
		<g transform="translate({2*width} 0)">
			<path fill="var(--bank)" d={`M0 5V-5L${width*.12}-1L${width*.19}-7L${width*.25}-23L${width*.36}-19L${width*.42}-7L${width*.55} 0L${width}-9V6Z`}/>
			<g transform="translate({width*.3} -18)">
				<polygon class="night" fill="url(#{uid}-beam)" points="5,-72 {width*.37},-90 {width*.37},-52 5,-68"/>
				<path fill="var(--whitewash)" d="M-16 0l8-62H8L16 0Z"/>
				<path fill="var(--paint)" d="M-13-20l2-17h22l2 17Z"/>
				<path fill="var(--roof)" d="M-13-61v-4h26v4ZM-12-77l12-9 12 9ZM-3 0v-12H3V0Zm1-44v-6h4v6Z"/>
				<path fill="#ffcf65" stroke="var(--roof)" stroke-width="2" d="M-7-65v-12H7v12Z"/>
			</g>
			<g transform="translate({width*.81} -5)">
				<path d="M-23-8H21L12-1H-14Z" fill="var(--roof)"/>
				<path stroke="var(--roof)" stroke-width="1.6" d="M0-8v-42"/>
				<path fill="var(--whitewash)" d="M-3-46L-20-12H-3Z"/>
				<path fill="var(--paint)" d="M3-39Q17-24 17-13H3Z"/>
			</g>
		</g>
	</g>
</g>

<style>
	.day { display: none; }
	:global([data-theme='light']) .night { display: none; }
	:global([data-theme='light']) .day { display: block; }
</style>
