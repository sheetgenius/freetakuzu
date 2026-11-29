// Shared Games Nexus Field Notes reader. Content and exercises stay on each game site.
const hosts = new Set(['freereversi.com', 'freenonograms.com', 'ruedoku.com', 'freekakuro.com', 'freetakuzu.com', 'freekillersudoku.radicchio.page']);
const publicHost = location.hostname.replace(/^www\./, '');
function measure(name, details = {}) {
    if (!hosts.has(publicHost) || navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.globalPrivacyControl) return;
    if (typeof window.gtag === 'function') window.gtag('event', name, { game: publicHost, ...details });
}
function articleEvent(name, details = {}) {
    measure(name, { lesson: location.pathname.replace(/\/$/, ''), ...details });
}
function cellText(value, windows) {
    if (windows && value === '■') return 'lit window';
    if (windows && value === '·') return 'dark window';
    if (value === '●') return 'black disc';
    if (value === '○') return 'white disc';
    return value || 'empty';
}
function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
}
function mapCages(cages, count) {
    if (!Array.isArray(cages) || !cages.length) return null;
    const byCell = Array(count).fill(null);
    for (const cage of cages) {
        if (!Number.isInteger(cage?.sum) || cage.sum < 1 || !Array.isArray(cage.cells) || !cage.cells.length) return null;
        for (const index of cage.cells) {
            if (!Number.isInteger(index) || index < 0 || index >= count || byCell[index]) return null;
            byCell[index] = cage;
        }
    }
    return byCell;
}
const style = `
    :host { display:block; color-scheme:inherit; font:1rem/1.5 system-ui,sans-serif; }
    * { box-sizing:border-box; }
    .card { padding:clamp(12px,3.5vw,25px); border:1px solid light-dark(#b9cdbf,#425b4e); border-radius:18px; background:light-dark(#eff4ee,#1c2d25); color:light-dark(#193428,#edf5ee); }
    .caption { margin:0 0 1rem; font-size:1.02rem; font-weight:680; text-wrap:pretty; }
    .board-scroll { max-width:100%; overflow-x:auto; padding:4px; scroll-padding-inline:2.6rem 4px; }
    .board-scroll:focus-visible { outline:2px solid currentColor; outline-offset:1px; }
    .scroll-tip { margin:0 0 .3rem; font-size:.85rem; }
    .choices[hidden], .scroll-tip[hidden] { display:none; }
    .board { display:grid; min-width:min-content; grid-template-columns:minmax(1.55rem,max-content) repeat(var(--cols),minmax(1.375rem,1fr)); gap:2px; max-width:var(--board-width); width:100%; margin:auto; align-items:stretch; }
    @media (forced-colors: none) {
        :host([appearance="windows"]) .cell.lit { background:light-dark(#e2a255,#f1c47d); color:transparent; }
    }
    .axis { display:grid; place-items:center; font-size:clamp(.7rem,2.3vw,.88rem); font-weight:620; white-space:nowrap; text-align:center; }
    .row-axis, .axis-corner { position:sticky; inset-inline-start:0; z-index:1; background:light-dark(#eff4ee,#1c2d25); }
    .board-scroll[tabindex] :is(.row-axis,.axis-corner) { border-inline-end:1px solid light-dark(#a7baac,#607968); }
    .cell { box-sizing:border-box; display:grid; align-self:center; place-items:center; width:100%; min-width:0; min-height:0; overflow:hidden; aspect-ratio:1; padding:0; font:650 clamp(.9rem,3.9vw,1.45rem)/1 system-ui,sans-serif; border:1px solid light-dark(#bccbc0,#476050); border-radius:4px; background:light-dark(#fcfdf8,#23392c); color:inherit; }
    .cell.box-column { border-inline-start:2px solid light-dark(#567365,#98b5a3); }
    .cell.box-row { border-block-start:2px solid light-dark(#567365,#98b5a3); }
    .cages { gap:0; }
    .cages .cell { position:relative; border-radius:0; }
    .cages .cell.box-row { border-block-start:3px solid currentColor; }
    .cages .cell.box-column { border-inline-start:3px solid currentColor; }
    .cages .outlined::before { content:''; position:absolute; inset:0; border:0 dashed currentColor; pointer-events:none; }
    .cages .cage-top::before { top:3px; border-top-width:1px; }
    .cages .cage-bottom::before { bottom:3px; border-bottom-width:1px; }
    .cages .cage-left::before { left:3px; border-left-width:1px; }
    .cages .cage-right::before { right:3px; border-right-width:1px; }
    .cage-total { position:absolute; top:3px; left:4px; padding:0 2px; background:inherit; font:700 clamp(.78rem,2.8vw,.9rem)/1.05 system-ui,sans-serif; }
    .cages .unrelated { border:0; background:transparent; }
    .cages button.cell { border-width:1px; border-color:light-dark(#bccbc0,#476050); }
    .cages button.cell.empty::after { content:''; width:.78rem; height:.78rem; border:2px solid currentColor; border-radius:50%; background:currentColor; }
    .cages button.confirmed::after { content:'✓'; position:absolute; right:4px; bottom:3px; font:.78rem/1 system-ui,sans-serif; }
    @media (prefers-reduced-motion: no-preference) {
        .cages button.confirmed::after { animation:mark-correct 130ms ease-out; }
        @keyframes mark-correct { from { transform:scale(.7); } to { transform:scale(1); } }
    }
    .feedback-space { display:grid; }
    .feedback-space > p { grid-area:1/1; }
    .feedback-space [aria-hidden] { visibility:hidden; }
    .clue { font-weight:800; background:light-dark(#e1eadc,#314638); }
    button.cell { position:relative; border:2px solid light-dark(#2e7155,#9bdfb8); background:light-dark(#d5ebdc,#304f3d); color:light-dark(#18472d,#d9f6e2); cursor:pointer; }
    button.cell.empty::after { content:''; width:24%; aspect-ratio:1; border-radius:50%; background:currentColor; pointer-events:none; }
    button.cell:hover { box-shadow:inset 0 0 0 2px currentColor; }
    button:focus-visible { outline:3px solid light-dark(#914200,#ffbb77); outline-offset:2px; z-index:1; }
    button.chosen { outline:3px solid currentColor; outline-offset:-4px; }
    .changed { font-weight:800; background:light-dark(#cde4d2,#36533e); }
    .disc { position:relative; width:74%; height:74%; transform-style:preserve-3d; transform:perspective(240px) rotateX(0deg); }
    .disc.white { transform:perspective(240px) rotateX(180deg); }
    .disc::before, .disc::after { content:''; position:absolute; inset:0; border-radius:50%; backface-visibility:hidden; }
    .disc::before { background:#182922; border:1.5px solid #81998b; }
    .disc::after { transform:rotateX(180deg); background:#fffdf2; border:1.5px solid #8fa293; }
    @media (prefers-reduced-motion:no-preference) { .disc.turn { transition:transform 210ms cubic-bezier(.36,.08,.22,1); } }
    .replay-option { display:inline-flex; align-items:center; gap:.45em; min-height:44px; font-size:.9rem; font-weight:650; cursor:pointer; }
    .replay-option input { flex:none; width:1.12em; height:1.12em; margin:0; font:inherit; accent-color:light-dark(#246042,#abe5bc); }
    .last-placement { position:relative; }
    .last-placement::after { content:''; position:absolute; width:17%; aspect-ratio:1; border-radius:50%; background:#e5aa4f; border:1px solid #17241d; box-shadow:0 0 0 1px #fff; pointer-events:none; }
    @media(forced-colors:active) { .last-placement::after { forced-color-adjust:none; background:Highlight; border-color:Canvas; } }
    .feedback { margin:.95rem 0 .35rem; font-size:.94rem; min-height:1.45em; }
    .reset { min-height:44px; padding:.4rem .9rem; border-radius:24px; border:1px solid currentColor; background:transparent; color:inherit; font:650 .87rem/1.25 system-ui,sans-serif; cursor:pointer; }
    .choices { display:flex; flex-wrap:wrap; gap:.45rem; margin-top:.85rem; justify-content:center; }
    .choices button { border:1px solid currentColor; border-radius:20px; background:transparent; color:inherit; font:650 .87rem/1.25 system-ui,sans-serif; min-height:44px; padding:.4rem 1rem; cursor:pointer; }
    .choices button[aria-pressed=true] { background:light-dark(#d5ebdc,#304f3d); box-shadow:inset 0 0 0 1px currentColor; }
    .reset:disabled { opacity:.55; cursor:default; }
    @media(forced-colors:active) { .disc { forced-color-adjust:none; } button.cell { border-color:ButtonText; } .changed { outline:2px dashed Highlight; } }
`;
class NexusPosition extends HTMLElement {
    connectedCallback() {
        if (this.shadowRoot) {
            this.boardSize?.observe(this.shadowRoot.querySelector('.board-scroll'));
            this.boardSize?.observe(this.shadowRoot.querySelector('.board'));
            return;
        }
        // Parser-inserted custom elements can connect before their JSON child is parsed.
        if (!this.dataset.position && !this.querySelector('script')) {
            this.observer ??= new MutationObserver(() => this.connectedCallback());
            this.observer.observe(this, { childList: true, subtree: true, characterData: true });
            return;
        }
        this.observer?.disconnect();
        let config;
        try { config = JSON.parse(this.dataset.position || this.querySelector('script').textContent); } catch { return; }
        const { rows, columns, cells, choices, caption, boxSize, clueHighlights = [] } = config;
        if (!rows?.length || !columns?.length || cells?.length !== rows.length * columns.length || !choices?.length) return;
        const root = this.attachShadow({ mode: 'open' });
        const styles = element('style', style);
        const card = element('section', undefined, 'card');
        const title = element('p', caption, 'caption');
        title.id = 'prompt';
        card.setAttribute('aria-labelledby', title.id);
        const board = element('div', undefined, 'board');
        const byCell = mapCages(config.cages, cells.length);
        if (byCell) board.classList.add('cages');
        board.style.setProperty('--cols', columns.length);
        board.style.setProperty('--board-width', (columns.length * 3.2 + 2.6) + 'rem');
        board.append(element('span', undefined, 'axis-corner'));
        for (const c of columns) board.append(element('span', c, 'axis'));
        const prompt = byCell ? 'Choose a square marked with a dot.' : 'Choose an outlined square to try the position.';
        const feedback = element('p', '', 'feedback');
        feedback.setAttribute('role', 'status');
        const reset = element('button', 'Reset position', 'reset');
        reset.type = 'button';
        reset.disabled = true;
        const windows = this.getAttribute('appearance') === 'windows';
        const tiles = [];
        const alternatives = new Map();
        const options = new Map(choices.map(c => [c.index, c]));
        const coord = index => {
            const x = index % columns.length;
            const y = Math.floor(index / columns.length);
            return boxSize ? `Row ${y + 1}, column ${x + 1}` : columns[x] + String(rows[y]);
        };
        let selected = null;
        const replay = config.beforeReplyLabel && choices.some(choice => choice.beforeReply) ? element('input') : null;
        if (replay) {
            replay.type = 'checkbox';
            replay.addEventListener('change', () => render(selected, replay.checked, !replay.checked));
        }
        function paint(node, value, animate) {
            node.classList.toggle('empty', !value);
            if (value === '●' || value === '○') {
                let disc = node.firstElementChild;
                const face = value === '●' ? 'black' : 'white';
                if (!disc?.classList.contains('disc')) {
                    disc = element('span', undefined, 'disc ' + face);
                    disc.setAttribute('aria-hidden', 'true');
                    node.replaceChildren(disc);
                } else {
                    disc.className = 'disc ' + face + (animate && !disc.classList.contains(face) ? ' turn' : '');
                }
            } else node.textContent = value || '';
        }
        function render(choice, before = false, animate = false) {
            selected = choice;
            const frame = before ? choice.beforeReply : choice;
            if (replay) {
                replay.disabled = !choice?.beforeReply;
                replay.checked = before;
            }
            tiles.forEach((tile, i) => {
                const value = frame?.marks?.[i] ?? cells[i];
                paint(tile, value, animate);
                const cage = byCell?.[i];
                if (cage && i === Math.min(...cage.cells)) {
                    const sum = element('span', String(cage.sum), 'cage-total');
                    sum.setAttribute('aria-hidden', 'true');
                    tile.append(sum);
                }
                tile.classList.toggle('changed', value !== cells[i]);
                tile.classList.toggle('last-placement', frame?.lastIndex === i);
                if (windows) tile.classList.toggle('lit', value === '■');
                const option = options.get(i);
                if (option) {
                    tile.setAttribute('aria-label', choice ? coord(i) + ', ' + cellText(value, windows) + '. Try this choice from the start' : option.label);
                    tile.setAttribute('aria-pressed', String(option === choice));
                    tile.classList.toggle('chosen', option === choice);
                    if (byCell) tile.classList.toggle('confirmed', option === choice && choice.correct);
                } else tile.setAttribute('aria-label', coord(i) + ', ' + cellText(value, windows));
                if (frame?.lastIndex === i) tile.setAttribute('aria-label', tile.getAttribute('aria-label') + ', last placement');
                if (cage) tile.setAttribute('aria-label', tile.getAttribute('aria-label') + ', cage sum ' + cage.sum);
                else if (byCell && !option && !value) tile.setAttribute('aria-label', coord(i) + ', outside the outlined cages');
            });
            for (const [opt, button] of alternatives) button.setAttribute('aria-pressed', String(opt === choice));
            reset.disabled = !choice;
            feedback.textContent = frame ? frame.feedback : prompt;
        }
        function tryMove(option) {
            render(option);
            articleEvent('lesson_attempt', { choice_index: option.index, correct: Boolean(option.correct) });
        }
        rows.forEach((row, y) => {
            board.append(element('span', row, 'axis row-axis'));
            columns.forEach((_, x) => {
                const i = y * columns.length + x;
                const opt = options.get(i);
                const node = element(opt ? 'button' : 'span', undefined, 'cell');
                const cage = byCell?.[i];
                if (cage) {
                    node.classList.add('outlined');
                    if (y === 0 || byCell[i - columns.length] !== cage) node.classList.add('cage-top');
                    if (byCell[i + columns.length] !== cage) node.classList.add('cage-bottom');
                    if (x === 0 || byCell[i - 1] !== cage) node.classList.add('cage-left');
                    if (x === columns.length - 1 || byCell[i + 1] !== cage) node.classList.add('cage-right');
                } else if (byCell && !opt && !cells[i]) node.classList.add('unrelated');
                if (boxSize && x > 0 && x % boxSize === 0) node.classList.add('box-column');
                if (boxSize && y > 0 && y % boxSize === 0) node.classList.add('box-row');
                if (clueHighlights.includes(i)) node.classList.add('clue');
                if (opt) {
                    node.type = 'button';
                    node.dataset.square = i;
                    node.addEventListener('click', () => tryMove(opt));
                } else node.setAttribute('role', 'img');
                tiles.push(node);
                board.append(node);
            });
        });
        reset.addEventListener('click', () => {
            render(null);
            tiles.find(t => t.tagName === 'BUTTON')?.focus({ preventScroll: true });
            articleEvent('lesson_reset');
        });
        const viewport = element('div', undefined, 'board-scroll');
        const tip = element('p', 'Scroll across the board', 'scroll-tip');
        tip.hidden = true;
        viewport.append(board);
        card.append(title, tip, viewport);

        const actions = element('div', undefined, 'choices');
        actions.setAttribute('role', 'group');
        actions.setAttribute('aria-label', 'Position choices');
        for (const opt of choices) {
            const compact = rows.length === 1 ? columns[opt.index] : coord(opt.index);
            const button = element('button', opt.shortLabel ?? (columns.length < 7 ? compact : opt.label));
            button.type = 'button';
            button.setAttribute('aria-label', opt.label);
            button.addEventListener('click', () => tryMove(opt));
            alternatives.set(opt, button);
            actions.append(button);
        }
        const space = element('div', undefined, 'feedback-space');
        space.append(feedback);
        for (const message of [prompt, ...choices.flatMap(c => c.beforeReply ? [c.feedback, c.beforeReply.feedback] : [c.feedback])]) {
            const measure = element('p', message, 'feedback');
            measure.setAttribute('aria-hidden', 'true');
            space.append(measure);
        }
        if (replay) {
            const option = element('label', undefined, 'replay-option');
            option.append(replay, document.createTextNode(config.beforeReplyLabel));
            card.append(option);
        }
        card.append(actions, space, reset);
        root.append(styles, card);
        render(null);

        function sizeControls() {
            const scrolls = viewport.scrollWidth > viewport.clientWidth + 1;
            tip.hidden = !scrolls;
            if (scrolls) {
                viewport.tabIndex = 0;
                viewport.setAttribute('role', 'region');
                viewport.setAttribute('aria-label', 'Scrollable position');
            } else {
                viewport.removeAttribute('tabindex');
                viewport.removeAttribute('role');
                viewport.removeAttribute('aria-label');
            }
            const tile = tiles.find(node => node.tagName === 'BUTTON')?.getBoundingClientRect();
            actions.hidden = columns.length < 7 && tile && tile.width >= 44 && tile.height >= 44;
        }
        sizeControls();
        this.boardSize = new ResizeObserver(sizeControls);
        this.boardSize.observe(viewport);
        this.boardSize.observe(board);
        // Only count a reader who actually reaches the interactive position.
        const seen = new IntersectionObserver(entries => {
            if (entries.some(e => e.isIntersecting)) { articleEvent('lesson_open'); seen.disconnect(); }
        });
        seen.observe(this);
        this.seen = seen;
    }
    disconnectedCallback() { this.observer?.disconnect(); this.seen?.disconnect(); this.boardSize?.disconnect(); }
}
if (!customElements.get('nexus-position')) {
    customElements.define('nexus-position', NexusPosition);
    document.addEventListener('click', event => {
        const a = event.composedPath().find(n => n instanceof HTMLAnchorElement);
        if (!a) return;
        const dest = new URL(a.href, location.href);
        const target = dest.hostname.replace(/^www\./, '');
        if (!hosts.has(target)) return;
        const destinationType = dest.pathname.includes('field-notes') ? 'lesson' : dest.pathname.includes('/game-nexus/') ? 'collection' : 'game';
        const details = { destination_game: target, destination_type: destinationType };
        if (location.pathname.startsWith('/game-nexus/') && a.closest('.library')) measure('nexus_collection_pick', details);
        if (target !== publicHost) measure('nexus_game_link', details);
    }, true);
}
