# Security

## Reporting a vulnerability

Please report security issues privately through GitHub's [private vulnerability reporting](https://github.com/vaibhavbaswal95/quack-vscode/security/advisories/new), not in a public issue. I'll reply as soon as I can.

## How Quack handles your data

- **Code sent:** only the selected function's source and its file name, and only when you ask for an explanation.
- **API key:** stored in VS Code's secret storage. It is never logged or written to settings unless you put it in `functionExplainer.apiKey` yourself.
- **Model output:** treated as untrusted. Before rendering, Quack strips images, links, URLs and raw HTML, and the popup can only run Quack's own Refresh and Set API Key commands.
- **Cache:** explanations are stored locally in VS Code's extension storage, and up to 500 are kept.
