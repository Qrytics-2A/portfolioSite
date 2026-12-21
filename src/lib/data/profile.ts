export interface Profile {
	name: string;
	handle: string;
	tagline: string;
	description: string;
	heroCta?: string;
	bio: string;
	location: string;
	email: string;
	github: string;
	linkedin: string;
	twitter?: string;
	skills: SkillGroup[];
}

export interface SkillGroup {
	category: string;
	items: string[];
}

export const profile: Profile = {
	name: 'Mario A. Belmonte',
	handle: 'mario-belmonte',
	tagline: 'Electrical & Software Engineer',
	description:
		'Carnegie Mellon ECE alum and Associate Consultant at IBM, self-taught in software engineering and full-stack development.',
	heroCta: "Interested in hardware-software stacks or general system design? Let's\u00A0talk.",
	bio: "I graduated from Carnegie Mellon in May 2026 with a B.S. in Electrical and Computer Engineering, and I'm now an Associate Consultant at IBM. I build full-stack apps, IoT systems, and ML pipelines: from ESP32 firmware and FastAPI backends to React dashboards and Dockerized deployments. I've shipped a fintech budget planner with Plaid and XRPL at TartanHacks, an AI content-authentication system with steganography and PKI, and automation tools for Docker and smart-home rules engines. I also have hands-on experience in AV integration and security systems from internships at Smarter Integrations and Soluciones Entelequia. Fluent in Spanish.",
	location: 'Pittsburgh, PA',
	email: 'mario4.belmonte@gmail.com',
	github: 'https://github.com/Qrytics-2A',
	linkedin: 'https://www.linkedin.com/in/mario-belmonte/',
	skills: [
		{
			category: 'Languages',
			items: ['TypeScript', 'JavaScript', 'C', 'C++', 'Python', 'SystemVerilog', 'Assembly', 'HTML/CSS', 'SQL']
		},
		{
			category: 'Frontend & APIs',
			items: ['React', 'Next.js', 'REST APIs', 'd3']
		},
		{
			category: 'Backend & DevOps',
			items: ['FastAPI', 'Docker', 'GitHub Actions', 'AWS', 'SQLite', 'PostgreSQL', 'Supabase']
		},
		{
			category: 'Testing & QA',
			items: ['Pytest', 'Jest', 'Vitest', 'Playwright']
		},
		{
			category: 'Hardware & EDA',
			items: ['Quartus', 'Cadence Virtuoso']
		},
		{
			category: 'ML & Security',
			items: ['PyTorch', 'ONNX Runtime', 'InsightFace', 'OpenCV', 'cryptography (PKI, AES, RSA)']
		},
		{
			category: 'Tools',
			items: ['Git', 'Linux', 'LiteLLM', 'MQTT']
		},
		{
			category: 'Languages (spoken)',
			items: ['Spanish (Fluent)', 'English']
		}
	]
};
