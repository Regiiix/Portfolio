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
const navBackdrop = document.querySelector('.nav-backdrop');

if (navToggle && navLinks) {
    const setMenuOpen = (requestedOpen, restoreFocus = false) => {
        const open = mobileNavigation.matches && requestedOpen;
        const focusWasInMenu = navLinks.contains(document.activeElement);
        navToggle.setAttribute('aria-expanded', String(open));
        navToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
        navLinks.classList.toggle('open', open);
        navBackdrop?.classList.toggle('open', open);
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
    navBackdrop?.addEventListener('click', () => setMenuOpen(false));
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
const setActiveNavSection = (sectionId) => {
    navItems.forEach(link => {
        const active = link.getAttribute('href') === '#' + sectionId;
        link.classList.toggle('active', active);
        if (active) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
    });
};

const activeSectionObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            setActiveNavSection(entry.target.id);
        }
    });
}, { rootMargin: '-100px 0px -55% 0px', threshold: 0 });
sections.forEach(section => activeSectionObserver.observe(section));

// Ensure Contact activates cleanly when scrolled to the bottom on tall viewports.
const lastSection = sections[sections.length - 1];
if (lastSection) {
    let scrollEdgeTicking = false;
    window.addEventListener('scroll', () => {
        if (scrollEdgeTicking) return;
        scrollEdgeTicking = true;
        requestAnimationFrame(() => {
            scrollEdgeTicking = false;
            if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 48) {
                setActiveNavSection(lastSection.id);
            }
        });
    }, { passive: true });
}

// Keep the hero readable immediately; use only the existing scroll reveals.
const revealElements = document.querySelectorAll(
    '.section-header, .subsection-title, .project-card, .project-row, .about-text, .about-stats, .contact-content, .skill-row, .credential-row, .timeline-item, .activity-item, .achievement-item'
);
const revealObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            entry.target.classList.add('visible');
            revealObserver.unobserve(entry.target);
        }
    });
}, { threshold: 0.01, rootMargin: '0px' });

if (!motionPreference.matches) {
    revealElements.forEach(element => {
        element.classList.add('fade-in');
        revealObserver.observe(element);
    });
}

motionPreference.addEventListener('change', event => {
    if (!event.matches) return;
    revealObserver.disconnect();
    revealElements.forEach(element => element.classList.add('visible'));
});

// Native modal dialogs provide keyboard containment and screen-reader semantics.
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
            : [previewButton];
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

const backToTop = document.querySelector('.back-to-top');
if (backToTop) {
    const updateBackToTop = () => backToTop.classList.toggle('visible', window.scrollY > 500);
    window.addEventListener('scroll', updateBackToTop, { passive: true });
    updateBackToTop();
    backToTop.addEventListener('click', () => {
        window.scrollTo({ top: 0, behavior: motionPreference.matches ? 'instant' : 'smooth' });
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
