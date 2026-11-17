const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
const mobileNavigation = window.matchMedia('(max-width: 768px)');

// Keep the service worker scoped to this portfolio, including GitHub Pages.
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' })
            .catch(error => console.warn('Service worker registration failed:', error));
    });
}

const yearEl = document.getElementById('year');
if (yearEl) yearEl.textContent = new Date().getFullYear();

// A closed mobile panel is also hidden from keyboard and assistive technology.
const navToggle = document.querySelector('.nav-toggle');
const navLinks = document.querySelector('.nav-links');

if (navToggle && navLinks) {
    const setMenuOpen = (requestedOpen, restoreFocus = false) => {
        const open = mobileNavigation.matches && requestedOpen;
        const focusWasInMenu = navLinks.contains(document.activeElement);
        navToggle.setAttribute('aria-expanded', String(open));
        navToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
        navLinks.classList.toggle('open', open);
        navLinks.inert = mobileNavigation.matches && !open;

        if (mobileNavigation.matches) {
            navLinks.setAttribute('aria-hidden', String(!open));
        } else {
            navLinks.removeAttribute('aria-hidden');
        }

        if (restoreFocus || (mobileNavigation.matches && !open && focusWasInMenu)) {
            navToggle.focus({ preventScroll: true });
        }
        if (open) navLinks.querySelector('a')?.focus({ preventScroll: true });
    };

    setMenuOpen(false);
    navToggle.addEventListener('click', () => {
        setMenuOpen(navToggle.getAttribute('aria-expanded') !== 'true');
    });
    navLinks.querySelectorAll('a').forEach(link => {
        link.addEventListener('click', () => setMenuOpen(false));
    });
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && navToggle.getAttribute('aria-expanded') === 'true') {
            setMenuOpen(false, true);
        }
    });
    document.addEventListener('pointerdown', event => {
        if (navToggle.getAttribute('aria-expanded') === 'true' &&
            !navLinks.contains(event.target) && !navToggle.contains(event.target)) {
            setMenuOpen(false);
        }
    });
    document.addEventListener('focusin', event => {
        if (navToggle.getAttribute('aria-expanded') === 'true' &&
            !navLinks.contains(event.target) && event.target !== navToggle) {
            setMenuOpen(false);
        }
    });
    mobileNavigation.addEventListener('change', () => setMenuOpen(false));
}

// Highlight the section currently being read.
const navItems = document.querySelectorAll('.nav-links a');
const sections = document.querySelectorAll('section[id]');
const activeSectionObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            navItems.forEach(link => {
                const active = link.getAttribute('href') === '#' + entry.target.id;
                link.classList.toggle('active', active);
                if (active) link.setAttribute('aria-current', 'location');
                else link.removeAttribute('aria-current');
            });
        }
    });
}, { rootMargin: '-100px 0px -55% 0px', threshold: 0 });
sections.forEach(section => activeSectionObserver.observe(section));

// Keep the hero readable immediately; use only the existing scroll reveals.
const revealElements = document.querySelectorAll(
    '.section-header, .project-card, .about-text, .about-stats, .contact-content, .skill-category, .detail-card'
);
const revealObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            entry.target.classList.add('visible');
            revealObserver.unobserve(entry.target);
        }
    });
}, { threshold: 0.1, rootMargin: '0px 0px -50px 0px' });

if (!motionPreference.matches) {
    revealElements.forEach(element => {
        element.classList.add('fade-in');
        revealObserver.observe(element);
    });
}

// Reduced motion keeps every counter at its final, readable value.
const statValues = new Map(
    [...document.querySelectorAll('.stat-number')].map(element => [element, element.textContent])
);
const statTimers = new Map();
const statsObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        statsObserver.unobserve(entry.target);
        if (motionPreference.matches) return;

        const element = entry.target;
        const finalText = statValues.get(element);
        const match = finalText.match(/\d+/);
        if (!match) return;
        const target = Number(match[0]);
        const suffix = finalText.replace(/\d+/, '');
        const startedAt = performance.now();
        const timer = window.setInterval(() => {
            const progress = Math.min((performance.now() - startedAt) / 1200, 1);
            element.textContent = Math.floor(target * progress) + suffix;
            if (progress === 1) {
                clearInterval(timer);
                statTimers.delete(element);
                element.textContent = finalText;
            }
        }, 40);
        statTimers.set(element, timer);
    });
}, { threshold: 0.5 });

if (!motionPreference.matches) statValues.forEach((value, element) => statsObserver.observe(element));
motionPreference.addEventListener('change', event => {
    if (!event.matches) return;
    revealObserver.disconnect();
    revealElements.forEach(element => element.classList.add('visible'));
    statsObserver.disconnect();
    statTimers.forEach(timer => clearInterval(timer));
    statTimers.clear();
    statValues.forEach((value, element) => { element.textContent = value; });
});

// Native modal dialogs provide keyboard containment and screen-reader semantics.
const imageDialog = document.getElementById('image-modal');
const modalImage = document.getElementById('lightbox-img');
const modalTitle = document.getElementById('image-modal-title');
const modalClose = imageDialog?.querySelector('.modal-close');
let imageTrigger = null;
let previousBodyOverflow = '';

if (imageDialog && modalImage && modalTitle && modalClose) {
    document.querySelectorAll('.image-preview').forEach(button => {
        button.addEventListener('click', () => {
            const image = button.querySelector('img');
            if (!image) return;
            imageTrigger = button;
            modalImage.src = image.currentSrc || image.src;
            modalImage.alt = image.alt;
            modalImage.hidden = false;
            modalTitle.textContent = image.alt || 'Image preview';
            previousBodyOverflow = document.body.style.overflow;
            document.body.style.overflow = 'hidden';
            imageDialog.showModal();
            modalClose.focus({ preventScroll: true });
        });
    });

    modalClose.addEventListener('click', () => imageDialog.close());
    imageDialog.addEventListener('click', event => {
        if (event.target === imageDialog) imageDialog.close();
    });
    imageDialog.addEventListener('close', () => {
        modalImage.hidden = true;
        modalImage.removeAttribute('src');
        document.body.style.overflow = previousBodyOverflow;
        imageTrigger?.focus({ preventScroll: true });
        imageTrigger = null;
    });
}

const backToTop = document.querySelector('.back-to-top');
if (backToTop) {
    const updateBackToTop = () => backToTop.classList.toggle('visible', window.scrollY > 500);
    window.addEventListener('scroll', updateBackToTop, { passive: true });
    updateBackToTop();
    backToTop.addEventListener('click', () => {
        window.scrollTo({ top: 0, behavior: motionPreference.matches ? 'instant' : 'smooth' });
    });
}
