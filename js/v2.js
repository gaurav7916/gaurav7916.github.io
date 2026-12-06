/* ==========================================================================
   Gaurav Gupta — v2 interactions (vanilla, no dependencies)
   ========================================================================== */
(() => {
	'use strict';

	const $ = (s, root = document) => root.querySelector(s);
	const $$ = (s, root = document) => Array.from(root.querySelectorAll(s));
	const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
	const lerp = (a, b, t) => a + (b - a) * t;
	const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
	const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
	const PLANE_TILT = -12; // the plane image already points ~12° down

	/* Run `fn` only while `el` is on screen. */
	const whenVisible = (el, onIn, onOut, threshold = 0.15) => {
		if (!el) return;
		new IntersectionObserver((entries) => {
			entries.forEach((e) => (e.isIntersecting ? onIn && onIn(e) : onOut && onOut(e)));
		}, { threshold }).observe(el);
	};

	/* ------------------------------------------------------------ clock -- */
	// kept from the original site, now living in the nav
	function showTime() {
		const el = document.getElementById('MyClockDisplay');
		if (!el) return;
		const d = new Date();
		let h = d.getHours();
		const session = h >= 12 ? 'PM' : 'AM';
		h = h % 12 || 12;
		const pad = (n) => String(n).padStart(2, '0');
		el.textContent = `${pad(h)}:${pad(d.getMinutes())}:${pad(d.getSeconds())} ${session}`;
	}
	showTime();
	setInterval(showTime, 1000);
	const yearEl = $('#year');
	if (yearEl) yearEl.textContent = new Date().getFullYear();

	/* ----------------------------------------------------------- loader -- */
	const loader = $('#loader');
	const loaderCount = $('#loader-count');
	const loaderPlane = $('.loader__plane');
	let loadPct = 0;
	let pageLoaded = false;
	window.addEventListener('load', () => (pageLoaded = true));

	const tickLoader = () => {
		const target = pageLoaded ? 100 : 88;
		loadPct = Math.min(target, loadPct + (pageLoaded ? 4 : Math.random() * 2.2));
		const p = Math.round(loadPct);
		loaderCount.textContent = p;
		loaderPlane.style.setProperty('--p', p + '%');
		if (p >= 100) return finishLoading();
		setTimeout(tickLoader, 28);
	};
	const finishLoading = () => {
		setTimeout(() => {
			loader.classList.add('is-done');
			document.body.classList.remove('is-loading');
			document.body.classList.add('is-ready');
			startIntroFlight();
			countUp();
		}, 250);
	};
	if (reduceMotion) {
		pageLoaded = true;
		loadPct = 99;
	}
	tickLoader();
	// safety net: never trap anyone behind the loader
	setTimeout(() => { pageLoaded = true; }, 4500);

	/* ------------------------------------------------- hero constellation -- */
	// port of the original header canvas (no TweenLite), recoloured
	(() => {
		const canvas = $('#demo-canvas');
		const hero = $('#sky');
		if (!canvas) return;
		const ctx = canvas.getContext('2d');
		let W, H, points = [], dpr = Math.min(window.devicePixelRatio || 1, 2);
		const target = { x: 0, y: 0 };
		let running = true;

		const build = () => {
			W = hero.clientWidth;
			H = hero.clientHeight;
			canvas.width = W * dpr;
			canvas.height = H * dpr;
			ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
			target.x = W * 0.7;
			target.y = H * 0.45;
			points = [];
			const cols = W < 700 ? 10 : 20;
			const rows = W < 700 ? 14 : 20;
			for (let x = 0; x < W; x += W / cols) {
				for (let y = 0; y < H; y += H / rows) {
					const px = x + Math.random() * (W / cols);
					const py = y + Math.random() * (H / rows);
					points.push({ x: px, y: py, ox: px, oy: py, r: 1.5 + Math.random() * 2 });
				}
			}
			points.forEach((p1) => {
				p1.closest = points
					.filter((p2) => p2 !== p1)
					.map((p2) => ({ p: p2, d: dist2(p1, p2) }))
					.sort((a, b) => a.d - b.d)
					.slice(0, 5)
					.map((o) => o.p);
				retarget(p1);
			});
		};
		const dist2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
		const retarget = (p) => {
			p.sx = p.x; p.sy = p.y;
			p.tx = p.ox - 50 + Math.random() * 100;
			p.ty = p.oy - 50 + Math.random() * 100;
			p.t0 = performance.now();
			p.dur = 1000 + Math.random() * 1000;
		};
		const circ = (t) => (t < 0.5 ? (1 - Math.sqrt(1 - 4 * t * t)) / 2 : (Math.sqrt(1 - (-2 * t + 2) ** 2) + 1) / 2);

		const draw = (now) => {
			if (running) {
				ctx.clearRect(0, 0, W, H);
				for (const p of points) {
					const t = clamp((now - p.t0) / p.dur, 0, 1);
					const e = circ(t);
					p.x = lerp(p.sx, p.tx, e);
					p.y = lerp(p.sy, p.ty, e);
					if (t >= 1) retarget(p);
					const d = dist2(target, p);
					p.active = d < 4000 ? 0.32 : d < 20000 ? 0.12 : d < 40000 ? 0.04 : 0.012;
					p.cActive = d < 4000 ? 0.7 : d < 20000 ? 0.35 : d < 40000 ? 0.15 : 0.06;
				}
				for (const p of points) {
					ctx.strokeStyle = `rgba(156,217,249,${p.active})`;
					ctx.beginPath();
					for (const c of p.closest) { ctx.moveTo(p.x, p.y); ctx.lineTo(c.x, c.y); }
					ctx.stroke();
					ctx.beginPath();
					ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
					ctx.fillStyle = `rgba(156,217,249,${p.cActive})`;
					ctx.fill();
				}
			}
			requestAnimationFrame(draw);
		};

		hero.addEventListener('pointermove', (e) => {
			const r = hero.getBoundingClientRect();
			target.x = e.clientX - r.left;
			target.y = e.clientY - r.top;
		});
		whenVisible(hero, () => (running = true), () => (running = false), 0);
		let rT;
		window.addEventListener('resize', () => { clearTimeout(rT); rT = setTimeout(build, 200); });
		build();
		requestAnimationFrame(draw);
	})();

	/* ------------------------------------------------ paper plane flight -- */
	// the original GSAP bezier flight, rebuilt on an SVG path with a trail
	const plane = $('#plane');
	const flightSvg = $('#flight');
	const flightPath = $('#flight-path');
	const hero = $('#sky');
	const INTRO_END = 0.58; // fraction of the path flown during the intro
	let planeT = 0;
	let introDone = false;
	let pathLen = 0;
	let revealPath;

	if (flightPath) {
		pathLen = flightPath.getTotalLength();
		// mask that reveals the dashed trail behind the plane
		const NS = 'http://www.w3.org/2000/svg';
		const defs = document.createElementNS(NS, 'defs');
		const mask = document.createElementNS(NS, 'mask');
		mask.setAttribute('id', 'trail-mask');
		mask.setAttribute('maskUnits', 'userSpaceOnUse');
		revealPath = document.createElementNS(NS, 'path');
		revealPath.setAttribute('d', flightPath.getAttribute('d'));
		revealPath.setAttribute('fill', 'none');
		revealPath.setAttribute('stroke', '#fff');
		revealPath.setAttribute('stroke-width', '40');
		revealPath.setAttribute('stroke-dasharray', `${pathLen} ${pathLen}`);
		revealPath.setAttribute('stroke-dashoffset', pathLen);
		mask.appendChild(revealPath);
		defs.appendChild(mask);
		flightSvg.prepend(defs);
		flightPath.setAttribute('mask', 'url(#trail-mask)');
	}

	const placePlane = (t, extraScale = 1, opacity = 1) => {
		if (!flightPath) return;
		const W = hero.clientWidth;
		const H = hero.clientHeight;
		const sx = W / 1440;
		const sy = H / 900;
		const L = clamp(t, 0, 1) * pathLen;
		const a = flightPath.getPointAtLength(Math.max(0, L - 2));
		const b = flightPath.getPointAtLength(Math.min(pathLen, L + 2));
		const p = flightPath.getPointAtLength(L);
		const angle = (Math.atan2((b.y - a.y) * sy, (b.x - a.x) * sx) * 180) / Math.PI;
		const pw = plane.offsetWidth || 90;
		const ph = pw * (473 / 600);
		plane.style.opacity = opacity;
		plane.style.transform = `translate(${p.x * sx - pw / 2}px, ${p.y * sy - ph / 2}px) rotate(${angle + PLANE_TILT}deg) scale(${extraScale})`;
		revealPath.setAttribute('stroke-dashoffset', pathLen * (1 - clamp(t, 0, 1)));
	};

	function startIntroFlight() {
		if (!plane) return;
		if (reduceMotion) {
			introDone = true;
			planeT = INTRO_END;
			placePlane(planeT);
			return;
		}
		const t0 = performance.now();
		const DUR = 2600;
		const step = (now) => {
			const k = clamp((now - t0) / DUR, 0, 1);
			const e = easeOutCubic(k);
			planeT = e * INTRO_END;
			placePlane(planeT, lerp(3, 1, e)); // big & close → small & far, like the original
			if (k < 1) requestAnimationFrame(step);
			else { introDone = true; onScroll(); }
		};
		requestAnimationFrame(step);
	}

	const scrollPlane = () => {
		if (!introDone || !plane) return;
		const H = hero.offsetHeight;
		const k = clamp(window.scrollY / (H * 0.85), 0, 1);
		// continue along the path, then dive off as the page scrolls on
		placePlane(lerp(INTRO_END, 1, k), lerp(1, 0.4, k), 1 - clamp((k - 0.8) / 0.2, 0, 1));
	};

	/* ------------------------------------------------------ count-ups -- */
	function countUp() {
		$$('[data-count-to]').forEach((el) => {
			const to = +el.dataset.countTo;
			const t0 = performance.now();
			const step = (now) => {
				const k = clamp((now - t0) / 1400, 0, 1);
				el.textContent = Math.round(easeOutCubic(k) * to);
				if (k < 1) requestAnimationFrame(step);
			};
			setTimeout(() => requestAnimationFrame(step), 800);
		});
	}

	/* ---------------------------------------------------------- reveals -- */
	const revealIO = new IntersectionObserver((entries) => {
		entries.forEach((e) => {
			if (e.isIntersecting) {
				e.target.classList.add('is-in');
				revealIO.unobserve(e.target);
			}
		});
	}, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
	$$('.reveal').forEach((el) => revealIO.observe(el));

	/* -------------------------------------------------- custom cursor -- */
	if (finePointer && !reduceMotion) {
		const cursor = $('.cursor');
		const ring = $('.cursor__ring');
		const dot = $('.cursor__dot');
		let mx = -100, my = -100, rx = -100, ry = -100;
		window.addEventListener('pointermove', (e) => {
			mx = e.clientX; my = e.clientY;
			dot.style.transform = `translate(${mx}px, ${my}px)`;
		});
		const loop = () => {
			rx = lerp(rx, mx, 0.18);
			ry = lerp(ry, my, 0.18);
			ring.style.transform = `translate(${rx}px, ${ry}px)`;
			requestAnimationFrame(loop);
		};
		loop();
		const hoverSel = 'a, button, .project, .planet, .chip, label, .media-color, .boat';
		document.addEventListener('pointerover', (e) => cursor.classList.toggle('is-hover', !!e.target.closest(hoverSel)));
		document.addEventListener('pointerdown', () => cursor.classList.add('is-down'));
		document.addEventListener('pointerup', () => cursor.classList.remove('is-down'));
		document.addEventListener('pointerleave', () => { mx = my = -100; });
	}

	/* -------------------------------------- hero: floating card parallax -- */
	if (finePointer && !reduceMotion) {
		const cards = $$('.float-card');
		hero.addEventListener('pointermove', (e) => {
			const cx = e.clientX / window.innerWidth - 0.5;
			const cy = e.clientY / window.innerHeight - 0.5;
			cards.forEach((c) => {
				const d = +c.dataset.depth || 20;
				$$(':scope > *', c).forEach((child) => (child.style.transform = `translate(${-cx * d * 0.4}px, ${-cy * d * 0.4}px)`));
				c.style.transform = `translate(${cx * d}px, ${cy * d}px)`;
			});
		});
	}

	/* ------------------------------------------------------------ nav -- */
	const nav = $('#nav');
	const navLinks = $$('.nav__links a');
	const indicator = $('.nav__indicator');
	const burger = $('#burger');
	const menu = $('#mobile-menu');
	const scrim = $('#menu-scrim');

	const moveIndicator = (link) => {
		if (!indicator) return;
		if (!link) { indicator.style.opacity = 0; return; }
		indicator.style.opacity = 1;
		indicator.style.width = link.offsetWidth + 'px';
		indicator.style.transform = `translateX(${link.offsetLeft}px)`;
	};
	const toggleMenu = (open) => {
		burger.setAttribute('aria-expanded', open);
		menu.hidden = !open;
		scrim.hidden = !open;
	};
	burger.addEventListener('click', () => toggleMenu(menu.hidden));
	scrim.addEventListener('click', () => toggleMenu(false));
	$$('a', menu).forEach((a) => a.addEventListener('click', () => toggleMenu(false)));
	document.addEventListener('keydown', (e) => e.key === 'Escape' && toggleMenu(false));

	/* --------------------------------------- scenes, journey map, scroll -- */
	const sceneEls = $$('[data-scene]').filter((el) => el !== document.body);
	const journey = $('.journey');
	const stops = $$('.journey__stops li');
	const portrait = $('#portrait');
	let currentScene = 'sky';
	let lastY = window.scrollY;

	const setScene = (id) => {
		if (id === currentScene) return;
		currentScene = id;
		document.body.dataset.scene = id;
		const active = navLinks.find((a) => a.dataset.nav === id);
		navLinks.forEach((a) => a.classList.toggle('is-active', a === active));
		moveIndicator(active);
		// briefly announce the new stop on the journey map
		journey.classList.add('is-flash');
		clearTimeout(setScene.flashT);
		setScene.flashT = setTimeout(() => journey.classList.remove('is-flash'), 1800);
	};

	function onScroll() {
		const y = window.scrollY;
		const vh = window.innerHeight;
		const max = document.documentElement.scrollHeight - vh;

		// nav state
		nav.classList.toggle('is-scrolled', y > 30);
		nav.classList.toggle('is-hidden', y > vh && y > lastY + 4 && menu.hidden);
		if (y < lastY - 4) nav.classList.remove('is-hidden');
		lastY = y;

		// current scene = the one crossing 40% of the viewport
		let idx = 0;
		sceneEls.forEach((el, i) => {
			if (el.getBoundingClientRect().top < vh * 0.4) idx = i;
		});
		setScene(sceneEls[idx].dataset.scene);

		// journey map
		const jp = clamp(y / max, 0, 1);
		journey.style.setProperty('--jp', jp * 100 + '%');
		journey.classList.toggle('is-visible', y > vh * 0.5);
		stops.forEach((s, i) => {
			s.classList.toggle('is-passed', i <= idx);
			s.classList.toggle('is-current', i === idx);
		});

		// portrait drifts like the original "samurai" scroll
		if (portrait && !reduceMotion && window.innerWidth > 960 && y < vh * 1.2) {
			portrait.style.translate = `${-y * 0.12}px ${y * 0.18}px`;
		}

		scrollPlane();
		scrollSea();
	}
	window.addEventListener('scroll', onScroll, { passive: true });
	window.addEventListener('resize', () => {
		moveIndicator(navLinks.find((a) => a.classList.contains('is-active')));
		onScroll();
	});

	/* ------------------------------------------------ orbit + projects -- */
	const orbit = $('#orbit');
	const coreEl = $('#core');
	const coreText = $('#core-text');
	const caption = $('#orbit-caption');
	const planets = $$('.planet');
	const techNames = {
		adf: 'Oracle ADF', react: 'React', ml: 'Machine Learning', cloud: 'Cloud', java: 'Java',
		next: 'Next.js', npm: 'npm', js: 'JavaScript',
	};

	// the AI core types words, like the original visualization canvas
	const core = { words: ['AI', 'ML'], idx: 0, timer: null, override: null };
	const typeWord = (word, done) => {
		clearTimeout(core.timer);
		let current = coreText.textContent;
		const erase = () => {
			if (current.length) {
				current = current.slice(0, -1);
				coreText.textContent = current;
				core.timer = setTimeout(erase, 55);
			} else type(0);
		};
		const type = (i) => {
			coreText.textContent = word.slice(0, i);
			if (i < word.length) core.timer = setTimeout(() => type(i + 1), 95);
			else if (done) core.timer = setTimeout(done, 1800);
		};
		erase();
	};
	const idleLoop = () => {
		if (core.override) return;
		core.idx = (core.idx + 1) % core.words.length;
		typeWord(core.words[core.idx], idleLoop);
	};

	whenVisible(orbit, () => {
		orbit.classList.add('is-live');
		if (!core.started) { core.started = true; core.timer = setTimeout(idleLoop, 1500); }
	}, null, 0.25);

	const focusProject = (proj) => {
		const techs = (proj.dataset.tech || '').split(',');
		orbit.classList.add('is-focus');
		planets.forEach((p) => p.classList.toggle('is-lit', techs.includes(p.dataset.tech)));
		core.override = proj.dataset.core;
		typeWord(proj.dataset.core);
		coreEl.classList.remove('is-bump');
		void coreEl.offsetWidth;
		coreEl.classList.add('is-bump');
		caption.textContent = 'Built with: ' + techs.map((t) => techNames[t]).filter(Boolean).join(' · ');
	};
	const blurProject = () => {
		orbit.classList.remove('is-focus');
		planets.forEach((p) => p.classList.remove('is-lit'));
		core.override = null;
		caption.textContent = '8 technologies in orbit';
		typeWord(core.words[core.idx], idleLoop);
	};
	$$('.project').forEach((proj) => {
		proj.addEventListener('pointerenter', () => focusProject(proj));
		proj.addEventListener('pointerleave', blurProject);
		proj.addEventListener('focusin', () => focusProject(proj));
		proj.addEventListener('focusout', blurProject);
	});

	// filters
	const filters = $$('.filter');
	const projectEls = $$('.project');
	filters.forEach((btn) => {
		// keep the counts honest
		const f = btn.dataset.filter;
		const n = f === 'all' ? projectEls.length : projectEls.filter((p) => p.dataset.cat.split(' ').includes(f)).length;
		const badge = $('span', btn);
		if (badge) badge.textContent = n;
	});
	$$('[data-project-count]').forEach((el) => (el.textContent = projectEls.length));
	filters.forEach((btn) => {
		btn.addEventListener('click', () => {
			const f = btn.dataset.filter;
			filters.forEach((b) => b.classList.toggle('is-active', b === btn));
			$$('.project').forEach((p) => {
				const cats = p.dataset.cat.split(' ');
				p.classList.toggle('is-hidden', f !== 'all' && !cats.includes(f));
				p.classList.add('is-in');
			});
		});
	});

	// featured media: CLIP prompt typing
	const clip = $('.media-clip');
	if (clip) {
		const typed = $('.media-clip__typed', clip);
		const text = typed.dataset.type;
		let started = false;
		const run = () => {
			clip.classList.remove('is-done');
			let i = 0;
			const step = () => {
				typed.textContent = text.slice(0, i++);
				if (i <= text.length) setTimeout(step, 45);
				else {
					setTimeout(() => clip.classList.add('is-done'), 300);
					setTimeout(run, 6500);
				}
			};
			step();
		};
		whenVisible(clip, () => { if (!started) { started = true; run(); } }, null, 0.4);
	}

	// featured media: colorizer split, follows the pointer, sways when idle
	const colorMedia = $('.media-color');
	if (colorMedia) {
		let hovering = false;
		let t = 0;
		colorMedia.addEventListener('pointermove', (e) => {
			hovering = true;
			const r = colorMedia.getBoundingClientRect();
			colorMedia.style.setProperty('--split', clamp(((e.clientX - r.left) / r.width) * 100, 4, 96) + '%');
		});
		colorMedia.addEventListener('pointerleave', () => (hovering = false));
		let visible = false;
		whenVisible(colorMedia, () => (visible = true), () => (visible = false), 0);
		const sway = () => {
			if (visible && !hovering && !reduceMotion) {
				t += 0.012;
				colorMedia.style.setProperty('--split', 50 + Math.sin(t) * 28 + '%');
			}
			requestAnimationFrame(sway);
		};
		sway();
	}

	/* ------------------------------------------------- the sea (skills) -- */
	const sea = $('#skills');
	const fleet = $('#fleet');
	const seaBar = $('#sea-progress');
	const lake = $('#lake');
	const pinnedSea = () => window.innerWidth > 820;

	function scrollSea() {
		if (!sea || !pinnedSea()) return;
		const r = sea.getBoundingClientRect();
		const total = sea.offsetHeight - window.innerHeight;
		const k = clamp(-r.top / total, 0, 1);
		const travel = fleet.scrollWidth + window.innerWidth * 0.1;
		// boats sail in from the right and out to the left, like the original voyage
		const x = lerp(window.innerWidth * 0.55, window.innerWidth - travel, k);
		fleet.style.transform = `translate3d(${x}px, 0, 0)`;
		if (seaBar) seaBar.style.transform = `scaleX(${k})`;
	}

	// the original lake (backend.js): clone the drop/ripple/splash and drop it
	// wherever you press, plus a steady drizzle every 300ms
	if (sea && lake) {
		const sticky = $('.sea__sticky');
		const bgr = $('#bgr');
		const template = $('#sploutch');
		const createRipples = (x, y) => {
			const r = bgr.getBoundingClientRect();
			const tx = x != null ? x - r.left : Math.random() * r.width;
			const ty = y != null ? y - r.top : (Math.random() + 0.5) * r.height * 0.5;
			const cln = template.cloneNode(true);
			cln.removeAttribute('id');
			cln.style.left = tx - 150 + 'px';
			cln.style.top = ty - 150 + 'px';
			lake.appendChild(cln);
			// remove it from the dom after a while
			setTimeout(() => cln.remove(), 4000);
		};
		sticky.addEventListener('mousedown', (e) => {
			if (e.target.closest('a, button')) return;
			createRipples(e.clientX, e.clientY);
		});
		let drizzle;
		whenVisible(sticky, () => {
			if (reduceMotion || drizzle) return;
			drizzle = setInterval(() => createRipples(), 300);
		}, () => { clearInterval(drizzle); drizzle = null; }, 0);
	}

	/* ------------------------------------------------- harbor (DevOps) -- */
	const term = $('#terminal');
	if (term) {
		const script = [
			['cmd', '$ git push origin main'],
			['out', '→ pipeline #142 triggered'],
			['cmd', '$ docker build -t api/node-server .'],
			['out', '[+] Building 18.4s (12/12) FINISHED'],
			['cmd', '$ npm test -- --ci'],
			['ok', '✓ 48 passed  ·  0 failed'],
			['cmd', '$ docker build -t ml/inference ./python'],
			['warn', '! layer cache miss: requirements.txt'],
			['ok', '✓ image ml/inference:latest  (412 MB)'],
			['cmd', '$ docker compose up -d'],
			['ok', '✓ node-server   running  :3000'],
			['ok', '✓ ml-inference  running  :8000'],
			['out', 'deployed in 1m 52s 🚀'],
		];
		let started = false;
		const run = () => {
			term.innerHTML = '';
			let line = 0;
			const next = () => {
				if (line >= script.length) {
					term.insertAdjacentHTML('beforeend', '<span class="t-cmd">$ </span><span class="t-caret"></span>');
					setTimeout(run, 5000);
					return;
				}
				const [kind, text] = script[line++];
				const span = document.createElement('span');
				span.className = 't-' + kind;
				term.appendChild(span);
				term.appendChild(document.createTextNode('\n'));
				if (kind === 'cmd') {
					let i = 0;
					const type = () => {
						span.textContent = text.slice(0, ++i);
						if (i < text.length) setTimeout(type, 28);
						else setTimeout(next, 380);
					};
					type();
				} else {
					span.textContent = text;
					setTimeout(next, 260);
				}
				term.scrollTop = term.scrollHeight;
			};
			next();
		};
		whenVisible(term, () => { if (!started) { started = true; run(); } }, null, 0.4);
	}

	// containers drop onto the whale, then sail off (original: servers → containers)
	const cargo = $('#cargo');
	if (cargo) {
		const colors = ['#ffd94a', '#66ffff', '#3261dc', '#b0e0e6', '#483d8b'];
		const slots = [[0, 0], [34, 0], [68, 0], [17, 36], [51, 36]];
		let timer = null;
		const cycle = () => {
			cargo.innerHTML = '';
			slots.forEach(([l, b], i) => {
				const box = document.createElement('span');
				box.className = 'box';
				box.style.left = l + '%';
				box.style.bottom = b + 'px';
				box.style.setProperty('--c', colors[i % colors.length]);
				box.style.animationDelay = i * 0.35 + 's';
				cargo.appendChild(box);
			});
			timer = setTimeout(() => {
				$$('.box', cargo).forEach((b, i) => setTimeout(() => b.classList.add('is-out'), i * 80));
				timer = setTimeout(cycle, 900);
			}, 4800);
		};
		whenVisible(cargo.parentElement, () => { if (!timer) cycle(); }, () => { clearTimeout(timer); timer = null; }, 0.2);
	}

	/* ------------------------------------------------- neural network -- */
	(() => {
		const canvas = $('.neural__viz canvas'); // the original #neural canvas belongs to android-elastic.js
		if (!canvas) return;
		const ctx = canvas.getContext('2d');
		const layers = [4, 6, 6, 3];
		let W, H, nodes = [], edges = [], pulses = [], running = false;
		const mouse = { x: -999, y: -999 };
		const dpr = Math.min(window.devicePixelRatio || 1, 2);

		const build = () => {
			const r = canvas.getBoundingClientRect();
			W = r.width; H = r.height;
			canvas.width = W * dpr; canvas.height = H * dpr;
			ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
			nodes = []; edges = [];
			const padX = W * 0.14, padY = H * 0.18;
			layers.forEach((count, li) => {
				const x = padX + (li * (W - padX * 2)) / (layers.length - 1);
				for (let i = 0; i < count; i++) {
					const y = padY + ((i + 0.5) * (H - padY * 2)) / count;
					nodes.push({ x, y, layer: li, glow: 0, phase: Math.random() * Math.PI * 2 });
				}
			});
			nodes.forEach((a) => nodes.forEach((b) => {
				if (b.layer === a.layer + 1) edges.push({ a, b, w: 0.3 + Math.random() * 0.7 });
			}));
		};
		const fire = (node) => {
			node.glow = 1;
			edges.filter((e) => e.a === node).forEach((e) => {
				if (Math.random() < 0.6) pulses.push({ e, t: 0, speed: 0.012 + Math.random() * 0.012 });
			});
		};
		const draw = (now) => {
			if (running) {
				ctx.clearRect(0, 0, W, H);
				// spontaneous activity from the input layer
				if (Math.random() < 0.035) fire(nodes[Math.floor(Math.random() * layers[0])]);
				edges.forEach((e) => {
					ctx.strokeStyle = `rgba(102,255,255,${0.05 + e.w * 0.07 + Math.max(e.a.glow, e.b.glow) * 0.2})`;
					ctx.lineWidth = 1;
					ctx.beginPath(); ctx.moveTo(e.a.x, e.a.y); ctx.lineTo(e.b.x, e.b.y); ctx.stroke();
				});
				pulses = pulses.filter((p) => {
					p.t += p.speed;
					if (p.t >= 1) { fire(p.e.b); return false; }
					const x = lerp(p.e.a.x, p.e.b.x, p.t), y = lerp(p.e.a.y, p.e.b.y, p.t);
					ctx.fillStyle = 'rgba(255,217,74,0.95)';
					ctx.shadowColor = '#ffd94a'; ctx.shadowBlur = 12;
					ctx.beginPath(); ctx.arc(x, y, 2.6, 0, Math.PI * 2); ctx.fill();
					ctx.shadowBlur = 0;
					return true;
				});
				if (pulses.length > 120) pulses.splice(0, pulses.length - 120);
				nodes.forEach((n) => {
					const d = Math.hypot(mouse.x - n.x, mouse.y - n.y);
					if (d < 46 && n.glow < 0.3) fire(n);
					n.glow *= 0.95;
					const base = 6 + Math.sin(now / 900 + n.phase) * 0.8;
					const r = base + n.glow * 5;
					ctx.beginPath(); ctx.arc(n.x, n.y, r + 7, 0, Math.PI * 2);
					ctx.fillStyle = `rgba(102,255,255,${0.04 + n.glow * 0.18})`; ctx.fill();
					ctx.beginPath(); ctx.arc(n.x, n.y, r, 0, Math.PI * 2);
					ctx.fillStyle = n.glow > 0.2 ? `rgba(102,255,255,${0.6 + n.glow * 0.4})` : '#1d1a4a';
					ctx.fill();
					ctx.strokeStyle = 'rgba(102,255,255,0.55)'; ctx.lineWidth = 1.2; ctx.stroke();
				});
			}
			requestAnimationFrame(draw);
		};
		canvas.addEventListener('pointermove', (e) => {
			const r = canvas.getBoundingClientRect();
			mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top;
		});
		canvas.addEventListener('pointerleave', () => { mouse.x = mouse.y = -999; });
		canvas.addEventListener('click', () => nodes.filter((n) => n.layer === 0).forEach(fire));
		whenVisible(canvas, () => (running = true), () => (running = false), 0);
		let rT;
		window.addEventListener('resize', () => { clearTimeout(rT); rT = setTimeout(build, 200); });
		build();
		requestAnimationFrame(draw);
	})();

	/* ---------------------------------------------------------- contact -- */
	const form = $('#contact-form');
	if (form) {
		form.addEventListener('submit', (e) => {
			e.preventDefault();
			const data = new FormData(form);
			let ok = true;
			['name', 'email', 'message'].forEach((k) => {
				const input = form.elements[k];
				const valid = input.value.trim() && (k !== 'email' || /\S+@\S+\.\S+/.test(input.value));
				input.closest('.field').classList.toggle('is-invalid', !valid);
				if (!valid) ok = false;
			});
			const note = $('#form-note');
			if (!ok) { note.textContent = 'Please fill in your name, a valid email and a message.'; return; }
			const subject = `${data.get('topic')}: from ${data.get('name')}`;
			const body = `${data.get('message')}\n\n— ${data.get('name')} (${data.get('email')})`;
			form.classList.add('is-sent');
			note.textContent = 'Opening your email app…';
			setTimeout(() => {
				window.location.href = `mailto:gauravgupta7916@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
				setTimeout(() => form.classList.remove('is-sent'), 1500);
			}, 700);
		});
	}

	/* -------------------------------------------- the end → back to sky -- */
	const backBtn = $('#back-to-sky');
	if (backBtn) {
		backBtn.addEventListener('click', () => {
			window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
			const waitTop = () => {
				if (window.scrollY > 4) return requestAnimationFrame(waitTop);
				introDone = false;
				startIntroFlight();
			};
			setTimeout(waitTop, 300);
		});
	}

	onScroll();
})();
