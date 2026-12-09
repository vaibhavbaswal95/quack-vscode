# Changelog

## 0.6.2
- Security hardening: Quack's answers are shown as plain text only. Images, links, URLs and raw HTML are stripped, so code that tries to steer the model can't make the popup load or open anything.
- Dev dependency fix: `minimatch` is pinned to a patched version (GHSA-g3hv-75wg-m249, GHSA-c859-jr93-m5j4). This only affected the packaging tool, not the extension itself.

## 0.6.1
- New icon: Quack between code brackets. The popup header uses the same duck.

## 0.6.0
- Rebranded as **Quack**, a friendly, nerdy colleague.
- New section labels: The gist, You hand it, You get back, Watch out.
- Optional one-line "Quack's take" for neat tricks and hidden risks (`functionExplainer.asides`).
- Commands renamed to "Quack: …". Settings and your saved API key carry over.

## 0.5.0
- Friendlier, less academic explanations: everyday words, no jargon or type signatures.

## 0.4.1
- Fixed the Refresh link showing as raw text in the popup footer.

## 0.4.0
- The bottom right of the popup shows the model, tokens in and out, and the estimated cost, or what the cache saved.
- The model setting is a dropdown with prices. **Choose Model** lists every model your API key can use.
- Effort and refusal fallbacks are only sent to models that accept them.

## 0.3.0
- Quieter design: a slim header that adapts to your theme, small accent labels, and shorter answers.

## 0.2.0
- A distinctive header and labels, so you can tell Quack's popup apart from VS Code's own hovers.
- New `functionExplainer.style` setting (`glass` or `plain`).

## 0.1.0
- First version: hover a selected function in Python, JavaScript or TypeScript to get an explanation from Claude, cached for each function body.
