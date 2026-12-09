<p align="center">
  <img src="images/icon.png" width="112" alt="Quack icon: a duck in nerd glasses between code brackets">
</p>

<h1 align="center">Quack</h1>

<p align="center">
  <b>Your nerdy code buddy for VS Code.</b><br>
  Select a function, hover it, and a friendly duck tells you in plain words what it does with its inputs.
</p>

<p align="center">
  <a href="https://github.com/vaibhavbaswal95/quack-vscode/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/vaibhavbaswal95/quack-vscode?label=release&color=6366F1"></a>
  <a href="https://github.com/vaibhavbaswal95/quack-vscode/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/vaibhavbaswal95/quack-vscode/actions/workflows/ci.yml/badge.svg"></a>
  <img alt="VS Code 1.90+" src="https://img.shields.io/badge/VS%20Code-1.90%2B-0EA5E9">
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-22C55E"></a>
</p>

---

Quack is the rubber duck on your desk that finally learned to talk. When you land in unfamiliar code, select a function and hover it. Quack reads it and answers the way a helpful colleague would: what it's for, what each input does, what you get back, and anything that might surprise you.

<p align="center">
  <img src="images/popup-preview.png" alt="Quack's hover popup explaining a claimTasks() function, shown in a dark and a light theme">
</p>

## Why Quack

- **Plain words, not a spec.** Quack says "grabs the next few jobs and reserves them so no one else picks them up", not "atomically claims pending rows".
- **Right where you're reading.** The explanation appears in the normal hover popup. You don't need to switch to a chat panel or paste code anywhere.
- **Follows the code.** Select a function call, and Quack explains the function it calls, even when that function lives in another file.
- **Fast and cheap the second time.** Explanations are cached for each function body, so hovering the same function again is instant and free, even after a restart.
- **Costs are visible.** Every popup shows the tokens used and the estimated cost, so there are no surprise bills.

Works with **Python, JavaScript and TypeScript** (including JSX and TSX).

## Install

Quack isn't on the VS Code Marketplace yet. Install it from a release:

1. Download `function-explainer-<version>.vsix` from the [latest release](https://github.com/vaibhavbaswal95/quack-vscode/releases/latest).
2. In VS Code, open the Extensions view (<kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>X</kbd>), click **⋯** at the top, and choose **Install from VSIX…**.

   Or from a terminal:

   ```bash
   code --install-extension function-explainer-0.6.1.vsix
   ```

3. Reload the window when VS Code asks.

## Set up your API key

Quack uses Claude through the [Anthropic API](https://console.anthropic.com/), so you need an API key.

1. Open the Command Palette (<kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>P</kbd>, or <kbd>Cmd</kbd>+<kbd>Shift</kbd>+<kbd>P</kbd> on macOS).
2. Run **Quack: Set Anthropic API Key** and paste your key.

The key is stored in VS Code's encrypted secret storage, not in your settings file. If you'd rather not store it there, set `ANTHROPIC_API_KEY` in the environment VS Code starts from and Quack will use that instead.

## Use it

| To… | Do this |
|---|---|
| Explain a function | Select the function (or just its name) and hover the selection. |
| Explain the function your cursor is in | Press <kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>E</kbd> (<kbd>Cmd</kbd>+<kbd>Alt</kbd>+<kbd>E</kbd> on macOS), or right-click and choose **Quack: Explain This Function**. |
| Explain a function you're calling | Select the call's name and hover it. Quack jumps to the definition. |
| Ask again | Click **Refresh** at the bottom right of the popup. |

### What you'll see

| Section | What it tells you |
|---|---|
| **The gist** | What the function is for, in one or two sentences. |
| **You hand it** | Each input and what happens to it, including defaults. |
| **You get back** | What comes back, and when it throws. |
| **Watch out** | Only shown when the function changes something outside itself, such as a database, a file, the network or its arguments. |
| **Quack's take** | Occasionally, a one-line aside about a neat trick or a hidden risk. You can turn this off. |

The bottom right shows the model, tokens in and out, and the estimated cost, for example `Opus 5.5 · 897 in · 230 out · $0.0082`. When the answer comes from the cache, it shows `cached` and how much the cache saved.

## Choose a model

Quack uses **Claude Opus 5.5** by default. To change it, pick a model from the **Quack › Model** dropdown in Settings, where each model is listed with its price. Or run **Quack: Choose Model**, which also lists any other models your API key can use.

| Model | Good for | Input / output per 1M tokens |
|---|---|---|
| Claude Opus 5.5 (default) | The best explanations | $4 / $20 |
| Claude Sonnet 5.5 | Strong and faster, about half the cost | $2 / $10 |
| Claude Haiku 5.5 | Fastest and cheapest, fine for simple code | $0.10 / $0.50 |
| Claude Fable 5.2 | Anthropic's most capable model, for tricky code | $8 / $40 |

Prices are Anthropic's list prices as of December 2026. Older models are in the dropdown too. A typical explanation uses about 700 to 1,500 tokens in total, which costs well under a cent on Opus 5.5.

## Settings

| Setting | Default | What it does |
|---|---|---|
| `functionExplainer.trigger` | `selection` | `selection` explains only when you hover a selection. `functionName` explains whenever you hover any function name (this makes more API calls). |
| `functionExplainer.model` | `claude-opus-5-5` | Which Claude model to use. |
| `functionExplainer.effort` | `low` | How hard the model thinks. `low` is fastest. Raise it for gnarly code. |
| `functionExplainer.asides` | `true` | Allows the occasional "Quack's take". |
| `functionExplainer.style` | `glass` | `glass` shows Quack's header and labels. `plain` looks like VS Code's own hovers. |
| `functionExplainer.maxTokens` | `4000` | The longest response allowed. |
| `functionExplainer.maxFunctionChars` | `30000` | Functions longer than this aren't sent. |
| `functionExplainer.enabled` | `true` | Turns hover explanations off without uninstalling. |
| `functionExplainer.apiKey` | empty | A plain-text key. Prefer the **Set Anthropic API Key** command. |

Other commands: **Quack: Forget Cached Explanations** clears the cache.

## Privacy

- Quack sends code to the Anthropic API **only when you ask for an explanation**: when you hover a selection, use the shortcut, or click Refresh.
- It sends only the **selected function's source and its file name**. It never sends the rest of the file or your project.
- Explanations are cached on your machine in VS Code's extension storage, and up to 500 are kept.
- Your API key is kept in VS Code's secret storage.

Anthropic's handling of API data is described in its [privacy policy](https://www.anthropic.com/legal/privacy).

## How it works

1. **Find the function.** Quack asks VS Code's language features where the selected name is defined and which function surrounds it. For Python files without a language server, it falls back to simple indentation rules.
2. **Check the cache.** The cache key is a hash of the model, the prompt version and the function's code, with whitespace normalised so reformatting doesn't count as a change.
3. **Ask Claude.** Quack sends one short request with a prompt that asks for a friendly, jargon-free answer of under 80 words.
4. **Render.** The answer appears in the hover popup. VS Code only allows a few styles there, so Quack's header is drawn as a small inline SVG image.

## Build from source

You need Node.js 20 or newer.

```bash
git clone https://github.com/vaibhavbaswal95/quack-vscode.git
cd quack-vscode
npm install
npm test           # unit tests for function detection, caching, pricing and styling
npm run package    # builds function-explainer-<version>.vsix
```

To try changes live, open the folder in VS Code and press <kbd>F5</kbd> to start an Extension Development Host.

| Path | What's there |
|---|---|
| `src/extension.ts` | Activation, the hover provider, commands, and the popup layout |
| `src/extract.ts` | Text-based function detection (the fallback) |
| `src/explainer.ts` | The Claude request, the prompt and the cache |
| `src/models.ts` | The model list and prices |
| `src/theme.ts` | The header SVG, the duck and the labels |
| `test/` | Unit tests (`node --test`) |

## Contributing

Issues and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE) © Vaibhav
