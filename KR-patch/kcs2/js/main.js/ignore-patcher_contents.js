// KanColle Korean Patch: runs inside the game, at the end of main.js, after KCT_TLS (every JSON file of ignore-raw_text_translations
// in one object) and KCT_REPLACEMENTS (the regex list). KCCacheProxy puts it there through patcher.js, GotoBrowser by itself.
// Every text the game draws goes through PIXI.Text's "text": an exact match in KCT_TLS is drawn in Korean, else the regex list is
// tried, else the text is drawn as the game wrote it (a ship, a quest or a line the dictionary does not know yet stays Japanese).
// Whatever goes wrong in here, the game's own text is drawn: this script never stops the game.
// Built on the KanColle English Patch's script (Oradimi, Inochi-PM, Tibo). The tags a Korean string may start with are theirs:
// <s0.9> size, <c#fff> colour, <w700> weight, <n258> wrap width, <l-4> line gap.
(function () {
    try {
        if (typeof PIXI === "undefined" || !PIXI.Text || !PIXI.TextStyle) return;
        const OG = Object.getOwnPropertyDescriptor(PIXI.Text.prototype, "text");
        if (!OG || typeof OG.set !== "function" || typeof OG.get !== "function" || OG.set.__kctKr) return;
        const TLS = KCT_TLS, has = Object.prototype.hasOwnProperty;
        const RX = [];
        for (const [from, to] of KCT_REPLACEMENTS) {
            try { RX.push([new RegExp(from, "gm"), to]); } catch (e) { /* a pattern this browser can't read: skipped */ }
        }

        // ---- the letters. The game's two faces (UD Shin Go Light and Regular) have no Korean letters, so the browser would draw
        // them in whatever the device has, beside the game's own digits and letters. ignore-_font.json brings a Korean font
        // (Pretendard Light and Medium, SIL OFL: ignore-font-LICENSE.txt); it is added under the game's own family names for
        // Korean letters only (unicode-range), so digits, Latin and what stays Japanese are drawn by the game's face as ever.
        // A family is taken only when the game itself brought a face of that name and it is loaded. Which of the two weights
        // goes with it is read off the game's face: how thick it draws a flat stroke. Anything failing: the browser's own choice.
        const HANGUL = /[\u1100-\u11ff\u3130-\u318f\uac00-\ud7a3]/;
        const HANGUL_RANGE = "U+1100-11FF, U+3130-318F, U+A960-A97F, U+AC00-D7A3, U+D7B0-D7FF";
        const fontData = {};
        for (const role of ["light", "regular"]) {
            const key = "@font/" + role;
            if (has.call(TLS, key)) { fontData[role] = TLS[key]; delete TLS[key]; }
        }
        const famRole = new Map(), famReady = new Set(), famSeen = new Map();
        let waitTexts = [];
        const famName = s => String(s || "").trim().replace(/^["']|["']$/g, "");
        function fontBytes(role) {
            const d = fontData[role];
            if (typeof d !== "string") return d || null;
            const bin = atob(d), out = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
            return fontData[role] = out.buffer;
        }
        function strokeOf(fam) {  // how thick the family draws a flat stroke, in px per 100px of letter size (Light 6, Regular 9)
            const c = document.createElement("canvas"); c.width = c.height = 120;
            const g = c.getContext("2d");
            g.font = '100px "' + fam + '"'; g.textBaseline = "middle"; g.textAlign = "center"; g.fillText("\u4e00", 60, 60);
            const d = g.getImageData(0, 0, 120, 120).data, runs = [];
            for (let x = 30; x < 90; x += 4) {
                let run = 0, best = 0;
                for (let y = 0; y < 120; y++) { if (d[(y * 120 + x) * 4 + 3] > 128) run++; else { if (run > best) best = run; run = 0; } }
                if (best) runs.push(best);
            }
            runs.sort((a, b) => a - b);
            return runs.length ? runs[runs.length >> 1] : 0;
        }
        function addFamily(fam) {
            if (famRole.has(fam) || !(fontData.light || fontData.regular) || typeof FontFace === "undefined" || !document.fonts) return;
            const now = Date.now();
            if (now - (famSeen.get(fam) || 0) < 1500) return;
            famSeen.set(fam, now);
            let own = false;
            document.fonts.forEach(f => { if (!f.__kctKr && famName(f.family) === fam && f.status === "loaded") own = true; });
            if (!own) return;  // (not the game's own face, or not loaded yet: looked at again when a text of that family is drawn)
            const role = strokeOf(fam) >= 7.6 ? "regular" : "light";
            const bytes = fontBytes(fontData[role] ? role : fontData.light ? "light" : "regular");
            famRole.set(fam, role);
            if (!bytes) return;
            const face = new FontFace(fam, bytes, { unicodeRange: HANGUL_RANGE });
            face.__kctKr = true;
            face.load().then(() => {
                document.fonts.add(face); famReady.add(fam);
                // (texts of that family drawn before the letters were here: drawn once more)
                const rest = [];
                for (const w of waitTexts) {
                    if (w[0] !== fam) { rest.push(w); continue; }
                    const t = w[1].deref();
                    if (t) { try { t.dirty = true; if ("localStyleID" in t) t.localStyleID = -1; } catch (e) { /* that text as it is */ } }
                }
                waitTexts = rest;
            }, () => { /* a font this browser can't read: its own choice */ });
        }
        function seeFont(t) {
            const st = t.style, ff = st && st.fontFamily;
            if (!ff) return;
            const fam = famName(Array.isArray(ff) ? ff[0] : String(ff).split(",")[0]);
            if (!fam || famReady.has(fam)) return;
            if (!famSeen.has(fam)) famSeen.set(fam, 0);
            addFamily(fam);
            if (typeof WeakRef !== "undefined") {
                if (waitTexts.length > 4000) waitTexts = waitTexts.slice(2000);
                waitTexts.push([fam, new WeakRef(t)]);
            }
        }

        // ---- the text
        function parseTags(text) {
            let hasTags = false;
            let scale = 1, color = null, weight = null, line = null, leading = null;
            if (text && text.charCodeAt(0) === 60) {
                let i = 0;
                while (text.charCodeAt(i) === 60) {
                    const end = text.indexOf(">", i);
                    if (end === -1)
                        break;
                    const tag = text.slice(i + 1, end);
                    if (!/^[scwnl][#\w.\-]*$/.test(tag))
                        break;
                    hasTags = true;
                    switch (tag[0]) {
                        case "s": scale = parseFloat(tag.slice(1)) || 1; break;
                        case "c": color = tag.slice(1); break;
                        case "w": weight = tag.slice(1); break;
                        case "n": line = parseFloat(tag.slice(1)); break;
                        case "l": leading = parseFloat(tag.slice(1)); break;
                    }
                    i = end + 1;
                }
                text = text.slice(i);
            }
            return { text, hasTags, scale, color, weight, line, leading };
        }
        // (the regex list is long: what a text came out as is kept, so a number that is drawn again and again runs it once)
        const memo = new Map();
        function translate(text) {
            if (typeof text !== "string" || text === "") return text;
            if (has.call(TLS, text)) return TLS[text];
            let out = memo.get(text);
            if (out !== undefined) return out;
            out = text;
            for (const r of RX) { r[0].lastIndex = 0; out = out.replace(r[0], r[1]); }
            if (memo.size > 6000) memo.clear();
            memo.set(text, out);
            return out;
        }
        // What a ship says when you get it is typed a letter at a time: the game's message box keeps the line in _message, and
        // each tick moves its first letter onto the text (_text). A dictionary of whole lines would only know it at the last
        // letter. So at a line's first letter the box's own line is changed for the Korean one, and the game types that. A line
        // we do not have is typed as the game has it, its beginnings not looked up; a box that is not built like this is drawn
        // as any text is.
        function typing(t, text) {
            const box = t.parent;
            if (!box || box._text !== t || typeof box._message !== "string" || !box._message || typeof text !== "string") {
                if (t.__kctSay) t.__kctSay = null;
                return null;
            }
            const msg = box._message, had = OG.get.call(t), head = typeof had === "string" && had !== " " ? had : "";
            if (text !== head + msg[0]) { t.__kctSay = null; return null; }
            let st = t.__kctSay;
            if (!st || st.rest !== msg) {  // (a line begins)
                const to = translate(msg), ko = typeof to === "string" && to !== msg ? parseTags(to).text : "";
                st = t.__kctSay = { rest: ko || msg };
                if (ko) box._message = ko;
            }
            const c = st.rest[0];
            st.rest = st.rest.slice(1);
            return head + c;
        }

        function set(text) {
            let out = text, parsed = null, typed = null;
            try { typed = typing(this, text); } catch (e) { typed = null; }
            if (typed !== null) {
                OG.set.call(this, typed);
                try { if (HANGUL.test(typed)) seeFont(this); } catch (e) { /* the browser's own letters */ }
                return;
            }
            try {
                out = translate(text);
                if (typeof out === "string" && out !== text) parsed = parseTags(out);
                if (this._kctBaseStyle || (parsed && parsed.hasTags)) {
                    if (!this._kctBaseStyle && this.style) this._kctBaseStyle = new PIXI.TextStyle(this.style);
                    const base = this._kctBaseStyle;
                    if (base) {
                        if (parsed && parsed.hasTags) {
                            const next = new PIXI.TextStyle(base);
                            if (parsed.scale !== 1) next.fontSize = base.fontSize * parsed.scale;
                            if (parsed.color) next.fill = parsed.color;
                            if (parsed.weight) next.fontWeight = parsed.weight;
                            if (parsed.line) { next.wordWrap = true; next.wordWrapWidth = parsed.line; }
                            if (parsed.leading) next.leading = parsed.leading;
                            this.style = next;
                        } else {
                            this.style = base;  // (the same text object drawn again without tags: its own style back)
                        }
                    }
                }
                if (parsed) out = parsed.text;
            } catch (e) {
                out = text;
            }
            OG.set.call(this, out);
            try { if (typeof out === "string" && HANGUL.test(out)) seeFont(this); } catch (e) { /* the browser's own letters */ }
        }
        set.__kctKr = true;
        Object.defineProperty(PIXI.Text.prototype, "text", { configurable: true, enumerable: OG.enumerable, get: OG.get, set });
    } catch (e) {
        try { console.warn("[KR patch] off:", e); } catch (_) { /* nothing to tell */ }
    }
})();
