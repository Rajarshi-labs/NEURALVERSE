# Contributing

Thanks for taking an interest in NEURALVERSE. Contributions that improve correctness, clarity, accessibility, reliability, or performance are welcome.

## Before you start

- Read the [README](README.md) and the scientific limitations in [docs/SCIENTIFIC_SCOPE.md](docs/SCIENTIFIC_SCOPE.md).
- For a substantial change, open an issue first so the scope can be discussed before implementation.
- Keep pull requests focused. Avoid mixing visual redesigns, numerical changes, and unrelated refactoring in one change.

## Development setup

Requirements: Node.js 22.12 or later, npm, and Git.

```bash
git clone https://github.com/Rajarshi-labs/NEURALVERSE.git
cd NEURALVERSE
npm ci
npm run dev
```

On Windows PowerShell, use `npm.cmd` if the npm PowerShell shim is blocked by the local execution policy. For a reproducible install, run `npm.cmd ci`.

## Checks before opening a pull request

Run the checks relevant to your change after a clean install (`npm ci`):

```bash
npm run typecheck
npm test
npm run validate:shaders
npm run build
```

The shader validation step requires `glslangValidator`. CI installs it on the runner.

For rendering changes, include the browser, GPU, quality preset, display resolution, and screenshots where possible. Do not describe a visual or performance result as verified unless it was actually tested on the stated hardware.

## Pull request guidelines

1. Branch from the latest `main` using a short descriptive branch name.
2. Explain the problem and the implementation.
3. List the checks you ran and any checks you could not run.
4. Include before/after screenshots for visible changes.
5. Update the relevant documentation when behaviour, controls, architecture, or scientific assumptions change.
6. Keep generated `dist/` output and local environment files out of source commits.

By contributing, you agree that your contributions are provided under the repository's [MIT License](LICENSE).
