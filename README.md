# Quack: your nerdy code buddy

<img src="images/icon.png" width="96" align="right" alt="Quack">

Quack is the rubber duck on your desk that finally learned to talk. Select a function, hover over the selection, and Quack gives you a short, plain-language explanation of what the function does with its inputs: each parameter, what is returned, and any side effects. Explanations are written by Claude and cached, so the second hover is instant.

Works in **Python, JavaScript and TypeScript** (including JSX/TSX).

## How to use

1. Set your Anthropic API key: run **Quack: Set Anthropic API Key** from the Command Palette. The key is kept in VS Code's secret storage. Alternatively set `ANTHROPIC_API_KEY` in the environment VS Code starts from.
2. Select a function, or just its name (at the definition or at a call site), and hover over the selection.
3. Or put the cursor anywhere in a function and press <kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>E</kbd> (<kbd>Cmd</kbd>+<kbd>Alt</kbd>+<kbd>E</kbd> on macOS), or right-click and pick **Quack: Explain This Function**.

The popup has a slim frosted header with Quack's avatar and small accent labels, adapted to light and dark themes, so you can tell it apart from VS Code's own hovers. Switch to a plain look with `functionExplainer.style: "plain"`.

![Popup preview](images/popup-preview.png)

It reads like a colleague talking you through the code:

> **The gist:** Grabs the next few jobs that are ready and reserves them for this worker, so no other worker picks them up.
>
> **You hand it**
> - `topics`: which kinds of jobs to pick up.
> - `limit`: how many to grab at most (10 if you leave it out).
>
> **You get back:** the jobs it reserved, oldest first, ready to work on.
>
> **Watch out:** marks those rows as running in `task_queue`.
>
> **Quack's take:** `SKIP LOCKED` is doing the heavy lifting here. Neat.

"Quack's take" only appears when there's a neat trick or a hidden risk worth mentioning. Turn it off with `functionExplainer.asides: false`.

## How it finds the function

- If the selection contains a whole function, exactly that text is explained.
- If you selected a name, the extension follows it to its definition (so call sites and imported functions work) using VS Code's language features.
- Otherwise it explains the innermost function around the selection.
- For Python without a language server, simple indentation rules are used as a fallback.

## Settings

| Setting | Default | What it does |
|---|---|---|
| `functionExplainer.trigger` | `selection` | `selection`: hover only inside a selection. `functionName`: hover any function name, no selection needed (more API calls). |
| `functionExplainer.model` | `claude-opus-5-5` | Dropdown of Claude models with prices. **Quack: Choose Model** also lists any other model your key can use. |
| `functionExplainer.effort` | `low` | Effort level. `low` is fastest; raise it for trickier code. |
| `functionExplainer.maxTokens` | `4000` | Max tokens per explanation. |
| `functionExplainer.maxFunctionChars` | `30000` | Longer functions are not sent. |
| `functionExplainer.style` | `glass` | `glass`: slim frosted header and accent labels. `plain`: looks like VS Code's own hovers. |
| `functionExplainer.asides` | `true` | Allow an occasional one-line "Quack's take". |
| `functionExplainer.enabled` | `true` | Turn hover explanations off without uninstalling. |
| `functionExplainer.apiKey` | empty | Plain-text key. Prefer the Set API Key command. |

## Usage and cost

The bottom right of each popup shows the model, tokens in and out, and the estimated cost of that explanation at list prices. When the answer comes from the local cache it shows **cached** and how much the cache saved. Costs for models outside the built-in list aren't shown.

## Caching and privacy

Each explanation is cached by a hash of the model, language and function text (whitespace-only edits don't count as a change). Up to 500 explanations are kept across restarts. Use **Quack: Forget Cached Explanations** to reset, or the **Refresh** link in a popup to ask again.

Only the selected function's source code and file name are sent to the Anthropic API, and only when you trigger an explanation.

## Development

```bash
npm install
npm run build      # bundle to dist/extension.js
npm test           # unit tests for function detection and caching
npm run package    # build a .vsix
```

Press <kbd>F5</kbd> in VS Code with this folder open to launch an Extension Development Host.
