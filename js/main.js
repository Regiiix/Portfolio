const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');

// Keep the service worker scoped to this portfolio, including GitHub Pages.
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' })
            .catch(error => console.warn('Service worker registration failed:', error));
    });
}

const yearEl = document.getElementById('year');
if (yearEl) yearEl.textContent = new Date().getFullYear();

// Live Maasin City (Asia/Manila) clock in top utility bar.
const localClock = document.getElementById('local-clock');
if (localClock) {
    const formatter = new Intl.DateTimeFormat('en-US', {
        timeZone: 'Asia/Manila',
        hour: '2-digit',
        minute: '2-digit'
    });
    const updateClock = () => {
        localClock.textContent = `Maasin City, PH · ${formatter.format(new Date())} PHT`;
    };
    updateClock();
    setInterval(updateClock, 30000);
}

// Live Network-Pulse Canvas in Hero (pauses off-screen or when tab hidden).
const signalCanvas = document.getElementById('signal-canvas');
const heroSection = document.getElementById('home');
if (signalCanvas && heroSection) {
    const ctx = signalCanvas.getContext('2d');
    if (ctx) {
        let width = 0;
        let height = 0;
        let dpr = 1;
        let animationFrame = 0;
        let isVisible = true;
        const pointer = { x: -9999, y: -9999, active: false };

        const nodeCount = 26;
        const nodes = Array.from({ length: nodeCount }, (_, i) => ({
            x: ((i * 73) % 100) / 100,
            y: ((i * 41 + 17) % 100) / 100,
            vx: ((i % 2 === 0 ? 1 : -1) * (0.00018 + (i % 5) * 0.00004)),
            vy: ((i % 3 === 0 ? -1 : 1) * (0.00014 + (i % 4) * 0.00004))
        }));

        const packets = Array.from({ length: 6 }, (_, i) => ({
            edgeOffset: i,
            progress: (i * 0.17) % 1,
            speed: 0.0045 + (i % 3) * 0.0014
        }));

        const resizeCanvas = () => {
            dpr = Math.min(window.devicePixelRatio || 1, 2);
            const rect = heroSection.getBoundingClientRect();
            width = rect.width;
            height = rect.height;
            signalCanvas.width = Math.max(1, Math.floor(width * dpr));
            signalCanvas.height = Math.max(1, Math.floor(height * dpr));
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        };

        const renderSignalFrame = (animate) => {
            if (!width || !height) return;
            ctx.clearRect(0, 0, width, height);

            if (animate) {
                for (const node of nodes) {
                    node.x += node.vx;
                    node.y += node.vy;
                    if (node.x < 0.04 || node.x > 0.96) node.vx *= -1;
                    if (node.y < 0.08 || node.y > 0.92) node.vy *= -1;
                }
            }

            const linkDist = Math.min(width, height) * 0.34;
            const edges = [];

            for (let i = 0; i < nodes.length; i++) {
                const ax = nodes[i].x * width;
                const ay = nodes[i].y * height;
                for (let j = i + 1; j < nodes.length; j++) {
                    const bx = nodes[j].x * width;
                    const by = nodes[j].y * height;
                    const dist = Math.hypot(bx - ax, by - ay);
                    if (dist < linkDist) {
                        edges.push([ax, ay, bx, by, dist]);
                        const alpha = (1 - dist / linkDist) * 0.2;
                        ctx.strokeStyle = `rgba(56, 189, 248, ${alpha.toFixed(3)})`;
                        ctx.lineWidth = 1;
                        ctx.beginPath();
                        ctx.moveTo(ax, ay);
                        ctx.lineTo(bx, by);
                        ctx.stroke();
                    }
                }
            }

            if (edges.length > 0 && animate) {
                for (const packet of packets) {
                    packet.progress = (packet.progress + packet.speed) % 1;
                    const edge = edges[(packet.edgeOffset * 3) % edges.length];
                    const px = edge[0] + (edge[2] - edge[0]) * packet.progress;
                    const py = edge[1] + (edge[3] - edge[1]) * packet.progress;
                    ctx.fillStyle = 'rgba(56, 189, 248, 0.72)';
                    ctx.beginPath();
                    ctx.arc(px, py, 2.1, 0, Math.PI * 2);
                    ctx.fill();
                }
            }

            for (const node of nodes) {
                const nx = node.x * width;
                const ny = node.y * height;
                const d = pointer.active ? Math.hypot(pointer.x - nx, pointer.y - ny) : 9999;
                const near = d < 160;
                ctx.fillStyle = near ? 'rgba(56, 189, 248, 0.7)' : 'rgba(148, 163, 184, 0.32)';
                ctx.beginPath();
                ctx.arc(nx, ny, near ? 2.4 : 1.6, 0, Math.PI * 2);
                ctx.fill();
            }
        };

        const loop = () => {
            if (!isVisible || document.hidden || motionPreference.matches) {
                animationFrame = 0;
                return;
            }
            renderSignalFrame(true);
            animationFrame = requestAnimationFrame(loop);
        };

        const startOrDrawOnce = () => {
            cancelAnimationFrame(animationFrame);
            if (motionPreference.matches) {
                renderSignalFrame(false);
            } else if (isVisible && !document.hidden) {
                animationFrame = requestAnimationFrame(loop);
            }
        };

        resizeCanvas();
        startOrDrawOnce();

        window.addEventListener('resize', () => {
            resizeCanvas();
            if (motionPreference.matches) renderSignalFrame(false);
        }, { passive: true });

        if (finePointer.matches) {
            heroSection.addEventListener('pointermove', event => {
                const rect = heroSection.getBoundingClientRect();
                pointer.x = event.clientX - rect.left;
                pointer.y = event.clientY - rect.top;
                pointer.active = true;
            }, { passive: true });
            heroSection.addEventListener('pointerleave', () => {
                pointer.active = false;
            });
        }

        const heroObserver = new IntersectionObserver(entries => {
            isVisible = Boolean(entries[0]?.isIntersecting);
            startOrDrawOnce();
        }, { threshold: 0.05 });
        heroObserver.observe(heroSection);

        document.addEventListener('visibilitychange', startOrDrawOnce);
        motionPreference.addEventListener('change', startOrDrawOnce);
    }
}

// Subtle 3D tilt on hero portrait for fine pointers.
const portraitFrame = document.querySelector('.hero-portrait-frame');
if (portraitFrame && finePointer.matches && !motionPreference.matches) {
    portraitFrame.addEventListener('pointermove', event => {
        if (motionPreference.matches) return;
        const rect = portraitFrame.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width - 0.5;
        const y = (event.clientY - rect.top) / rect.height - 0.5;
        portraitFrame.style.transform = `rotateX(${(-y * 7).toFixed(2)}deg) rotateY(${(x * 7).toFixed(2)}deg)`;
    });
    portraitFrame.addEventListener('pointerleave', () => {
        portraitFrame.style.transform = '';
    });
}

// Floating dock active section scroll-spy + bottom fallback.
const dockLinks = document.querySelectorAll('.floating-dock .dock-link');
const sections = document.querySelectorAll('main section[id]');
const setActiveDockSection = (sectionId) => {
    dockLinks.forEach(link => {
        const active = link.getAttribute('href') === '#' + sectionId;
        link.classList.toggle('active', active);
        if (active) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
    });
};

const activeSectionObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            setActiveDockSection(entry.target.id);
        }
    });
}, { rootMargin: '-90px 0px -55% 0px', threshold: 0 });
sections.forEach(section => activeSectionObserver.observe(section));

const lastSection = sections[sections.length - 1];
if (lastSection) {
    let ticking = false;
    window.addEventListener('scroll', () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(() => {
            ticking = false;
            if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 48) {
                setActiveDockSection(lastSection.id);
            }
        });
    }, { passive: true });
}

// Domain Filter Toolbar in Selected Work.
const filterButtons = document.querySelectorAll('.filter-chip[data-filter]');
const stackDeck = document.querySelector('.stack-deck');
const stackPlates = document.querySelectorAll('.stack-plate[data-domains]');
const filterStatus = document.getElementById('work-filter-status');

if (filterButtons.length && stackPlates.length) {
    filterButtons.forEach(button => {
        button.addEventListener('click', () => {
            const filter = button.dataset.filter || 'all';
            filterButtons.forEach(btn => btn.setAttribute('aria-pressed', String(btn === button)));

            let visibleIndex = 0;
            stackPlates.forEach(plate => {
                const domains = (plate.dataset.domains || '').split(/\s+/);
                const matches = filter === 'all' || domains.includes(filter);
                plate.hidden = !matches;
                if (matches) {
                    plate.style.setProperty('--plate-index', String(visibleIndex));
                    visibleIndex++;
                }
            });

            stackDeck?.classList.toggle('is-filtered', filter !== 'all');

            if (filterStatus) {
                const label = filter === 'all' ? 'all' : button.textContent.trim();
                filterStatus.textContent = filter === 'all'
                    ? `Showing all ${visibleIndex} engineering projects and network labs`
                    : `Showing ${visibleIndex} project${visibleIndex === 1 ? '' : 's'} matching ${label}`;
            }
        });
    });
}

// Instant Ctrl+K / Cmd+K Command Palette (zero-latency keyboard feel).
const cmdDialog = document.getElementById('command-palette');
const cmdInput = document.getElementById('cmd-input');
const cmdResults = document.getElementById('cmd-results');

const commands = [
    { group: 'Projects', label: 'WattWatch (IoT Energy Monitor)', sub: 'Jump to #work', action: () => scrollToTarget('#work') },
    { group: 'Projects', label: 'WattWatch Case Study', sub: 'Open Case Study', action: () => document.getElementById('wattwatch-case-study')?.showModal() },
    { group: 'Projects', label: 'AutoClip Studio (Python / FFmpeg)', sub: 'GitHub Repo', url: 'https://github.com/Regiiix/local-video-clipper' },
    { group: 'Projects', label: 'Cisco Packet Tracer Network Labs', sub: 'Inspect Topology', action: () => document.getElementById('packet-tracer-preview')?.click() },
    { group: 'Projects', label: 'ClearSpend (Next.js / TypeScript)', sub: 'Live Demo', url: 'https://clearspend-ph.vercel.app/' },
    { group: 'Projects', label: 'Interactive Pomodoro Zen Space', sub: 'Live Demo', url: 'https://pomodoro-space.vercel.app/' },
    { group: 'Verified Credentials', label: 'Verify PhilNITS IP Passer', sub: 'philnits.org', url: 'https://philnits.org/passers-ip/' },
    { group: 'Verified Credentials', label: 'Verify Introduction to Modern AI', sub: 'Credly', url: 'https://www.credly.com/badges/b2c08c21-ab53-4bdf-8c42-9d5e8437c0b8/public_url' },
    { group: 'Verified Credentials', label: 'Verify Prompt Like an Engineer', sub: 'Credly', url: 'https://www.credly.com/badges/e307f0ec-96ec-415c-98dd-b842e8928870/public_url' },
    { group: 'Verified Credentials', label: 'Verify Operating Systems Support', sub: 'Credly', url: 'https://www.credly.com/badges/94b6d583-4962-409c-85f2-afc67b01527c/public_url' },
    { group: 'Verified Credentials', label: 'Verify Computer Hardware Basics', sub: 'Credly', url: 'https://www.credly.com/badges/e176bbd8-3655-48fc-b128-3f6b41d71d0b/public_url' },
    { group: 'Sections & Actions', label: 'Download Resume (PDF)', sub: 'Resume.pdf', url: 'assets/Resume.pdf?v=20261210' },
    { group: 'Sections & Actions', label: 'Copy Email (reginaldcano@gmail.com)', sub: 'Clipboard', action: () => document.querySelector('#contact .copy-button')?.click() },
    { group: 'Sections & Actions', label: 'About & Freelance Experience', sub: '#about', action: () => scrollToTarget('#about') },
    { group: 'Sections & Actions', label: 'Technical Skills Ledger', sub: '#skills', action: () => scrollToTarget('#skills') },
    { group: 'Sections & Actions', label: 'Leadership & Recognition', sub: '#leadership', action: () => scrollToTarget('#leadership') },
    { group: 'Profiles', label: 'GitHub — @Regiiix', sub: 'github.com', url: 'https://github.com/Regiiix' },
    { group: 'Profiles', label: 'LinkedIn — Reginald Cano', sub: 'linkedin.com', url: 'https://www.linkedin.com/in/reginald-cano/' }
];

function scrollToTarget(selector) {
    const el = document.querySelector(selector);
    if (!el) return;
    el.scrollIntoView({ behavior: motionPreference.matches ? 'instant' : 'smooth' });
}

if (cmdDialog && cmdInput && cmdResults) {
    let filteredCommands = [...commands];
    let selectedIndex = 0;

    const executeCommand = (item) => {
        if (!item) return;
        cmdDialog.close();
        if (item.url) {
            window.open(item.url, '_blank', 'noopener,noreferrer');
        } else if (typeof item.action === 'function') {
            item.action();
        }
    };

    const renderCommands = () => {
        const query = cmdInput.value.trim().toLowerCase();
        filteredCommands = query
            ? commands.filter(c => c.label.toLowerCase().includes(query) || c.sub.toLowerCase().includes(query) || c.group.toLowerCase().includes(query))
            : [...commands];

        selectedIndex = 0;
        cmdResults.replaceChildren();

        if (!filteredCommands.length) {
            const empty = document.createElement('p');
            empty.className = 'cmd-empty';
            empty.textContent = `No matches for "${cmdInput.value.trim()}"`;
            cmdResults.append(empty);
            return;
        }

        let currentGroup = '';
        filteredCommands.forEach((item, index) => {
            if (item.group !== currentGroup) {
                currentGroup = item.group;
                const heading = document.createElement('div');
                heading.className = 'cmd-group-label';
                heading.textContent = currentGroup;
                cmdResults.append(heading);
            }
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'cmd-item';
            btn.setAttribute('role', 'option');
            btn.setAttribute('aria-selected', String(index === selectedIndex));
            btn.dataset.index = String(index);

            const title = document.createElement('span');
            title.textContent = item.label;
            const sub = document.createElement('span');
            sub.className = 'cmd-item-sub';
            sub.textContent = item.sub;
            btn.append(title, sub);

            btn.addEventListener('mouseenter', () => updateSelection(index));
            btn.addEventListener('click', () => executeCommand(item));
            cmdResults.append(btn);
        });
    };

    const updateSelection = (nextIndex) => {
        if (!filteredCommands.length) return;
        selectedIndex = (nextIndex + filteredCommands.length) % filteredCommands.length;
        const buttons = cmdResults.querySelectorAll('.cmd-item');
        buttons.forEach((btn, idx) => {
            const active = idx === selectedIndex;
            btn.setAttribute('aria-selected', String(active));
            if (active) btn.scrollIntoView({ block: 'nearest' });
        });
    };

    const openPalette = () => {
        if (cmdDialog.open) return;
        cmdInput.value = '';
        renderCommands();
        cmdDialog.showModal();
        cmdInput.focus({ preventScroll: true });
    };

    document.querySelectorAll('[data-open-palette]').forEach(btn => {
        btn.addEventListener('click', openPalette);
    });

    document.addEventListener('keydown', event => {
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
            event.preventDefault();
            if (cmdDialog.open) cmdDialog.close();
            else openPalette();
        }
    });

    cmdInput.addEventListener('input', renderCommands);
    cmdInput.addEventListener('keydown', event => {
        if (event.key === 'ArrowDown') {
            event.preventDefault();
            updateSelection(selectedIndex + 1);
        } else if (event.key === 'ArrowUp') {
            event.preventDefault();
            updateSelection(selectedIndex - 1);
        } else if (event.key === 'Enter') {
            event.preventDefault();
            executeCommand(filteredCommands[selectedIndex]);
        }
    });
}

// Native modal dialogs with gallery navigation & keyboard controls.
const imageDialog = document.getElementById('image-modal');
const modalImage = document.getElementById('lightbox-img');
const modalTitle = document.getElementById('image-modal-title');
const modalCounter = document.getElementById('image-modal-counter');
const modalClose = imageDialog?.querySelector('.modal-close');
const modalPrev = imageDialog?.querySelector('.modal-prev');
const modalNext = imageDialog?.querySelector('.modal-next');
let imageTrigger = null;
let activeGallery = [];
let activeGalleryIndex = -1;

if (imageDialog && modalImage && modalTitle && modalClose) {
    const renderPreviewSlide = (previewButton) => {
        const image = previewButton?.querySelector('img');
        if (!image) return;
        const fullSrc = image.dataset.fullSrc || image.currentSrc || image.src;
        modalImage.src = fullSrc;
        modalImage.alt = image.alt;
        modalImage.hidden = false;
        const caption = previewButton.closest('figure')?.querySelector('figcaption')?.textContent?.trim();
        modalTitle.textContent = caption || image.alt || 'Image preview';

        const hasMultiple = activeGallery.length > 1;
        if (modalPrev) modalPrev.hidden = !hasMultiple;
        if (modalNext) modalNext.hidden = !hasMultiple;
        if (modalCounter) {
            modalCounter.hidden = !hasMultiple;
            modalCounter.textContent = hasMultiple ? `${activeGalleryIndex + 1} / ${activeGallery.length}` : '';
        }
    };

    const stepPreviewSlide = (delta) => {
        if (activeGallery.length < 2) return;
        activeGalleryIndex = (activeGalleryIndex + delta + activeGallery.length) % activeGallery.length;
        renderPreviewSlide(activeGallery[activeGalleryIndex]);
    };

    const openPreviewModal = (previewButton, triggerElement = previewButton) => {
        if (!previewButton?.querySelector('img')) return;
        imageTrigger = triggerElement;
        const group = previewButton.dataset.gallery;
        activeGallery = group
            ? Array.from(document.querySelectorAll(`.image-preview[data-gallery="${group}"]`))
                .filter(btn => !btn.closest('.stack-plate[hidden]'))
            : [previewButton];
        if (!activeGallery.length) activeGallery = [previewButton];
        activeGalleryIndex = Math.max(0, activeGallery.indexOf(previewButton));
        renderPreviewSlide(previewButton);
        imageDialog.showModal();
        modalClose.focus({ preventScroll: true });
    };

    document.querySelectorAll('.image-preview').forEach(button => {
        button.addEventListener('click', () => openPreviewModal(button));
    });

    document.querySelectorAll('[data-open-preview]').forEach(button => {
        button.addEventListener('click', () => {
            const targetPreview = document.getElementById(button.getAttribute('data-open-preview'));
            if (targetPreview) openPreviewModal(targetPreview, button);
        });
    });

    modalPrev?.addEventListener('click', () => stepPreviewSlide(-1));
    modalNext?.addEventListener('click', () => stepPreviewSlide(1));
    modalClose.addEventListener('click', () => imageDialog.close());

    document.addEventListener('keydown', event => {
        if (!imageDialog.open || activeGallery.length < 2) return;
        if (event.key === 'ArrowLeft') {
            event.preventDefault();
            stepPreviewSlide(-1);
        } else if (event.key === 'ArrowRight') {
            event.preventDefault();
            stepPreviewSlide(1);
        }
    });

    imageDialog.addEventListener('close', () => {
        modalImage.hidden = true;
        modalImage.removeAttribute('src');
        activeGallery = [];
        activeGalleryIndex = -1;
        imageTrigger?.focus({ preventScroll: true });
        imageTrigger = null;
    });
}

// Progressive fallback for browsers missing Invoker Commands or dialog closedby="any".
if (!('commandForElement' in HTMLButtonElement.prototype)) {
    document.querySelectorAll('[data-open-dialog]').forEach(button => {
        button.addEventListener('click', () => {
            const dialog = document.getElementById(button.getAttribute('data-open-dialog'));
            dialog?.showModal();
        });
    });
}

if (!('closedBy' in HTMLDialogElement.prototype)) {
    const isOutsideDialog = (event, dialog) => {
        const rect = dialog.getBoundingClientRect();
        return event.clientX < rect.left || event.clientX > rect.right ||
               event.clientY < rect.top || event.clientY > rect.bottom;
    };
    document.querySelectorAll('dialog[closedby="any"]').forEach(dialog => {
        let pressedOutside = false;
        dialog.addEventListener('pointerdown', event => {
            pressedOutside = isOutsideDialog(event, dialog);
        });
        dialog.addEventListener('pointerup', event => {
            if (pressedOutside && isOutsideDialog(event, dialog)) {
                dialog.close();
            }
            pressedOutside = false;
        });
    });
}

// Accessible copy button using Invoker Commands with progressive fallback.
const copyTimers = new WeakMap();
let lastCopyMessage = '';

function legacyCopy(text) {
    const previousFocus = document.activeElement;
    const field = Object.assign(document.createElement('textarea'), { value: text });
    field.setAttribute('readonly', '');
    field.style.cssText = 'position:fixed;inset-block-start:0;opacity:0';
    document.body.append(field);
    field.select();
    try {
        return document.execCommand('copy');
    } finally {
        field.remove();
        previousFocus?.focus({ preventScroll: true });
    }
}

function reportCopyState(button, ok) {
    const tip = button.nextElementSibling;
    const label = button.querySelector('.copy-label');
    clearTimeout(copyTimers.get(button));
    button.removeAttribute('data-copied');
    button.removeAttribute('data-failed');

    let message = ok ? 'Copied' : 'Copy failed';
    if (message === lastCopyMessage) message += '\u00A0';
    lastCopyMessage = message;

    if (tip) tip.textContent = '';
    if (label) label.textContent = ok ? 'Copied' : 'Copy Email';
    void button.offsetWidth;
    button.setAttribute(ok ? 'data-copied' : 'data-failed', '');
    if (tip) requestAnimationFrame(() => { tip.textContent = message; });

    copyTimers.set(button, setTimeout(() => {
        button.removeAttribute('data-copied');
        button.removeAttribute('data-failed');
        if (label) label.textContent = 'Copy Email';
        if (tip) tip.textContent = '';
    }, 2000));
}

async function copyTargetText(button, target) {
    const text = target.matches('input, textarea') ? target.value : target.innerText.trim();
    if (!text) return;
    try {
        if (!navigator.clipboard?.writeText) throw new Error('Clipboard API unavailable');
        await navigator.clipboard.writeText(text);
        reportCopyState(button, true);
    } catch {
        reportCopyState(button, legacyCopy(text));
    }
}

document.addEventListener('command', event => {
    if (event.command === '--copy' && event.source && event.target) {
        copyTargetText(event.source, event.target);
    }
}, true);

if (!('CommandEvent' in window)) {
    document.addEventListener('click', event => {
        if (event.defaultPrevented) return;
        const button = event.target.closest('button[command="--copy"]');
        if (!button) return;
        const target = document.getElementById(button.getAttribute('commandfor'));
        if (target) copyTargetText(button, target);
    });
}
