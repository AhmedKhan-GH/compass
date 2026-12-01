# Compass

Compass is the technical skill practice platform from Sternbild. Each course is an ordered list of short exercises. The learner edits source files in the browser, and a sandboxed runner checks each task. Compass ships published courses for RTL design with Verilog and VHDL, plus an in-development plan for SystemVerilog.

## Workspace Commands

```bash
npm install
npm run runner:images     # build the runner images (needs Docker)
npm run runner            # start the runner service on 127.0.0.1:3101
npm run dev               # build the content index and start the site on 127.0.0.1:3100
npm run check             # lint, typecheck, and unit tests
npm run content:check     # validate the packs and run every reference and wrong solution
```

## Documentation

Product documentation lives under [`docs/`](docs/index.md), and [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) defines the contract between the parts.

Check documentation headings and build the MkDocs site in strict mode with `uv`:

```bash
uv run --no-project --python 3.12 \
  --with "git+https://github.com/AhmedKhan-GH/organization@docs-v2.3.4#subdirectory=packages/sternbild-docs" \
  sternbild-docs check-headings

uv run --no-project --python 3.12 \
  --with mkdocs==1.6.1 \
  --with mkdocs-material==9.8.1 \
  --with mkdocs-awesome-nav==3.3.0 \
  --with pymdown-extensions==13.1 \
  --with "git+https://github.com/AhmedKhan-GH/organization@docs-v2.3.4#subdirectory=packages/sternbild-docs" \
  mkdocs build --strict
```
