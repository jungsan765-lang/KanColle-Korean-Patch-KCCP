// 한국어 패치: the game's main.js gets the dictionary and the script below added at its end (KCCacheProxy runs this file).
// Built on the KanColle English Patch's patcher (Oradimi, Inochi-PM, Tibo — MIT, see LICENSE-EN-PATCH).
// Anything wrong here (a broken dictionary file, a missing folder) leaves main.js exactly as the game sent it.
const fs = require("fs")
const { join } = require("path")

function load() {
    const translations = Object.create(null), regexreplacements = []
    const read = (dir, each) => {
        let files = []
        try { files = fs.readdirSync(join(__dirname, dir)) } catch (e) { return }
        for (const file of files.sort()) {
            if (!file.endsWith(".json")) continue
            try {
                const d = JSON.parse(fs.readFileSync(join(__dirname, dir, file), "utf8").replace(/^\uFEFF/, ""))
                for (const [k, v] of Object.entries(d)) if (typeof v === "string") each(k, v)
            } catch (e) { /* one bad file: the rest still works */ }
        }
    }
    read("./ignore-raw_text_translations", (k, v) => { translations[k] = v })
    read("./ignore-raw_text_translations_regex", (k, v) => { regexreplacements.push([k, v]) })
    return { translations, regexreplacements, script: fs.readFileSync(join(__dirname, "./ignore-patcher_contents.js"), "utf8") }
}

module.exports = (file, contents) => {
    try {
        const { translations, regexreplacements, script } = load()
        const block = `(function () { try {\nconst KCT_TLS = ${JSON.stringify(translations)};\nconst KCT_REPLACEMENTS = ${JSON.stringify(regexreplacements)};\n` + script + `\n} catch (e) { try { console.warn("[KR patch] off:", e) } catch (_) {} } })();\n`
        new (require("vm").Script)(block)  // (a block that does not parse would take the game's own code down with it: then nothing is added)
        return contents + ";\n" + block
    } catch (e) {
        return null
    }
}
