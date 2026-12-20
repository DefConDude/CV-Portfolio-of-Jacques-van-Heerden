/****************************************************************/
/* Jacques van Heerden (35317906) - Responsive Detection       */
/****************************************************************/
/* Single source of truth for the layout mode. This query must match the
   book-view media query in style.css, otherwise the page-turn scripting
   would run against the stacked layout. */
const BOOK_LAYOUT_QUERY = '(min-width: 1024px) and (min-aspect-ratio: 1/1)';

const isBookLayout = () => window.matchMedia(BOOK_LAYOUT_QUERY).matches;

/* The mobile single-page flip book and the small-viewport scroll-stack
   fallback. These two queries mirror the CSS media blocks exactly and, with
   BOOK_LAYOUT_QUERY, partition every viewport into exactly one mode.
   Keep these in sync with the matching @media blocks in style.css. */
const MOBILE_BOOK_QUERY =
    '(min-height: 480px) and (max-width: 1023px),' +
    '(min-height: 480px) and (max-aspect-ratio: 999/1000)';
const isMobileBookLayout = () => window.matchMedia(MOBILE_BOOK_QUERY).matches;

const SCROLL_FALLBACK_QUERY =
    '(max-height: 479px) and (max-width: 1023px),' +
    '(max-height: 479px) and (max-aspect-ratio: 999/1000)';
const isScrollFallback = () => window.matchMedia(SCROLL_FALLBACK_QUERY).matches;

/****************************************************************/
/* Jacques van Heerden (35317906) - Page Registry               */
/****************************************************************/
const pages = Array.from(document.querySelectorAll('.book-page.page-right'));

/* The CSS flip transition is `transform 1s` on the pages and cover. The
   reference book (3D Portfolio Website) matched here deliberately does NOT wait
   the full second before restacking or before releasing the next page — that
   overlap is what gives the intro its flowing, rippling "fan" of pages rather
   than rigid one-at-a-time turns.

   RESTACK_MS: how long after a page starts flipping we update its z-index.
   The reference restacks at the halfway point (500ms); mid-flip the page is
   edge-on so the swap is invisible, and it keeps the cascade feeling light.

   STAGGER_MS: gap between the start of one page's flip and the next during a
   bulk open/close. The reference uses 200ms, so several pages are in motion at
   once and ripple over each other. This is the look to reproduce. */
const FLIP_MS = 1000;
const RESTACK_MS = 500;
const STAGGER_MS = 200;

/* A closed book stacks page 1 on top; an opened one stacks the last turned
   page on top. Separating the two keeps the arrows and the bulk animations
   from fighting over z-index. */
const closedZIndex = (index) => 10 + (pages.length - 1 - index);
/* Opened pages start at 21 so a turned page always sits ABOVE the profile
   spread (which rests at z-index 20). A tie let DOM order decide and could
   leave the profile's buttons unclickable behind a just-turned page. */
const openedZIndex = (index) => 21 + index;

function openPage(pageEl, index) {
    pageEl.classList.add('turn');
    setTimeout(() => {
        pageEl.style.zIndex = openedZIndex(index);
    }, RESTACK_MS);
}

function closePage(pageEl, index, restackMs = RESTACK_MS) {
    pageEl.classList.remove('turn');
    setTimeout(() => {
        pageEl.style.zIndex = closedZIndex(index);
    }, restackMs);
}

/****************************************************************/
/* Jacques van Heerden (35317906) - Page Turning Functions     */
/****************************************************************/
const pageTurnBtn = document.querySelectorAll('.nextprev-btn');

pageTurnBtn.forEach((el) => {
    const turnPage = () => {
        if (!isBookLayout()) return;

        const pageEl = document.getElementById(el.getAttribute('data-page'));
        if (!pageEl) return;

        const index = pages.indexOf(pageEl);
        if (index === -1) return;

        if (pageEl.classList.contains('turn')) {
            closePage(pageEl, index);
        } else {
            openPage(pageEl, index);
        }
    };

    el.addEventListener('click', turnPage);

    // The arrows are spans, so they need explicit keyboard handling.
    el.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ' || event.key === 'Spacebar') {
            event.preventDefault();
            turnPage();
        }
    });
});

/****************************************************************/
/* Jacques van Heerden (35317906) - Bulk Open / Close          */
/****************************************************************/
/* Opens every sheet in order, front to back, with a short 200ms stagger so the
   flips overlap into a flowing fan — matching the reference book. Returns the
   timestamp at which the last sheet has finished its full flip. */
function openBook(startDelay = 100) {
    pages.forEach((pageEl, index) => {
        setTimeout(() => openPage(pageEl, index), startDelay + (index + 1) * STAGGER_MS);
    });
    return startDelay + pages.length * STAGGER_MS + FLIP_MS;
}

/* Closes every sheet from the back forwards with the same 200ms stagger,
   ending on the profile spread. Walking a reversed copy avoids the index
   bookkeeping (the reference's double-decrement reverseIndex) that left pages
   stranded whenever the page count changed. Returns the timestamp at which the
   last sheet has finished its full flip. */
function closeBook(startDelay = 0, stagger = STAGGER_MS, flipMs = FLIP_MS) {
    pages
        .slice()
        .reverse()
        .forEach((pageEl, step) => {
            const index = pages.length - 1 - step;
            // Restack at the flip's halfway point, when the page is edge-on.
            setTimeout(() => closePage(pageEl, index, flipMs / 2), startDelay + (step + 1) * stagger);
        });

    return startDelay + pages.length * stagger + flipMs;
}

/****************************************************************/
/* Jacques van Heerden (35317906) - Contact Me Button          */
/****************************************************************/
const contactMeBtn = document.querySelector('.btn.contact-me');

if (contactMeBtn) {
    contactMeBtn.addEventListener('click', (event) => {
        // In the stacked layout the anchor should just scroll to the section.
        if (!isBookLayout()) return;
        event.preventDefault();
        openBook();
    });
}

/****************************************************************/
/* Jacques van Heerden (35317906) - Back to Profile Button     */
/****************************************************************/
const backProfileBtn = document.querySelector('.back-profile');

if (backProfileBtn) {
    backProfileBtn.addEventListener('click', (event) => {
        if (!isBookLayout()) return;
        event.preventDefault();
        closeBook();
    });
}

/****************************************************************/
/* Jacques van Heerden (35317906) - Opening Animations         */
/****************************************************************/
/* The markup ships with every page turned so the closed cover is all that
   shows on load. The fancy intro (cover opens, pages fan closed one at a time,
   land on the profile) is a lovely first impression but it takes several
   seconds and gets repetitive on every refresh. So we only play it once per
   browser session and skip straight to the open profile on later visits. */
const INTRO_SEEN_KEY = 'jvh-intro-played';

/* sessionStorage can throw in private mode or when storage is blocked, so both
   helpers fail safe: if we cannot read the flag we simply play the intro. */
function introAlreadyPlayed() {
    try {
        return sessionStorage.getItem(INTRO_SEEN_KEY) === '1';
    } catch (_) {
        return false;
    }
}

function markIntroPlayed() {
    try {
        sessionStorage.setItem(INTRO_SEEN_KEY, '1');
    } catch (_) {
        /* no-op: worst case the intro plays again next load */
    }
}

/* Snaps the book to the exact state the intro ends on — cover flipped out of
   the way, every sheet laid flat and restacked, profile on top — with no
   motion at all. Used on refreshes once the intro has been seen. */
function settleBookOpenInstantly(coverRight, pageLeft) {
    // `.skipped-intro` permanently disables the wrapper fade-in; `.skip-intro`
    // additionally freezes the flip transitions for the first frame(s) so
    // nothing animates while we jump to the final layout.
    document.documentElement.classList.add('skipped-intro', 'skip-intro');

    coverRight.classList.add('turn');
    coverRight.style.zIndex = '-1';

    pages.forEach((pageEl, index) => {
        pageEl.classList.remove('turn');
        pageEl.style.zIndex = closedZIndex(index);
    });

    pageLeft.style.zIndex = '20';

    // Re-enable the flip transitions on the next frame so manual page turns
    // still animate. The wrapper fade stays disabled via .skipped-intro.
    requestAnimationFrame(() => {
        requestAnimationFrame(() => {
            document.documentElement.classList.remove('skip-intro');
        });
    });
}

/* The intro opens on the last spread of the booklet (the Contact page beside
   the "Thanks for reading" back panel), then turns the pages back one at a
   time until it reaches the profile:
     - The cover is already out of the way at first paint, so the book fades
       in showing the Contact spread rather than a closed cover.
     - The spread holds for a moment after the 2s fade-in finishes.
     - Each sheet then turns back with a stagger long enough that the turns
       read as one by one, with only a slight overlap between them.
   Returns the timestamp at which the last page finishes its flip. */
const INTRO_HOLD_MS = 2600;
/* Each intro turn takes 1.6s (vs 1s for a manual turn); keep in sync with the
   html.intro-turning rule in style.css. */
const INTRO_FLIP_MS = 1600;
const INTRO_STAGGER_MS = 1100;

function playIntro(coverRight, pageLeft) {
    // Put the cover in its opened position with no motion: .skip-intro freezes
    // the flip transition for the first frames, then is removed so the page
    // turns below animate normally. The wrapper fade still plays.
    document.documentElement.classList.add('skip-intro');
    coverRight.classList.add('turn');
    coverRight.style.zIndex = -1;
    requestAnimationFrame(() => {
        requestAnimationFrame(() => {
            document.documentElement.classList.remove('skip-intro');
        });
    });

    document.documentElement.classList.add('intro-turning');
    const settledAt = closeBook(INTRO_HOLD_MS, INTRO_STAGGER_MS, INTRO_FLIP_MS);

    // Raise the profile to the front only once every page has finished its
    // flip. The reference raised it early (3200ms, mid-flip) which let the
    // profile flash through a page still rotating over the left side — the
    // "jumps to home" glitch. Waiting until the pages have settled keeps the
    // same look without that artefact. Manual turns go back to the 1s speed.
    setTimeout(() => {
        pageLeft.style.zIndex = 20;
        document.documentElement.classList.remove('intro-turning');
    }, settledAt);

    return settledAt;
}

if (isBookLayout()) {
    const coverRight = document.querySelector('.cover.cover-right');
    const pageLeft = document.querySelector('.book-page.page-left');

    if (introAlreadyPlayed()) {
        settleBookOpenInstantly(coverRight, pageLeft);
    } else {
        playIntro(coverRight, pageLeft);
        markIntroPlayed();
    }
}

/****************************************************************/
/* Jacques van Heerden (35317906) - Mobile Flip-Book Controller */
/****************************************************************/
/* A single-page 3D flip book for phones and portrait/narrow viewports. It
   shows one of eleven reading surfaces at a time (profile + ten faces),
   driven by html[data-surface=0..10], with a rotateY page turn that reuses the
   desktop 1s cubic-bezier feel. Entirely gated behind isMobileBookLayout() so
   it is inert in the desktop-book and scroll-stack modes, mirroring the
   isBookLayout() gate above. */

/* Mirrors the desktop function-local COVER_OPEN_AT beat (which is unreachable
   for reuse); the auto-open fires at this delay on a first visit. */
const MOBILE_COVER_OPEN_AT = 2100;

if (isMobileBookLayout()) {
    const html = document.documentElement;

    // The eleven surfaces in reading order — same selectors (and order) the
    // tests' BOOK_PAGES uses. Resolved once; nulls filtered defensively.
    const SURFACE_SELECTORS = [
        '.book-page.page-left',
        '#turn-1 .page-front',
        '#turn-1 .page-back',
        '#turn-2 .page-front',
        '#turn-2 .page-back',
        '#turn-3 .page-front',
        '#turn-3 .page-back',
        '#turn-4 .page-front',
        '#turn-4 .page-back',
        '#turn-5 .page-front',
        '#turn-5 .page-back',
    ];
    const surfaces = SURFACE_SELECTORS
        .map((sel) => document.querySelector(sel))
        .filter(Boolean);
    const TOTAL_SURFACES = surfaces.length;
    const LAST_INDEX = TOTAL_SURFACES - 1;

    const coverRight = document.querySelector('.cover.cover-right');
    const mobileNav = document.querySelector('.mobile-nav');
    const prevBtn = document.querySelector('.mnav-prev');
    const nextBtn = document.querySelector('.mnav-next');
    const homeBtn = document.querySelector('.mnav-home');
    const indicator = document.querySelector('.mobile-indicator');

    const SWIPE_THRESHOLD = 48;

    // Seed the current index from the pre-authored html[data-surface], clamped
    // to the surfaces that actually resolved.
    let currentIndex = Math.min(
        Math.max(parseInt(html.dataset.surface, 10) || 0, 0),
        Math.max(LAST_INDEX, 0)
    );
    let coverOpen = html.dataset.cover === 'open';
    let isAnimating = false;
    let autoOpenTimer = null;

    const prefersReducedMotion = () =>
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function render() {
        html.dataset.surface = String(currentIndex);

        if (indicator) {
            indicator.textContent = `${currentIndex + 1} / ${TOTAL_SURFACES}`;
        }

        // Toggle the end buttons. Before disabling the button that currently
        // holds focus, move focus to the always-enabled home button so a
        // keyboard user is never dropped to <body> (focus stays in the nav).
        if (prevBtn) {
            const disablePrev = currentIndex === 0;
            if (disablePrev && document.activeElement === prevBtn && homeBtn) {
                homeBtn.focus();
            }
            prevBtn.disabled = disablePrev;
        }
        if (nextBtn) {
            const disableNext = currentIndex === LAST_INDEX;
            if (disableNext && document.activeElement === nextBtn && homeBtn) {
                homeBtn.focus();
            }
            nextBtn.disabled = disableNext;
        }

        html.dataset.cover = coverOpen ? 'open' : (html.dataset.cover === 'opening' ? 'opening' : 'closed');
    }

    function goToSurface(target, direction) {
        if (!isMobileBookLayout()) return;
        if (isAnimating) return;
        if (target < 0 || target > LAST_INDEX) return;
        if (target === currentIndex) {
            render();
            return;
        }

        if (prefersReducedMotion()) {
            currentIndex = target;
            render();
            return;
        }

        isAnimating = true;
        const outgoing = surfaces[currentIndex];
        if (outgoing) outgoing.classList.add('flip-out');
        html.dataset.flip = direction;
        currentIndex = target;
        render();

        setTimeout(() => {
            delete html.dataset.flip;
            if (outgoing) outgoing.classList.remove('flip-out');
            isAnimating = false;
        }, FLIP_MS);
    }

    const next = () => goToSurface(currentIndex + 1, 'next');
    const prev = () => goToSurface(currentIndex - 1, 'prev');

    function openCover() {
        if (!isMobileBookLayout() || coverOpen) return;
        if (autoOpenTimer) {
            clearTimeout(autoOpenTimer);
            autoOpenTimer = null;
        }

        if (prefersReducedMotion()) {
            coverOpen = true;
            render();
            return;
        }

        isAnimating = true;
        html.dataset.cover = 'opening';
        setTimeout(() => {
            coverOpen = true;
            render();
            isAnimating = false;
        }, FLIP_MS);
    }

    /* ---- Input bindings ---- */

    // Cover tap / keyboard. The cover carries role="button"/tabindex/aria-label
    // in the HTML, so Enter and Space must also open it.
    if (coverRight) {
        coverRight.addEventListener('click', openCover);
        coverRight.addEventListener('keydown', (event) => {
            if (event.key === 'Enter' || event.key === ' ' || event.key === 'Spacebar') {
                event.preventDefault();
                openCover();
            }
        });
    }

    if (nextBtn) {
        nextBtn.addEventListener('click', () => {
            if (!coverOpen) {
                openCover();
            } else {
                next();
            }
        });
    }
    if (prevBtn) prevBtn.addEventListener('click', prev);
    if (homeBtn) homeBtn.addEventListener('click', () => goToSurface(0, 'prev'));

    // Swipe — bound to .wrapper, the always-present ancestor of the cover, the
    // book and the nav. Pointer events bubble here regardless of which fixed
    // layer is on top, so a swipe is received even while the cover covers all.
    const wrapper = document.querySelector('.wrapper');
    if (wrapper) {
        let startX = null;
        let startY = null;

        wrapper.addEventListener('pointerdown', (event) => {
            if (event.target.closest('video')) {
                startX = null;
                return;
            }
            startX = event.clientX;
            startY = event.clientY;
        });

        wrapper.addEventListener('pointerup', (event) => {
            if (startX === null) return;
            const dx = event.clientX - startX;
            const dy = event.clientY - startY;
            startX = null;
            startY = null;

            // Horizontal swipe only; ignore vertical scrolls of a tall surface.
            if (Math.abs(dx) < SWIPE_THRESHOLD || Math.abs(dx) <= Math.abs(dy)) return;

            if (!coverOpen) {
                openCover();
                return;
            }
            if (dx < 0) {
                next();
            } else {
                prev();
            }
        });
    }

    // Contact Me on mobile jumps straight to the contact surface (the last one).
    // The desktop handler on this same element early-returns off isBookLayout(),
    // so the two listeners never both act on one event.
    const contactMeBtnMobile = document.querySelector('.btn.contact-me');
    if (contactMeBtnMobile) {
        contactMeBtnMobile.addEventListener('click', (event) => {
            if (!isMobileBookLayout()) return;
            event.preventDefault();
            goToSurface(LAST_INDEX, 'next');
        });
    }

    /* ---- Intro gate (shared once-per-session key) ---- */
    if (introAlreadyPlayed()) {
        // Snap straight to the open profile, no cover animation.
        coverOpen = true;
        currentIndex = 0;
        render();
    } else {
        render();
        markIntroPlayed();
        if (prefersReducedMotion()) {
            coverOpen = true;
            render();
        } else {
            autoOpenTimer = setTimeout(openCover, MOBILE_COVER_OPEN_AT);
        }
    }
}

/****************************************************************/
/* Jacques van Heerden (35317906) - Flagship Project Viewer    */
/****************************************************************/
/* The flagship button opens the live showcase in an overlay so visitors
   stay inside the portfolio. Without <dialog> support, or for ctrl/cmd/
   middle clicks, the link's normal new-tab behaviour is left alone. */
(() => {
    const trigger = document.querySelector('.project-cta');
    const viewer = document.getElementById('project-viewer');
    if (!trigger || !viewer || typeof viewer.showModal !== 'function') return;

    const frame = viewer.querySelector('iframe');
    const frameBox = viewer.querySelector('.viewer-frame');
    const closeBtn = viewer.querySelector('.viewer-close');

    frame.addEventListener('load', () => {
        if (frame.getAttribute('src')) frameBox.classList.add('loaded');
    });

    trigger.addEventListener('click', (event) => {
        if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        event.stopPropagation();
        // Load on first open only, so the portfolio itself stays light.
        if (!frame.getAttribute('src')) frame.setAttribute('src', frame.dataset.src);
        viewer.showModal();
        document.body.classList.add('viewer-open');
        closeBtn.focus();
    });

    closeBtn.addEventListener('click', () => viewer.close());

    // Clicking the dimmed backdrop (outside the panel) also closes it.
    viewer.addEventListener('click', (event) => {
        if (event.target === viewer) viewer.close();
    });

    viewer.addEventListener('close', () => {
        document.body.classList.remove('viewer-open');
        trigger.focus();
    });
})();

/****************************************************************/
/* Jacques van Heerden (35317906) - Brighton Medical Video      */
/****************************************************************/
/* The edited walkthrough plays inside the booklet page. The thumbnail covers
   the player until it is clicked; after that the native controls take over,
   including full screen. Nothing downloads until play is pressed, and the
   video pauses whenever the reader turns away from the page. */
(() => {
    const box = document.querySelector('.video-box');
    if (!box) return;

    const video = box.querySelector('video');
    const cover = box.querySelector('.video-cover');

    cover.addEventListener('click', (event) => {
        event.stopPropagation();
        box.classList.add('is-playing');
        video.focus();
        const playing = video.play();
        // Autoplay with sound can be refused; the controls are there to start it.
        if (playing && typeof playing.catch === 'function') playing.catch(() => {});
    });

    // Turning a page (desktop book) or changing surface (mobile book) pauses it.
    const pause = () => { if (!video.paused) video.pause(); };
    const observer = new MutationObserver((records) => {
        if (records.some((r) => r.oldValue !== r.target.getAttribute(r.attributeName))) pause();
    });
    document.querySelectorAll('.book-page').forEach((page) => {
        observer.observe(page, { attributes: true, attributeFilter: ['class'], attributeOldValue: true });
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-surface'], attributeOldValue: true });
})();

/****************************************************************/
/* Jacques van Heerden (35317906) - Bookshelf Notes Viewer      */
/****************************************************************/
/* Each book tile opens its nine-slide carousel in a dialog, reusing the
   flagship viewer's frame. Arrows, keyboard (left/right), dots and swipe
   move between slides; images load on demand so the portfolio stays light. */
(() => {
    const viewer = document.getElementById('book-viewer');
    const tiles = document.querySelectorAll('.book-tile');
    const books = window.BOOK_NOTES || [];
    if (!viewer || !tiles.length || !books.length || typeof viewer.showModal !== 'function') return;

    // Built on demand so the page never ships an image with no source.
    const img = document.createElement('img');
    img.width = 1080;
    img.height = 1350;
    img.decoding = 'async';
    img.alt = '';
    const slideBox = viewer.querySelector('.book-slide');
    const nameEl = viewer.querySelector('.book-viewer-name');
    const counter = viewer.querySelector('.book-counter');
    const prevBtn = viewer.querySelector('.book-prev');
    const nextBtn = viewer.querySelector('.book-next');
    const closeBtn = viewer.querySelector('.viewer-close');
    const dotsEl = viewer.querySelector('.book-dots');
    const stage = viewer.querySelector('.book-stage');

    let book = null;
    let index = 0;
    let lastTrigger = null;

    const slideSrc = (slug, i) => `books/${slug}/${String(i + 1).padStart(2, '0')}.webp`;

    function preload(i) {
        if (!book || i < 0 || i >= book.alts.length) return;
        const pre = new Image();
        pre.src = slideSrc(book.slug, i);
    }

    function show(i) {
        if (!book) return;
        index = Math.max(0, Math.min(i, book.alts.length - 1));
        img.classList.add('is-loading');
        img.src = slideSrc(book.slug, index);
        img.alt = `${book.title}, slide ${index + 1} of ${book.alts.length}: ${book.alts[index]}`;
        counter.textContent = `${index + 1} / ${book.alts.length}`;
        prevBtn.disabled = index === 0;
        nextBtn.disabled = index === book.alts.length - 1;
        dotsEl.querySelectorAll('span').forEach((dot, k) => dot.classList.toggle('active', k === index));
        preload(index + 1);
        preload(index - 1);
    }

    img.addEventListener('load', () => img.classList.remove('is-loading'));

    function open(slug, trigger) {
        book = books.find((b) => b.slug === slug);
        if (!book) return;
        lastTrigger = trigger;
        if (!img.isConnected) slideBox.appendChild(img);
        viewer.style.setProperty('--book-accent', book.accent);
        nameEl.textContent = `${book.title} · my notes`;
        dotsEl.innerHTML = '';
        book.alts.forEach(() => dotsEl.appendChild(document.createElement('span')));
        show(0);
        viewer.showModal();
        document.body.classList.add('viewer-open');
        nextBtn.focus();
    }

    tiles.forEach((tile) => {
        tile.addEventListener('click', (event) => {
            event.preventDefault();
            event.stopPropagation();
            open(tile.dataset.book, tile);
        });
    });

    prevBtn.addEventListener('click', () => show(index - 1));
    nextBtn.addEventListener('click', () => show(index + 1));
    closeBtn.addEventListener('click', () => viewer.close());

    viewer.addEventListener('keydown', (event) => {
        if (event.key === 'ArrowRight') { event.preventDefault(); show(index + 1); }
        if (event.key === 'ArrowLeft') { event.preventDefault(); show(index - 1); }
    });

    // Clicking the dimmed backdrop (outside the panel) closes it.
    viewer.addEventListener('click', (event) => {
        if (event.target === viewer) viewer.close();
    });

    // Horizontal swipe on the slide stage.
    let startX = null;
    let startY = null;
    stage.addEventListener('pointerdown', (event) => {
        startX = event.clientX;
        startY = event.clientY;
    });
    stage.addEventListener('pointerup', (event) => {
        if (startX === null) return;
        const dx = event.clientX - startX;
        const dy = event.clientY - startY;
        startX = null;
        if (Math.abs(dx) < 40 || Math.abs(dx) <= Math.abs(dy)) return;
        show(dx < 0 ? index + 1 : index - 1);
    });

    viewer.addEventListener('close', () => {
        document.body.classList.remove('viewer-open');
        if (lastTrigger) lastTrigger.focus();
    });
})();
