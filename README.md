# simsim

simsim evolves small nervous systems in simulated worlds. A genome grows a matrix of connections, a body senses and moves, and energy decides who persists.

- [Plan](PLAN.md): stages, hypotheses, controls, and assumptions
- [Assumptions](docs/assumptions.md): what each set of runs takes as given, and what emerged
- [Principles](docs/principles.md): the biology it draws on, with sources and disputes
- [Log](LOG.md): what worked and what did not
- [Site](https://satra.github.io/simsim/): results and a simulator that runs in the browser

## Run it

Node 22 or later runs the engine, and [uv](https://docs.astral.sh/uv/) runs the analysis. The engine has no dependencies.

```bash
npm test                        # engine tests
node scripts/run.mjs --smoke    # a tiny version of every experiment
node scripts/run.mjs E02        # one full experiment, writes results/E02.json
node scripts/steps.mjs E11      # check stored champions at finer time steps
uv run simsim-site              # analyze results and build the site into _site/
python3 -m http.server -d _site # then open http://localhost:8000
```

## Layout

| Path | Contents |
| --- | --- |
| `engine/` | Genome, development, neural dynamics, senses, worlds, and evolution |
| `experiments/` | One file per experiment, with its hypothesis and control |
| `results/` | Results as JSON, written by CI |
| `analysis/` | Statistics, site builder, and a NumPy check of the core equations |
| `site/` | Page templates, charts, and the interactive simulator |

## Add an experiment

Copy a file in `experiments/`, write the hypothesis, control, and primary comparison, and add it to `experiments/index.js`. CI runs it on the next push to `main`.
