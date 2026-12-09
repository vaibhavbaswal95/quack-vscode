# Contributing to Quack

Thanks for helping. Bug reports, ideas and pull requests are all welcome.

## Reporting a bug

Open an [issue](https://github.com/vaibhavbaswal95/quack-vscode/issues/new/choose) and include:

- your VS Code version and operating system,
- the language of the file (Python, JavaScript or TypeScript),
- a small function that shows the problem, if you can share one,
- anything in the **Quack** output channel (**View → Output**, then choose **Quack**).

Please don't paste your API key or private code.

## Making a change

1. Fork the repo and create a branch.
2. Install and test:

   ```bash
   npm install
   npm test
   npm run typecheck
   ```

3. Press <kbd>F5</kbd> in VS Code to try your change in an Extension Development Host.
4. Add or update tests in `test/` for logic changes. The function detection (`src/extract.ts`), pricing (`src/models.ts`) and styling (`src/theme.ts`) are all plain TypeScript and easy to test.
5. Open a pull request that describes what changed and why. Add a line to `CHANGELOG.md`.

## A few conventions

- **Keep explanations short and human.** If you change the prompt in `src/explainer.ts`, bump `PROMPT_VERSION` so cached answers are regenerated.
- **Hover popups are sanitized.** VS Code only allows inline `color`, `background-color`, `display:inline-block` and `border-radius` styles. Markdown isn't parsed inside HTML blocks, so use HTML there, such as `<a href="command:…">`.
- **Adding a model:** add it to `MODELS` in `src/models.ts` *and* to the `functionExplainer.model` enum in `package.json`. A test checks that the two match.
