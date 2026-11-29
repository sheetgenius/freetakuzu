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
const style = `
    :host { display:block; color-scheme:inherit; font:1rem/1.5 system-ui,sans-serif; }
    * { box-sizing:border-box; }
    .card { padding:clamp(12px,3.5vw,25px); border:1px solid light-dark(#b9cdbf,#425b4e); border-radius:18px; background:light-dark(#eff4ee,#1c2d25); color:light-dark(#193428,#edf5ee); }
    .caption { margin:0 0 1rem; font-size:1.02rem; font-weight:680; text-wrap:pretty; }
    .board { display:grid; grid-template-columns:minmax(1.15rem,auto) repeat(var(--cols),minmax(0,1fr)); gap:2px; max-width:var(--board-width); width:100%; margin:auto; align-items:stretch; }
    @media (forced-colors: none) {
        :host([appearance="windows"]) .cell.lit { background:light-dark(#e2a255,#f1c47d); color:transparent; }
    }
    .axis { display:grid; place-items:center; font-size:clamp(.7rem,2.3vw,.88rem); font-weight:620; overflow-wrap:anywhere; text-align:center; }
    .cell { box-sizing:border-box; display:grid; place-items:center; min-width:0; aspect-ratio:1; padding:0; font:650 clamp(.9rem,3.9vw,1.45rem)/1 system-ui,sans-serif; border:1px solid light-dark(#bccbc0,#476050); border-radius:4px; background:light-dark(#fcfdf8,#23392c); color:inherit; }
    .cell.box-column { border-inline-start:2px solid light-dark(#567365,#98b5a3); }
    .cell.box-row { border-block-start:2px solid light-dark(#567365,#98b5a3); }
    .clue { font-weight:800; background:light-dark(#e1eadc,#314638); }
    button.cell { position:relative; border:2px solid light-dark(#2e7155,#9bdfb8); background:light-dark(#d5ebdc,#304f3d); color:light-dark(#18472d,#d9f6e2); cursor:pointer; }
    button.cell.empty::after { content:'·'; font-size:1.55rem; line-height:1; }
    button.cell:hover { box-shadow:inset 0 0 0 2px currentColor; }
    button:focus-visible { outline:3px solid light-dark(#914200,#ffbb77); outline-offset:2px; z-index:1; }
    button.chosen { outline:3px solid currentColor; outline-offset:-4px; }
    .changed { font-weight:800; background:light-dark(#cde4d2,#36533e); }
    .disc { width:74%; height:74%; border:1.5px solid #253b32; border-radius:50%; }
    .black { background:#182922; border-color:#81998b; } .white { background:#fffdf2; border-color:#8fa293; }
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
        if (this.shadowRoot) return;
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
        board.style.setProperty('--cols', columns.length);
        board.style.setProperty('--board-width', (columns.length * 3.2 + 2.6) + 'rem');
        board.append(element('span'));
        for (const c of columns) board.append(element('span', c, 'axis'));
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
        function paint(node, value) {
            node.replaceChildren();
            node.classList.toggle('empty', !value);
            if (value === '●' || value === '○') {
                const disc = element('span', undefined, 'disc ' + (value === '●' ? 'black' : 'white'));
                disc.setAttribute('aria-hidden', 'true');
                node.append(disc);
            } else node.textContent = value || '';
        }
        function render(choice) {
            tiles.forEach((tile, i) => {
                const value = choice?.marks?.[i] ?? cells[i];
                paint(tile, value);
                tile.classList.toggle('changed', value !== cells[i]);
                if (windows) tile.classList.toggle('lit', value === '■');
                const option = options.get(i);
                if (option) {
                    tile.setAttribute('aria-label', choice ? coord(i) + ', ' + cellText(value, windows) + '. Try this choice from the start' : option.label);
                    tile.setAttribute('aria-pressed', String(option === choice));
                    tile.classList.toggle('chosen', option === choice);
                } else tile.setAttribute('aria-label', coord(i) + ', ' + cellText(value, windows));
            });
            for (const [opt, button] of alternatives) button.setAttribute('aria-pressed', String(opt === choice));
            reset.disabled = !choice;
            feedback.textContent = choice ? choice.feedback : 'Choose an outlined square to try the position.';
        }
        function tryMove(option) {
            render(option);
            articleEvent('lesson_attempt', { choice_index: option.index, correct: Boolean(option.correct) });
        }
        rows.forEach((row, y) => {
            board.append(element('span', row, 'axis'));
            columns.forEach((_, x) => {
                const i = y * columns.length + x;
                const opt = options.get(i);
                const node = element(opt ? 'button' : 'span', undefined, 'cell');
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
        card.append(title, board);
        // On a full-width game board the squares shrink on phones. Offer full-size controls too.
        if (columns.length >= 7) {
            const actions = element('div', undefined, 'choices');
            for (const opt of choices) {
                const button = element('button', opt.shortLabel ?? opt.label);
                button.type = 'button';
                if (opt.shortLabel) button.setAttribute('aria-label', opt.label);
                button.addEventListener('click', () => tryMove(opt));
                alternatives.set(opt, button);
                actions.append(button);
            }
            card.append(actions);
        }
        card.append(feedback, reset);
        root.append(styles, card);
        render(null);
        // Only count a reader who actually reaches the interactive position.
        const seen = new IntersectionObserver(entries => {
            if (entries.some(e => e.isIntersecting)) { articleEvent('lesson_open'); seen.disconnect(); }
        });
        seen.observe(this);
        this.seen = seen;
    }
    disconnectedCallback() { this.observer?.disconnect(); this.seen?.disconnect(); }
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
