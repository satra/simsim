# Plan

simsim asks which dynamical systems and structures can learn efficiently, and which can change their sensitivity to light, sound, heat, pressure, touch, and gravity. Nervous systems are grown from genomes, placed in bodies, and selected in worlds with limited energy, competition, and chance.

Everything assumed here is current knowledge or a working choice, and either can be revised. Biological claims are cited by ID (for example, P2) from the [principles document](docs/principles.md).

## Questions

Set on December 23, 2026. The order below is the order of work.

| Order | Question | Experiments | State |
| --- | --- | --- | --- |
| 1 | Which of the 61 principles hold in these models? | All. The [Principles](docs/principles.md) page lists the state of each one | Updated after every experiment |
| 2 | When does memory start in evolution, and is it kept in activity with stable points, in weights, inside cells, or elsewhere? | E17, E18, E25, E28 | Recorded. It starts before neurons, in substances that feed back on themselves. In brains, holding a cue is there from the start, learning takes about 40 generations, and synapses carry what lasts through silence |
| 3 | How fast must the world change before learning pays? | E19 | Recorded. Between every 3 generations and once per life |
| 4 | Can such networks learn with much less energy than transformers? | E20 | Recorded. Not on this task. Brains took five times more operations and scored lower |
| 5 | What do creatures do when food moves and runs out, and when two species compete for it? | E21 | Recorded. They migrate with food of moderate speed, and lose food that is fast or patchy |
| 6 | Does evolution find better bodies when genes shape the body along with the brain? | E22 | Recorded. No clear gain in 80 generations, but body and brain come to depend on each other |
| 7 | Which parts of the brain can be removed without loss? | E23, E24 | Recorded. No part was needed for these tasks, so harder tasks have to come before finer detail |

| 8 | What can a body do before it has neurons, does it already remember, and when do neurons pay for themselves? | E27, E28, E29 | Recorded. It can forage, hold a cue, and learn, also at finer time steps. Neurons pay once signals must travel |
| 9 | Do genes that decide which sensors are built, and where, find the useful ones and drop the rest? | E26 | Recorded. They keep the useful sensor, and lose the rest slowly or not at all |
| 10 | What do neurons and changeable synapses add to learning, if bodies without them also learn? | E30 | Recorded. Changeable synapses pay with three meanings to learn. Without them, brains learned almost nothing. No lineage kept all three |
| 11 | How could the first neurons arise, if a whole brain at once is never kept? | E31 | Recorded. A cell that grows longer, in a body that becomes longer. Six of ten lineages got there, and none did in bodies that were long from the start |
| 12 | Do brains become cheaper than transformers when early lessons have to last for a long life? | E32 | Recorded. Yes for one lesson, at about 1/60 of the operations per gain of a transformer with its whole life in view. With three lessons, brains scored 0.20 against 0.84 |
| 13 | Which wiring patterns appear again and again, what causes them, and do they carry over to new tasks? | E33 | First case recorded. Center-surround wiring evolved in 18 of 20 lineages when activity and long wires both cost energy, and in none by chance |
| 14 | Can bodies with joints, many legs, or wings grow from one kind of part, with physics setting what each shape costs and does? | E36 | Recorded, on land. Bodies move, and most did not turn toward food, because food moved to the side only late in evolution (E41) |
| 15 | Do flat parts become wings when a creature leaps from a height, and how thick must the air be for its size? | E38 | Recorded. Yes, as gliding, where weight is small for the area, as in an insect. No body stays in the air. Next, a longer life in the air and a price for energy |
| 16 | Does one world with several sources of energy split into different bodies and ways of living? | E34 | Recorded for the flat world. Yes, if being good at one source costs ability on the others. With twice the sunlight, most creatures live on light and nearly stop. The sources move to grown bodies next |
| 17 | Which assumptions does attention need, and does evolution find it in neurons? | E35 | Recorded. Connections that change within seconds are enough, and nothing else tried here is. Next, fast connections in growing brains with several lessons |
| 18 | Can networks with fast connections keep three lessons for a long life, at a much lower cost than a transformer? | E37 | Recorded. Yes in six of eight lineages, at about 1/36 of the operations per gain of a transformer that sees its whole life. Next, longer lives in evolution, more lessons, and recurrent networks for comparison |
| 19 | Does the attention circuit help with a task it did not evolve for? | E39 | Recorded. Yes, from the first generations. The new task is closely related, so a less related one comes next |
| 20 | What does a price for growing tissue do to the shape of a body? | E40 | Recorded. A price on running makes bodies about eight times lighter. The added price for growth had no clear effect at this size |
| 21 | Do jointed bodies turn toward food once muscles report their length, or once cells keep themselves sensitive? | E41 | Recorded. Neither helped. Most lineages steer when food lies to the side from the first generation |
| 22 | Do evolved networks still learn for less energy when the trained network never reads its past again? | E42 | Recorded. No. A small trained network with gated units needs about 1/12 of the operations per gain. Next, how few lives and how little information learning needs, and a higher price on operations in evolution |
| 23 | Does the source of energy decide the shape of a grown body and whether it moves? | E43 | Recorded. Yes. On sunlight, bodies become broad, flat, and still, and with both sources all of them choose light. Next, grown bodies that shade, eat, and compete in one world |
| 24 | Do bodies turn toward food more often when they need to turn from the first generation? | E44 | Recorded. Yes, 9 of 10 lineages against 4 of 10. Later runs with grown bodies start with the full task |

### Control before neurons

Single cells, plants, and animals without neurons sense, move, and retain recent events (R7). Until now every creature in simsim started with a nervous system, so all control was credited to neurons. That may be wrong, and it also affects the question of when memory starts. This question therefore comes before the work on sensors in 3D and long lives, and it runs in the small worlds, where it is cheap.

The body is a sheet of eight cells, two across and four from front to back. Each cell runs the same reactions among three substances, set by genes, and each substance leaks into neighboring cells. Receptors act on the cells at the front. Effectors respond to the substances around them. Making a substance costs energy at the same rate as the output of a neuron.

- **What varies.** The distance between receptors and effectors: beside each other, one row apart, or three rows apart. Diffusion over a longer distance is slower and weaker, which stands in for a larger body.
- **Neurons as an addition.** Lineages start without neurons. One gene builds them and sets how strongly they act, and they pay the usual price of a brain. A group that has neurons from the start shows what they are worth where evolution does not find them.
- **Questions for the results.** Where neurons pay, whether they take over or add to the older control, and whether bodies without them can hold a cue or learn what it means.
- **Gradual origin (E31).** In E27 one gene built a whole brain, and no lineage kept it. In E31 the front cells can grow a process, one signal that acts on cells farther back. Length is a single gene that starts at zero and costs energy for every row. The body also becomes longer over generations, so that a slightly longer process helps at every point on the way. Six of ten lineages evolved one. Next, such cells need synapses that can change, and more than one signal, to become a network.
- **Left out.** Growth, metabolism beyond one energy store, contact between cells through springs, and slow gene state. These follow if the simple sheet falls short.

### Motifs

A motif here is a wiring pattern that passes three checks.

1. **It recurs.** Unrelated lineages reach it far more often than the same mutations do without selection.
2. **It has a cause.** It goes away when a limit, a need, or the structure of the world is removed.
3. **It carries over.** In a task it did not evolve for, it helps learning more than other wiring does.

Center-surround wiring comes first, because much is known about it. Networks trained to recognize images develop it when few cells carry the output of the eye ([Lindsey and colleagues 2019](https://arxiv.org/abs/1901.00945)). A developmental model grew it from random activity and Hebbian changes, with no visual input ([Linsker 1986](https://pmc.ncbi.nlm.nih.gov/articles/PMC386748)). Mirrored wiring of the two sides (E11) and attention follow.

### Attention

A network has attention when what it takes from the past depends on how well the past matches the present cue. The test looks only at behavior, so it is the same for a brain and a transformer. One past event is changed, and later choices should shift only when the cue matches that event.

Fast Hebbian changes of connections are formally the same as a linear form of attention ([Schlag and colleagues 2021](https://arxiv.org/abs/2102.11174)). Designed models can also build attention from short-term synapses ([Ellwood 2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC10849393)) or from neurons and astrocytes ([Kozachkov and colleagues 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC10450673)). Whether evolution finds it is open.

E35 uses networks of five small areas. One area gets a cue and one gets what came with it. Two are free, and one gives the answer. Genes set rules for each pair of areas and not single connections, as in the growing brains. Each network sees 4 to 16 new pairs once and then answers for each cue. Fast connections change by the product of activity on both of their sides and fade within a life.

A linear form of attention needs one fast connection, from cue to answer. The form in most transformers also makes past events compete, which in neurons would take a separate cell or group for each event. E35 gives some networks the cells and the competition for that. It does not include astrocytes.

### Bodies from one kind of part

The first 3D body has four legs because the design says so. In E36 no gene says leg, trunk, or wing. A body is a set of boxes with joints. One small set of rules is read again and again. It turns the state of a part into the state of the part at its tip and of the pair at its sides. A repeated trunk, a row of similar legs, and limbs with several joints all come from the same rules.

What a shape costs and does follows from physics.

| Property | Where it comes from |
| --- | --- |
| Weight, upkeep, and the price of growth | Volume |
| Strength | Cross-section of a part and its share of muscle |
| Force at speed | Falls as a muscle shortens faster |
| Lift and drag | Area, density of the medium, and speed squared |

A small animal in air moves as a larger one does in a thicker medium. Thicker media therefore stand in for small size, where flight is easiest. Flat parts are not told to be wings. They pay only if the medium can carry them. In E38 creatures leap from 5 m, and only the ground covered before landing counts.

### Sources of energy

Until now all food was alike. E34 adds four sources to one world.

| Source | Amount | Place and time | How it is sensed |
| --- | --- | --- | --- |
| Sunlight | Weak and steady | Everywhere, shared among leaves in the same place | Not needed |
| Scattered plants | Small items | Anywhere, and they keep coming back | Light |
| Rich patches | Four times as much per item | Many items in few places, until they are gone | Heat |
| Other creatures | What they carry | Where they are | Sound, only when they move |

Four genes divide one body between leaves, two kinds of gut, and teeth. How well an organ works is its share of the body raised to a power. With a power of 2, specialists do better, and with 0.5, a bit of everything does. Leaves slow a body down. After the flat world, the same sources move to the bodies that grow from one kind of part, where area, weight, and strength follow from the shape.

### Memory

A brain in this model can hold the past in four places, and each can be erased alone.

| Store | Variables | Lasts |
| --- | --- | --- |
| Activity | `x`, `y`, and the trace `q` | As long as the dynamics hold it. Stable points can hold it without limit |
| Fatigue | `a`, `z`, and receptor adaptation | 0.6 to 6 s |
| Cells | `h`, a lasting change in the excitability of a cell, added for E17 | Until it decays, at an inherited rate |
| Synapses | `W` | Until it decays, at an inherited rate |

Excitability changes with learning in real neurons, and its role as a store on its own is debated ([Titley and colleagues 2017](https://doi.org/10.1016/j.neuron.2017.05.021)). The principles document has no entry for it yet.

A memory that needs no input shows itself after silence. Two copies of a brain live the same life except for which cue is food. If they still differ after a minute of silence with nothing changed in cells or synapses, the network has more than one stable state.

### Energy

Brains and transformers are compared on the same task by the number of operations in one life, and by the number spent on evolution or training. The unit is one multiply-accumulate. A tanh, an exponential, or a division is entered as 10.

- **Brain.** Every synapse, every state variable of every cell, and every receptor is updated on every time step. Cells that cannot reach a motor are left out.
- **Transformer.** The smallest networks that learn the task. One reads what the receptors carry, twice per second. One gets each trial as a ready-made token, which is easier than what the brain gets.
- **Training signal.** The transformers train on the correct answer at every trial. Brains are selected on a total score.

Operations are not joules. These published values give a sense of scale, and none of them was measured on simsim.

| Basis | Value | Source |
| --- | --- | --- |
| 32-bit multiply and add in 45 nm logic, without memory access | 4.6 pJ | [Han and colleagues 2015](https://arxiv.org/abs/1506.02626), after Horowitz |
| Reading 32 bits from DRAM | 640 pJ | the same |
| One synaptic operation on the Loihi chip | 23.6 pJ | [Davies and colleagues 2018](https://doi.org/10.1109/MM.2018.112130359), simulated before production |
| One neuron in human gray matter, with its synapses | 2 nW | [Levy and Calvert 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC8364152) |
| One median text prompt to a large deployed model | 0.24 Wh, or about 860 J | [Google 2025](https://arxiv.org/abs/2508.15734) |

A large language model spends at least one operation per weight for each token. With a billion weights and 128 tokens, that is about 10^11 operations for one life of the choice task, or a million times the cost of a small transformer that was trained for it. A comparison with such a model would mostly measure how general it is, so E20 uses networks of matching size.

### Changing worlds and behavior

E19 varies how often the meaning of a cue changes, from never to every trial. E21 varies how fast the place of the food changes. Food falls in a zone that drifts around the world, uneaten food spoils, and patches are not refilled. Two species that sense food in different ways compete for it.

Each creature is watched for 20 s at a time, and fixed rules give that stretch one name.

| Behavior | Rule, tried in this order |
| --- | --- |
| Rests | Slower than 0.2 units per second |
| Tracks food | Turns correlate with the side of the food, above 0.3 |
| Steers away | The same correlation, below -0.3 |
| Travels | Ends more than 60% as far away as its path is long |
| Circles | Turns more than 0.5 radians per second in one direction |
| Wanders | Anything else |

### Genes that shape the body

The first 3D body had five shape genes: length, width, leg length, stiffness, and muscle strength. E22 uses sixteen, and each has a mechanical or sensory reason.

| Genes | Effect |
| --- | --- |
| Body length and width | Inertia in turns, weight, and the base that keeps the body upright |
| Stiffness and muscle strength | How much of each step the trunk absorbs, and the range of a step against its upkeep |
| Three pairs of legs, each present or absent | Support against cost |
| Length and place of each pair | Stride, height, and balance |
| Stance, and swing against lift | Stability to the side, and clearance of the foot |
| Eye angle | A wide angle tells left from right, and a narrow one looks ahead |

**Sensors.** Up to E25 every body got the same six pairs of sensors, and genes set only how sensitive they were and how far apart the eyes looked. E26 let genes decide which sensors are built, how many pairs of each, where they sit, and which way they face.

- **Physics.** The place of a sensor changes what reaches it. An eye sees in the direction it faces, an ear or a heat receptor responds to its own distance from the source, and a load or touch receptor responds to the feet near it.
- **Wiring.** A sensory cell grows at the place of its sensor, so the cost of distance applies to its connections.
- **Energy.** Each sensor has a price for existing and a price for its sensitivity. Each pair of legs and each unit of body mass has upkeep too, so a complex body costs more even at rest.
- **Test.** Two worlds in which food gives off only light or only sound. Useless senses should be lost and useful ones kept, each in its own world.

The body and the brain are inherited together, but the shape genes do not pass through the regulatory network yet. Linking them, so that one gene can change a leg and the cells that move it, is a later step. E26 showed that separate genes can already build bodies that steer by light or heat. It was kept apart until then, because changing both at once would hide the cause.

## Model

The nervous system is a matrix of connections `W` between cells, and each cell's output is a function of its weighted inputs.

```
tau_i dx_i/dt = -x_i + sum_j W_ij y_j + sum_j G_ij (x_j - x_i) + b_i + I_i - beta_i a_i
y_i           = tanh(x_i) / (1 + omega z_i)
da_i/dt       = (y_i - a_i) / tau_a                        fast adaptation
dz_i/dt       = alpha |y_i| - z_i (1 - |y_i|) / tau_z      waste, cleared mostly at rest
dq_j/dt       = (y_j - q_j) / tau_q                        presynaptic trace
dW_ij/dt      = c(age) eta_ij m (A q_j y_i + B q_j + C y_i) - d (W_ij - W_ij(0))
```

| Symbol | Meaning | Principles |
| --- | --- | --- |
| `W`, `G` | Chemical synapses (signed, directed) and gap junctions (symmetric) | N1, Y1, Y3 |
| `I` | Six senses, each on the left and right, plus taste and hunger | S1 to S7 |
| motor cells | Two motors in the flat world, eight muscle groups in the 3D world | M1 to M4 |
| `m` | Output of one modulatory cell, which gates learning | L2, Y5 |
| `c(age)` | Critical period: plasticity falls from 1 to an inherited floor | V5 |
| `z` | Waste that accumulates with activity and weakens output | Q2 |
| energy | Cost at rest, per unit of output, per unit of synaptic drive, per synapse, per receptor, and for movement | P1, P2, S7, M6 |

### Genome and development

The genome is a vector of 260 numbers. It does not list connections. It sets a small gene regulatory network, and development runs as follows.

1. Each cell reads its position and class, and its six genes settle to an expression pattern `e` (G2, V1).
2. Interneurons with a negative survival readout die (V3).
3. The attraction from cell `j` to cell `i` is `e_i' O e_j`, reduced with distance (G1, G3, D3).
4. Connections below a threshold are pruned (V3).
5. Time constants, resting drive, adaptation, and plasticity are read from the same pattern.

The remaining genes set the six sensitivities, their adaptation within life, and the shape of the 3D body. The wiring rule follows the genetic connectome model ([Barabási and Barabási 2020](https://doi.org/10.1016/j.neuron.2019.10.031)).

### Mirrored growth

Added after E02. Left and right cells read the same signals, so the two halves of the body grow alike, and connections across the midline follow a second wiring rule with its own 36 genes (V2). E11 separates the two changes.

### Simplifications

- Output is a graded rate, not spikes. Cells may excite and inhibit (against Y4). Synapses have no delay (against N3).
- Sensory cells are driven by the world only. They send signals and do not receive any.
- Glia are not modeled. Waste clearance and fuel supply are single terms.
- Life lasts seconds. The order of the time scales is kept, but the ratios are not.
- Stages 1 to 5 and 7 use a stated objective (energy gathered minus energy spent). Stage 6 has none: creatures divide when they have enough energy.

## Worlds

| World | Physics | Use |
| --- | --- | --- |
| None | The matrix alone | Dynamical regimes |
| Choice | Two cues, one turn, one taste | Learning within a lifetime |
| Flat | A walled plane, two motors, and items that signal through any of six senses | Foraging, and changes of sense |
| Population | A shared plane with food inflow, competition, division, hunger, and random deletion | Selection, drift, and extinction |
| Ecology | A larger plane that wraps around, with a moving food zone, patches that run out, and two species | Migration, and types of behavior |
| 3D | A soft four-legged body of masses and springs, with gravity, friction, relief, and an optional medium | Movement and steering |

## Stages

Each stage has a question, a hypothesis written before the run, a control, a measure, and a rule for what happens next. The full text for each experiment is in its file under `experiments/`, and the site shows it beside the result.

| Stage | Question | Experiments | Move on when |
| --- | --- | --- | --- |
| 0. Before neurons | What can a body do and remember without neurons, and when do neurons pay? | E27 to E29, E31 | The worth of neurons is known for each distance between receptor and effector |
| 1. Regimes | Where between silence and irregular activity is memory largest? | E01 | The solver reproduces the known transition at coupling 1 |
| 2. Forage | Does a grown brain evolve to find food, and does growth beat listing each connection? | E02, E11, E24 | Evolved genomes beat shuffled ones by 2 items per life |
| 3. Price | When should energy costs begin? | E03 | Movement survives full price |
| 4. Learn and remember | Does within-life learning evolve, where is it stored, when does it start, and what does it cost? | E04, E09, E14, E17 to E20, E23, E25, E30, E32, E35, E37, E39 | Learning evolves in at least half of the seeds |
| 5. Sense | What happens to a tuned brain when the physics of the signal changes? | E05, E12, E26 | Descendants recover, or a fresh start is shown to be better |
| 6. Compete | Do food, competition, and chance alone improve behavior, and when do populations die out? | E06, E07, E15, E21 | Living genomes beat a neutral shadow |
| 7. Move | Can the same genome format control a 3D body? | E08, E10, E13, E16, E22 | Evolved bodies steer to light, also at finer time steps |
| 8. Combine | Do learning and retuned senses survive in a 3D population? | Not run | Stages 4 to 7 succeed |
| 9. Refine | Which biological details (spikes, delays, dendrites, cell types with one sign) change an earlier result? | Not run | Each detail is kept only if it changes an outcome |

### Revisions

- **December 23, 2026.** E02 met its criterion, but the grown brains gathered food by wandering and did not use light, while listed brains did. The rule for stage 2 therefore replaced the default wiring rule. Pilots of mirrored growth used light in 7 of 8 lineages. E11 to E15 test it in every world. E05 relied on ancestors that use light, and they did not, so E12 repeats it.

- **December 23, 2026, later.** The strongest 3D bodies exploited the fixed time step (see the log). E03, E08, E10, and E13 are set aside. A result now needs to hold at finer time steps before it counts, and 3D evolution varies the step between worlds (E16).

- **December 23, 2026, new goals.** The questions at the top of this page now set the order of work. In E04, E09, and E14 the cues always swapped at half life, and a few lineages learned the schedule. From E17 on, the swap comes at a random time.

### Search strategy

Search moves from cheap to expensive. A structure earns a 3D run only after it has passed the smaller worlds. Failures direct the search as much as successes: E03 exists because silent brains took over the first 3D pilots.

Learning efficiency is separated from evolved performance in three ways: the meaning of cues changes in every life, so no inherited rule can score above zero; taste is scrambled in a control; and plasticity is switched off in the evolved brain.

### Statistics

- The unit of analysis is one independent evolutionary run (a seed), not a creature or a trial.
- Champions are chosen on worlds that selection never used, and tested on another new set.
- Each experiment has one primary comparison with a smallest effect that matters, fixed before the run. Intervals are 95% bootstrap intervals over seeds.
- A result is *set aside* when a fault in the method is found afterward. It stays on the site with the reason.
- *Supported*: the interval lies above zero and the mean reaches the smallest effect. *Not supported*: the interval lies below the smallest effect. *Unclear*: anything else.
- Secondary comparisons are descriptive and are not corrected for multiplicity.
- Pilot runs used different seeds. What they changed is listed in the log.

## Tests named in the principles document

| Test | Covered by | State |
| --- | --- | --- |
| Gradient climbing with few neurons (S8) | E02, E11 | Failed with plain growth. Mirrored growth is under test |
| Grown against listed wiring (G1, G3) | E02 | Listed wiring was better at 33 cells. Larger brains not tested |
| Useless sense lost over generations (S7) | E26 | Useful senses were kept, and useless ones lost in half of the lineages. Longer runs needed |
| Learning when the world varies (R3) | E04, E14, E19 | Passed for rate of change: learning evolved in part of the range. Reliability of cues not tested |
| Activity under scarcity (P3), connection cost and modularity (R4), gap junctions alone (Y3), branched neurons (D2) | None | Not started |
| Control without neurons across body sizes (R7) | E27 | Distance between receptor and effector stands in for size |
| Overproduction and pruning (V3), clearance (Q2) | E23, E24 | Failed at this size. Lineages without pruning or waste did as well or better |

## Proposed runs

These are larger than the current limit, or change the direction of the work, and have not been started. Times are extrapolated from recorded runs on two-core runners, unless noted.

1. **Combined 3D population (stage 8).** Mirrored bodies compete for food with no stated objective, and the meaning of cues changes within life. With 200 bodies, 10,000 s, and 24 runs, about 9 hours, or under one hour as an array job on a cluster.
2. **Memory load with mirrored growth.** Repeat E09 with one to four pairs of cues, to find where activity stops being enough. About 3 hours. E17 tests the same idea with silent periods in place of more pairs.
3. **Brain size.** Grown against listed wiring from 33 to 130 cells, to test where compression pays (G1). About 4 hours.
4. **Every change of sense.** All 30 ordered pairs of the six senses, as a map of which sense is easiest to reach from which. About 3 hours.

## Ideas from other fields

| Field | Used now | Later |
| --- | --- | --- |
| Dynamical systems | Spectral radius, Lyapunov exponents, memory capacity | Attractor maps of evolved brains |
| Statistical physics | Extinction boundary, mean-field balance, inequality of energy | Finite-size scaling of the boundary, collective movement |
| Genetics | Regulatory network, drift, neutral shadow | Gene duplication, linkage, separate species |
| Neuroscience | Modulated plasticity, critical period, adaptation, waste | Spikes, dendrites, delays, sleep |
| Computing | Compressed genome, a single engine for CI and the browser | Quality-diversity search, larger parallel runs |

## Technical choices

- **One engine.** The simulator is plain JavaScript with no dependencies. The experiments in CI and the simulator in the browser run the same files. A NumPy version of the core equations checks the engine.
- **Reproducible.** Each run depends only on its configuration and seed.
- **CI.** Tests run on every push. An experiment runs again only when its code, its configuration, or the engine files it uses have changed. Results are committed as JSON, and the site is rebuilt from them. The commit is made with the built-in token, which does not start another workflow, and the push triggers ignore `results/`.
- **Size.** Every experiment should finish in about 25 minutes on a standard runner. Larger runs are listed under Proposed runs and wait for approval.
- **License.** Apache-2.0. No code was copied from other projects.

## Related work

- [Evolving Virtual Creatures](https://doi.org/10.1145/3596711.3596785) (Sims 1994): bodies and controllers evolved together in 3D.
- [Genomic bottleneck](https://doi.org/10.1073/pnas.2409160121) (Shuvaev and colleagues 2024): compressed genomes for artificial networks.
- [Lifelong Neural Developmental Programs](https://arxiv.org/abs/2406.09787) (Plantec and colleagues 2024): networks that keep growing during life. The code is MIT licensed and is a candidate for comparison.
- [Activity-dependent plasticity in grown networks](https://arxiv.org/abs/2604.03386) (Medvid and colleagues 2026): plasticity amplified good wiring and did not rescue poor wiring.
- [Associative learning in evolved dynamical networks](https://doi.org/10.1177/1059712308097316) (Izquierdo, Harvey, and Beer 2008): learning without synaptic change.
- [JaxLife](https://arxiv.org/abs/2409.00853): an open-ended world with shared bodies and learned messages.
- [Neutral shadow](https://people.reed.edu/~mab/papers/alife6.pdf) (Bedau, Snyder, and Packard 1998): the control used in E07.
