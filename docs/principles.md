# Principles of nervous systems for simsim

Version 1.1, reviewed December 23, 2026. This version adds R7 and revises R1.

This document is the reference that simsim draws on. It lists 61 principles of nervous systems, bodies, development, and evolution, each with a confidence rating, sources, and modeling choices ordered from simple to detailed. Quantities, limits, and disputes are given where they affect a model. Every entry is the current state of knowledge and may change. Principle IDs are stable, so code, experiments, and issues can cite them.

## How to read an entry

- **Confidence.** *Established*: repeated across methods or species. *Supported*: good evidence with a limited range of species, methods, or conditions. *Disputed*: competing results or interpretations are current.
- **Models.** Level 1 is the simplest useful form. Higher levels add detail and cost. A level is worth adding only when it changes an outcome that simsim measures.
- **Sources.** Each source was opened during this review. The reference list marks the depth: abstract, full-text passages, or web page. Abstracts were read through PubMed.
- **Defaults** in the text are proposals for the simulator, not measurements.

## Principles to use first

| Order | Principle | Role in the first simulations |
| --- | --- | --- |
| 1 | N1, Y1, Y3: leaky units with signed, directed synapses and symmetric gap junctions | Define the state equation and the two connection matrices |
| 2 | P1, P2: a cost for each neuron at rest, plus a cost for activity and synapses | Gives selection a reason to keep networks small and quiet |
| 3 | G1, G3: a genome too small to list every connection | Defines the developmental vector and the main comparison with direct encoding |
| 4 | R2, R5: reproduction from surplus energy, and random deletion | Defines fitness without a hand-written objective, and sets drift |
| 5 | L2, L3, R3: gated plasticity, stabilization, and a cost of learning | Lets the simulator ask when learning is worth its price |
| 6 | S1: sensors that adapt and saturate | Makes sensitivity to light, sound, heat, touch, and gravity evolvable through a few parameters |

## Weakest and most disputed areas

| Area | State of the evidence | Consequence for simsim |
| --- | --- | --- |
| Waste clearance in sleep (Q2) | Groups report opposite effects of sleep, and no standard measurement exists | Keep rest and clearance as separate switches. Test both signs. |
| Learning rules in vivo (L1, L2) | Pair-based spike-timing rules fail at physiological calcium. The content of the dopamine signal is contested. | Treat the learning rule as evolvable, not fixed |
| Learning in multilayer circuits (L4) | No agreed biological mechanism for assigning credit | Do not assume error backpropagation within a life |
| Criticality (C2) | Power laws appear in brains, and also in models that are not critical | Measure distance from instability. Do not select for power laws. |
| Function from wiring (C4) | Anatomy predicts measured signaling poorly in *C. elegans* | Do not expect a connectome-like W to produce behavior without tuned dynamics |
| Genome to wiring (G1, G3) | The need for compression is clear. The actual rules are known for few circuits. | Compare several decoders |
| Origin of nervous systems (R1) | One or more independent origins are both argued. The first networks may have been synaptic or chemical. | Allow neuron-free, synapse-only, gap-only, and mixed starting points |

## Formulation

The system is a set of neurons coupled by two matrices, driven by sensors, and read out by muscles. A genome vector sets the matrices and functions through development.

| Symbol | Meaning |
| --- | --- |
| x_i, y_i = f_i(x_i) | Internal state and output of neuron i |
| W (N × N) | Chemical synapses from j to i: signed, directed, sparse |
| G (N × N) | Gap junctions: symmetric, non-negative |
| u, B | Sensor signals and the matrix that delivers them |
| a, M | Muscle activations and the motor readout matrix |
| E, Q | Body energy store and accumulated waste |
| g, D | Genome vector and developmental function |
| m, e_ij | Modulatory signal and eligibility trace |

```
tau_i dx_i/dt = -x_i + sum_j W_ij y_j(t - d_ij) + sum_j G_ij (x_j - x_i) + sum_k B_ik u_k + b_i + noise
dE/dt         = intake - (c_N N + c_W sum_ij |W_ij| L_ij + c_y sum_i y_i + c_s sensors + c_m muscle)
de_ij/dt      = -e_ij / tau_e + H(x_i, y_j)
dW_ij/dt      = eta m(t) e_ij - decay
(W, G, B, M, tau, f, eta, m) at birth = D(g, position, age, activity)
```

This rate model is a common starting point rather than a description of any one animal. The dynamical systems view, in which computation is the evolution of a population state, has a developed set of analysis tools ([Vyas et al. 2020](https://doi.org/10.1146/annurev-neuro-092619-094115)).

## Time scales

| Process | Typical time | Principle |
| --- | --- | --- |
| Action potential | about 1 ms | N2 |
| Chemical synaptic delay | about 0.5 ms | Y1 |
| AMPA and fast GABA-A currents | 2 to 6 ms decay | Y1 |
| NMDA current | 40 to 100 ms decay | Y1 |
| Muscle activation and deactivation | about 10 ms and 40 ms (model defaults) | M2 |
| Eligibility for learning | about 1 to 10 s | L2 |
| Synaptic scaling | 4 to 24 h or longer | L3 |
| Critical period, cat visual cortex | weeks | V5 |
| Synapse elimination, human prefrontal cortex | years to decades | V3 |
| Selection | generations | R2 |

Simulations cannot cover this range at real ratios. The proposal is to preserve the order of the time scales and to report the compression used.

## Neurons

### N1. Neurons integrate input with leak

A neuron keeps a voltage across its membrane, sums currents, and loses charge through leak. Its response therefore depends on recent input, not only on current input.

- **Quantities.** Resting potential is typically near -60 mV and ranges from about -80 to -40 mV ([Byrne, Neuroscience Online](https://nba.uth.tmc.edu/neuroscience/m/s1/chapter01.html)). Specific membrane capacitance is usually taken as 1 µF/cm². Human layer 2/3 pyramidal neurons measured about 0.5 µF/cm² ([Eyal et al. 2016](https://doi.org/10.7554/eLife.16553)).
- **Confidence.** Established.
- **Limits.** One time constant per neuron ignores active currents and spatial extent (D1, D2).
- **Models.**
    1. Leaky rate unit with evolvable tau_i.
    2. Leaky integrate-and-fire.
    3. Conductance-based membrane.
    4. Multicompartment cell.

### N2. Many neurons signal with all-or-none spikes, and others use graded potentials

Voltage-gated channels regenerate the signal, so it travels without loss. Small animals can rely on graded signals over short distances.

- **Quantities.** A nerve action potential lasts about 1 ms ([Byrne, Neuroscience Online](https://nba.uth.tmc.edu/neuroscience/m/s1/chapter01.html)).
- **Confidence.** Established.
- **Limits.** A recorded *C. elegans* sensory neuron was nearly isopotential and lacked classical sodium spikes ([Goodman et al. 1998](https://doi.org/10.1016/s0896-6273(00)81014-4)). The AWA olfactory neuron of the same animal fires calcium action potentials ([Liu et al. 2018](https://doi.org/10.1016/j.cell.2018.08.018)). Spiking is therefore not a requirement for a working nervous system.
- **Models.**
    1. Saturating f, such as tanh or a logistic function.
    2. Integrate-and-fire.
    3. The two-variable Izhikevich model, which reproduces known spiking and bursting patterns at low cost ([Izhikevich 2003](https://doi.org/10.1109/TNN.2003.820440)).
    4. Hodgkin-Huxley equations.
- **Evidence.** A published comparison covers the cost and range of these models ([Izhikevich 2004](https://doi.org/10.1109/TNN.2004.832719)).
- **For simsim.** Begin with graded units. Add spikes when bodies become large enough for signal loss or delay to matter, and test whether spikes evolve.

### N3. Signals take time to travel

Delay grows with distance and falls with axon diameter and myelin.

- **Quantities.** Unmyelinated axons conduct at about 0.5 to 10 m/s, and myelinated axons at up to 150 m/s ([Purves et al. 2001](https://www.ncbi.nlm.nih.gov/books/NBK10921/)). Maximum velocity measured 42 m/s in shrews and 70 m/s in elephants, so large animals have conduction delays more than 50 times longer ([More et al. 2010](https://doi.org/10.1098/rspb.2010.0898)).
- **Confidence.** Established.
- **Limits.** Myelin increases speed, but it need not save energy, because maintaining the myelinating cells has its own cost ([Harris and Attwell 2012](https://doi.org/10.1523/JNEUROSCI.3430-11.2012)).
- **Glia.** Myelin is glial. The stand-in is a per-axon speed multiplier with a build cost and a maintenance cost.
- **Models.**
    1. No delay beyond one time step.
    2. Delay equal to distance divided by one velocity.
    3. Velocity set per connection, with cost rising with speed.

### N4. Neural signals are noisy

Random opening of channels, random release of transmitter, and sensory noise vary the response to the same input.

- **Quantities.** Channel noise sets a lower limit near 0.1 µm for the diameter of axons that carry spikes ([Faisal et al. 2005](https://doi.org/10.1016/j.cub.2005.05.056)).
- **Confidence.** Established. The size of the effect on behavior depends on the task ([Faisal et al. 2008](https://doi.org/10.1038/nrn2258)).
- **Limits.** Noise can also help, for example by exposing signals below threshold ([Faisal et al. 2008](https://doi.org/10.1038/nrn2258)).
- **Models.**
    1. Gaussian noise on x.
    2. Poisson output or stochastic synapses.
    3. Noise that falls with neuron size or synapse number, so that reliability has a price.

### N5. Temperature changes neural speed

Rates of channel gating and synaptic transmission rise with temperature. Most animals do not regulate body temperature, so circuits must tolerate the change.

- **Quantities.** Between 7 and 23 °C, the crab pyloric rhythm sped up about fourfold (Q10 near 2.3), while the phase relations between neurons stayed nearly constant ([Tang et al. 2010](https://doi.org/10.1371/journal.pbio.1000469)).
- **Confidence.** Supported. The best evidence comes from one crustacean circuit.
- **Models.**
    1. No effect.
    2. Scale all rates by Q10^((T - T_ref)/10).
    3. A separate, evolvable Q10 for each process.
- **For simsim.** This links heat as an environmental variable to neural dynamics directly, not only through a heat sensor.

## Synapses

### Y1. Chemical synapses are directed, signed, and delayed

Transmitter released by one neuron opens channels in another. The receptor, together with the ion gradients, sets the sign and duration of the effect.

- **Quantities.** Delay is about 0.5 ms ([The Brain from Top to Bottom](https://thebrain.lecerveau.ca/flash/d/d_01/d_01_m/d_01_m_ana/d_01_m_ana.html)). Textbook decay times are 2 to 5 ms for AMPA, 40 to 100 ms for NMDA, about 6 ms for fast GABA-A, and hundreds of milliseconds for GABA-B currents ([Gerstner et al. 2014](https://neuronaldynamics.epfl.ch/online/Ch3.S1.html)).
- **Confidence.** Established.
- **Limits.** Current through an NMDA receptor depends on postsynaptic voltage, so a synapse is not always a fixed weight.
- **Models.**
    1. W_ij y_j.
    2. First-order synaptic filter with a time constant per type.
    3. Conductance with a reversal potential.
    4. Voltage-dependent NMDA-like conductance.

### Y2. Synaptic strength depends on recent use, and release is probabilistic

Repeated spikes deplete or facilitate release. The same synapse can therefore pass changes in input while suppressing constant input.

- **Quantities.** Release probability averages up to about 0.5 in slices and is probably much lower in vivo ([Borst 2010](https://doi.org/10.1016/j.tins.2010.03.003)).
- **Confidence.** Established for the phenomenon. Values in vivo are supported but indirect.
- **Evidence.** The rate of depression determines whether a connection conveys firing rate or temporal coherence ([Tsodyks and Markram 1997](https://doi.org/10.1073/pnas.94.2.719)). Synaptic dynamics vary with cell type in mouse and human cortex ([Campagnola et al. 2022](https://doi.org/10.1126/science.abj5861)). Short-term plasticity supports several computations ([Abbott and Regehr 2004](https://doi.org/10.1038/nature03010)).
- **Models.**
    1. Static W.
    2. One resource variable per presynaptic neuron.
    3. Tsodyks-Markram depression and facilitation per synapse.
    4. Stochastic vesicle release.

### Y3. Gap junctions couple neurons electrically

Channels between two cells pass current and small molecules directly. Coupling acts in both directions, has almost no delay, and tends to synchronize cells.

- **Quantities.** The original *C. elegans* reconstruction reported about 5,000 chemical synapses, 2,000 neuromuscular junctions, and 600 gap junctions ([White et al. 1986](https://doi.org/10.1098/rstb.1986.0056)). A later reconstruction reported 1,447 gap-junction edges and 4,887 chemical edges in a graph that includes muscles and other end organs ([Cook et al. 2019](https://doi.org/10.1038/s41586-019-1352-7)).
- **Confidence.** Established. Their number is uncertain, because gap junctions are difficult to identify in electron micrographs ([Varshney et al. 2011](https://doi.org/10.1371/journal.pcbi.1001066)).
- **Limits.** Some junctions rectify, and many change with neuromodulators and activity ([Pereda 2014](https://doi.org/10.1038/nrn3708)). In mammals, robust coupling in the best-studied circuits requires connexin36 ([Connors and Long 2004](https://doi.org/10.1146/annurev.neuro.26.041002.131128)).
- **Models.**
    1. G_ij (x_j - x_i) with G symmetric.
    2. G that depends on voltage difference.
    3. G modified by m(t) or activity.
    4. G high early in development and reduced later, as in several preparations ([Pereda 2014](https://doi.org/10.1038/nrn3708)).
- **For simsim.** G adds stable averaging. Large G reduces the effective dimension of the network, which gives a simple prediction to test.

### Y4. A neuron usually has a consistent transmitter output, with known exceptions

Many models assign each neuron one sign, excitatory or inhibitory.

- **Confidence.** Supported as a rule of thumb. Neurons that release more than one primary transmitter occur in many circuits, and the set can change in development and disease ([Vaaga et al. 2014](https://doi.org/10.1016/j.conb.2014.04.010)).
- **Limits.** The sign belongs to the receptor, so one transmitter can excite one target and inhibit another.
- **Models.**
    1. Free signs.
    2. One sign per column of W.
    3. A transmitter type per neuron and a receptor type per target, with sign from a lookup table.
- **For simsim.** Compare free and fixed signs. The constraint reduces the search space, and its effect on evolvability is an open modeling question.

### Y5. Neuromodulators and peptides reconfigure circuits

Slow, diffuse signals change excitability and synaptic strength, so one wiring diagram supports several functional circuits ([Marder 2012](https://doi.org/10.1016/j.neuron.2012.09.010)).

- **Quantities.** The draft peptide network of *C. elegans* has high connection density and a decentralized structure ([Ripoll-Sánchez et al. 2023](https://doi.org/10.1016/j.neuron.2023.09.043)). Some peptide-dependent signaling acts in less than a second ([Randi et al. 2023](https://doi.org/10.1038/s41586-023-06683-4)).
- **Confidence.** Established for the principle. Network maps are supported and depend on expression and binding data.
- **Models.**
    1. One global gain m(t) driven by energy or reward.
    2. Several modulators, each with a receptor vector that scales f, W, or eta.
    3. A diffusing concentration field in 3D space.

## Dendrites and shape

### D1. Dendrites filter and delay their inputs

Dendrites are leaky cables. Distant inputs arrive smaller and later unless the cell compensates.

- **Confidence.** Established.
- **Evidence.** Changing dendritic geometry alone, with channel types and densities held constant, reproduced a range of cortical firing patterns in models. A two-compartment model preserved the essential behavior ([Mainen and Sejnowski 1996](https://doi.org/10.1038/382363a0)).
- **Models.**
    1. Point neuron.
    2. Attenuation and delay per input, set by distance.
    3. Two compartments.
    4. Full cable model.

### D2. Dendrites are nonlinear subunits

Voltage-gated channels and NMDA receptors let a branch respond more than linearly to clustered input. One neuron can then act like a small network ([London and Häusser 2005](https://doi.org/10.1146/annurev.neuro.28.061604.135703)).

- **Evidence.** In a detailed model, the firing rate of a CA1 pyramidal cell matched a two-layer network with several dozen sigmoidal branches ([Poirazi et al. 2003](https://doi.org/10.1016/s0896-6273(03)00149-1)). Matching the spike timing of a layer 5 cell model required a network of five to eight layers, and one hidden layer was enough after NMDA receptors were removed ([Beniaguev et al. 2021](https://doi.org/10.1016/j.neuron.2021.07.002)). Human dendrites showed graded calcium spikes that can separate inputs that are not linearly separable ([Gidon et al. 2020](https://doi.org/10.1126/science.aax6239)).
- **Confidence.** Supported. Nonlinear events are well demonstrated in vitro. Their contribution during behavior is less certain ([Major et al. 2013](https://doi.org/10.1146/annurev-neuro-062111-150343)).
- **Models.**
    1. Point neuron.
    2. Sum of K sigmoidal branches: x_i = sum_k f_b(sum_j W_ikj y_j).
    3. Branch-specific plasticity.
    4. Compartmental cell.
- **For simsim.** Compare one branched neuron with several point neurons at equal energy cost.

### D3. Shape and wiring are shaped by cost

Axons and dendrites use volume, material, energy, and time. Neurons appear to balance these costs against the value of connection.

- **Quantities.** Theory predicts that wire should fill about three fifths of gray matter volume, and measurements are close to this value ([Chklovskii et al. 2002](https://doi.org/10.1016/s0896-6273(02)00679-7)).
- **Evidence.** One rule that weighs total cable length against conduction time generates realistic branching patterns ([Cuntz et al. 2010](https://doi.org/10.1371/journal.pcbi.1000877)). Brain networks also contain expensive long connections and hubs, consistent with a trade-off rather than strict minimization ([Bullmore and Sporns 2012](https://doi.org/10.1038/nrn3214)).
- **Confidence.** Supported. Optimality arguments depend on the chosen cost function.
- **Models.**
    1. Cost per connection.
    2. Cost per unit length between 3D positions.
    3. Growing trees with volume exclusion.
- **For simsim.** Neurons need positions before distance, delay, wiring cost, and diffusion have meaning. Assigning a 3D coordinate to each neuron early keeps all four options open.

## Circuits

### C1. Connectivity is sparse, structured, and heavy-tailed

Most possible connections are absent. Strengths vary widely, with a few strong connections among many weak ones.

| System | Neurons | Connections | Source |
| --- | --- | --- | --- |
| *C. elegans*, hermaphrodite | 302 | 4,887 chemical and 1,447 gap-junction edges, end organs included | [Cook et al. 2019](https://doi.org/10.1038/s41586-019-1352-7) |
| *Drosophila* larva brain | 3,016 | 548,000 synapses | [Winding et al. 2023](https://doi.org/10.1126/science.add9330) |
| *Drosophila* adult brain | 139,255 | about 50 million synapses | [Dorkenwald et al. 2024](https://doi.org/10.1038/s41586-024-07558-y) |
| Rat visual cortex, layer 5 pairs | sampled | 11.6% connection probability | [Song et al. 2005](https://doi.org/10.1371/journal.pbio.0030068) |
| Human brain | about 86 billion | not mapped | [Azevedo et al. 2009](https://doi.org/10.1002/cne.21974) |

- **Quantities.** In rat layer 5, reciprocal pairs were four times more common than in a random network, and the strongest 17% of connections held about half of the total weight ([Song et al. 2005](https://doi.org/10.1371/journal.pbio.0030068)). Between macaque cortical areas, connection weights are lognormal over five orders of magnitude and fall exponentially with distance ([Ercsey-Ravasz et al. 2013](https://doi.org/10.1016/j.neuron.2013.07.036)).
- **Confidence.** Established for sparse, skewed structure ([Buzsáki and Mizuseki 2014](https://doi.org/10.1038/nrn3687)). The causes of the skew are open.
- **Limits.** Values depend on the scale of observation. The macaque interareal graph is dense (66% of possible links) ([Ercsey-Ravasz et al. 2013](https://doi.org/10.1016/j.neuron.2013.07.036)).
- **Models.**
    1. Random sparse mask.
    2. Distance rule with lognormal weights.
    3. Type-by-type connection probabilities.
    4. Evolved or measured graphs.

### C2. Networks operate in a stable range between silence and runaway activity

Excitation needs matching inhibition. Balanced networks respond quickly and fire irregularly.

- **Evidence.** Random rate networks pass from a fixed point to chaos at a critical gain ([Sompolinsky et al. 1988](https://doi.org/10.1103/PhysRevLett.61.259)). Sparse networks with strong, balanced excitation and inhibition follow changing input faster than a single neuron's time constant ([van Vreeswijk and Sompolinsky 1996](https://doi.org/10.1126/science.274.5293.1724)). Plastic inhibitory synapses can maintain the balance in models ([Vogels et al. 2011](https://doi.org/10.1126/science.1211095)).
- **Confidence.** Balance is supported in cortex. Human cortex has about 2.5 times the mouse proportion of interneurons without a matching rise in inhibitory input to pyramidal cells ([Loomba et al. 2022](https://doi.org/10.1126/science.abo0924)).
- **Disputes.** Cultured cortical networks show avalanches with power-law sizes, consistent with a critical state ([Beggs and Plenz 2003](https://doi.org/10.1523/JNEUROSCI.23-35-11167.2003)). Power laws also arise in networks away from criticality ([Touboul and Destexhe 2017](https://doi.org/10.1103/PhysRevE.95.012413)). A review describes the experimental results as contradictory and proposes a state that is near critical but adjustable ([Wilting and Priesemann 2019](https://doi.org/10.1016/j.conb.2019.08.002)).
- **Models.**
    1. Scale the spectral radius of the linearized W to a target below, near, or above
    2. 2. Separate excitatory and inhibitory populations.
    3. Inhibitory plasticity toward a target rate.
- **For simsim.** The spectral radius is one evolvable number that controls the dynamical regime. Its evolved value is a result to report for every experiment.

### C3. Many parameter sets produce the same behavior

Circuits with different conductances and synapses can have nearly identical output.

- **Evidence.** More than 20 million simulated versions of a three-cell rhythmic circuit gave similar rhythms from widely different parameters ([Prinz et al. 2004](https://doi.org/10.1038/nn1352)). Channel and receptor proteins last a short time relative to the life of a neuron, so stable function needs active regulation ([Marder and Goaillard 2006](https://doi.org/10.1038/nrn1949)).
- **Confidence.** Established in small rhythmic circuits, and supported elsewhere.
- **Models.**
    1. Keep a population of solutions rather than one best network.
    2. Slow regulation of bias or gain toward a target rate.
    3. Turnover of parameters with regulated replacement.
- **For simsim.** Averages over evolved networks can describe a network that does not work. Report individual solutions as well as means.

### C4. Wiring alone does not determine function

The same graph behaves differently with different cellular properties, modulators, and signs.

- **Evidence.** Direct stimulation of 23,433 neuron pairs in *C. elegans* found 6% functionally connected, and responses predicted from anatomy agreed poorly with the measurements. Signaling outside synapses contributed to the difference ([Randi et al. 2023](https://doi.org/10.1038/s41586-023-06683-4)).
- **Confidence.** Supported. The main direct test comes from one species under one set of recording conditions.
- **Models.**
    1. Randomize f, tau, and signs with W fixed, and measure the loss of behavior.
    2. Add the peptide layer of Y5.

## Learning

### L1. Correlated activity changes synapses

Synapses strengthen or weaken with the joint activity of the two cells.

- **Quantities.** In cultured hippocampal neurons, presynaptic spikes within 20 ms before a postsynaptic spike gave potentiation, and the reverse order gave depression ([Bi and Poo 1998](https://doi.org/10.1523/JNEUROSCI.18-24-10464.1998)).
- **Confidence.** Established that activity changes synapses. The pair-based timing rule is disputed as a general rule in vivo.
- **Disputes.** At physiological calcium (1.3 to 1.8 mM), single spike pairs gave no change or only depression, and bursts or high rates were needed for potentiation ([Inglebert et al. 2020](https://doi.org/10.1073/pnas.2013663117)). In CA1, inputs active seconds before or after a dendritic plateau can be strengthened in one trial ([Bittner et al. 2017](https://doi.org/10.1126/science.aan3846)).
- **Models.**
    1. dW = eta y_i y_j with decay or normalization.
    2. A general rule, dW = eta (A y_i y_j + B y_j + C y_i + D), with evolved coefficients.
    3. Spike-timing rule, which also produces competition between inputs ([Song et al. 2000](https://doi.org/10.1038/78829)).
    4. Calcium-based or plateau-based rule.

### L2. Modulatory signals decide which recent activity is stored

Joint activity leaves a trace at the synapse. A later signal, such as reward, surprise, or novelty, converts the trace into a lasting change.

- **Quantities.** Reported traces last about 1 s in striatum, 3 to 10 s in cortex, and about 2 s for plateau-driven plasticity in hippocampus ([Gerstner et al. 2018](https://doi.org/10.3389/fncir.2018.00053)).
- **Confidence.** Supported. A small number of key experiments define the time windows ([Gerstner et al. 2018](https://doi.org/10.3389/fncir.2018.00053)).
- **Disputes.** Midbrain dopamine activity resembles a reward prediction error ([Schultz et al. 1997](https://doi.org/10.1126/science.275.5306.1593)). A later study argues that dopamine release conveys retrospective causal associations rather than prediction error ([Jeong et al. 2022](https://doi.org/10.1126/science.abq6740)).
- **Models.**
    1. dW = eta m(t) e_ij, with m equal to recent energy gain.
    2. m equal to gain minus expected gain.
    3. Several modulators with separate traces for strengthening and weakening.
- **Evidence.** A review covers the theory of these rules ([Frémaux and Gerstner 2016](https://doi.org/10.3389/fncir.2015.00085)).
- **For simsim.** The change in the energy store is a natural first m(t), since it needs no external teacher.

### L3. Homeostasis keeps learning stable

Strengthening active synapses raises activity further. Neurons counter this by scaling their inputs.

- **Quantities.** Scaling is usually observed after 4 to 24 hours of altered activity, with some change within a few hours ([Turrigiano 2008](https://doi.org/10.1016/j.cell.2008.10.008)). It affects synapses approximately in proportion to their initial strength ([Turrigiano et al. 1998](https://doi.org/10.1038/36103)).
- **Confidence.** Established as a phenomenon.
- **Disputes.** Observed scaling appears too slow to prevent runaway activity in models, which suggests additional fast processes ([Zenke et al. 2017](https://doi.org/10.1016/j.conb.2017.03.015)).
- **Models.**
    1. Normalize incoming weights at each update.
    2. Slow multiplicative scaling toward a target rate.
    3. Fast inhibitory control with slow scaling.

### L4. Credit assignment in deep circuits is unresolved

A synapse far from the output has no obvious access to the error it caused.

- **Evidence.** Error backpropagation solves this problem in artificial networks but needs signals that are hard to locate in cortex. One proposal is that feedback changes activity in ways that approximate those signals ([Lillicrap et al. 2020](https://doi.org/10.1038/s41583-020-0277-3)).
- **Confidence.** Disputed.
- **Models.**
    1. Evolution alone sets W.
    2. Local three-factor rule.
    3. Broadcast or random feedback.
    4. Backpropagation as an upper reference, labeled as non-biological.

### L5. Connections themselves appear and disappear

Learning also changes which neurons are connected.

- **Evidence.** In adult cortex, large-scale branching is stable, while some spines and boutons appear and disappear with experience ([Holtmaat and Svoboda 2009](https://doi.org/10.1038/nrn2699)).
- **Confidence.** Supported, mainly in rodent sensory cortex.
- **Models.**
    1. Fixed mask.
    2. Remove weak connections and add random ones at a constant total.
    3. Growth limited by distance and energy.

## Genes

### G1. A genome encodes rules for wiring, not a list of connections

The genome is far too small to specify each connection in a large brain, so connectivity must arise from compact rules plus activity.

- **Quantities.** The human genome holds at most about 1 GB. Listing about 10^14 connections would take roughly 3.7 × 10^15 bits ([Zador 2019](https://doi.org/10.1038/s41467-019-11786-6)).
- **Confidence.** Established for large brains. Very small nervous systems could in principle be specified more directly.
- **Evidence.** Compressing the weights of artificial networks by several orders of magnitude preserved much of their initial performance, and for complex tasks it improved transfer to new tasks ([Shuvaev et al. 2024](https://doi.org/10.1073/pnas.2409160121)). Indirect encodings that map geometry to weights can generate very large regular networks ([Stanley et al. 2009](https://doi.org/10.1162/artl.2009.15.2.15202)).
- **Models.**
    1. Direct encoding, one gene per weight, as the control.
    2. W_ij = h(z_i, z_j), where z is a short vector per neuron or type.
    3. A small network that maps positions and types to weights.
    4. A regulatory network that runs through development.
- **For simsim.** Report the compression ratio, defined as non-zero parameters in the phenotype divided by parameters in the genome, for every run.

### G2. Combinations of regulatory genes define cell types

Transcription factors, acting in combination, set the channels, receptors, transmitters, and surface molecules of each neuron type.

- **Quantities.** Each of the 118 neuron classes in *C. elegans* has a unique combination of homeodomain proteins ([Reilly et al. 2020](https://doi.org/10.1038/s41586-020-2618-9)). A survey of the adult human brain found 461 clusters and 3,313 subclusters of cells ([Siletti et al. 2023](https://doi.org/10.1126/science.add7046)).
- **Confidence.** Established in *C. elegans*. Supported in mammals, where the number of types depends on the method and the threshold.
- **Evidence.** In *C. elegans*, single regulators can switch on the full set of genes that defines a mature type ([Hobert 2008](https://doi.org/10.1073/pnas.0806070105)). In the human brain, expression follows anatomy, and nearby cortical regions have similar profiles ([Hawrylycz et al. 2012](https://doi.org/10.1038/nature11405)).
- **Models.**
    1. One type label per neuron, with shared parameters per type.
    2. A binary or continuous code per neuron, from which tau, f, sign, and receptors are read.
    3. A gene regulatory network with division and inheritance.
- **For simsim.** Duplication of a type, followed by divergence, is a simple mutation that adds structure without destroying function.

### G3. Molecular matching guides which neurons connect

Surface molecules help neurons recognize partners. Combinations of a limited set of molecules can specify many pairings ([Sanes and Zipursky 2020](https://doi.org/10.1016/j.cell.2020.04.008)).

- **Evidence.** A model in which gene expression determines connection predicts specific subgraphs, and these occur in the connectomes of three species ([Barabási and Barabási 2020](https://doi.org/10.1016/j.neuron.2019.10.031)).
- **Confidence.** Supported. Many molecules are known, and complete rules are known for few circuits.
- **Models.**
    1. W = Z R Z^T, with Z the neuron-by-gene matrix and R a gene-by-gene rule matrix.
    2. The same rule multiplied by a distance term.
    3. Growth with contact and recognition.
- **For simsim.** W = Z R Z^T is the most direct form of the request for a vector that dictates how the matrix is filled. Z and R form the genome, and N can change without changing R.

### G4. Gene expression changes with activity and state

Neural activity switches genes on and off, which adjusts synapses and excitability over hours and longer ([Yap and Greenberg 2018](https://doi.org/10.1016/j.neuron.2018.10.013)).

- **Confidence.** Established.
- **Models.**
    1. Expression fixed at birth.
    2. Selected parameters shift with average activity.
    3. The developmental function D runs throughout life with activity as an input.

## Development

### V1. Neurons are generated by division and then take positions

Progenitors divide, daughters differentiate, and many neurons migrate. The number of divisions controls brain size.

- **Quantities.** *C. elegans* embryogenesis generates 671 cells of all types, and 113 of these die by a fixed program in the hermaphrodite ([Sulston et al. 1983](https://doi.org/10.1016/0012-1606(83)90201-4)).
- **Confidence.** Established.
- **Evidence.** The radial unit hypothesis links the number of progenitor units to cortical area ([Rakic 1988](https://doi.org/10.1126/science.3291116)). Additional progenitor types that amplify a lineage are more frequent in species with folded cortex ([Pilz et al. 2013](https://doi.org/10.1038/ncomms3125)). Human development follows the general mammalian pattern with a longer timeline ([Silbereis et al. 2016](https://doi.org/10.1016/j.neuron.2015.12.008)).
- **Glia.** Radial glia act as progenitors and as guides. The stand-in is a division counter plus a placement rule.
- **Models.**
    1. N and positions read from the genome.
    2. Division counts per type.
    3. Lineage simulation with migration.

### V2. Axons follow guidance cues

Growth cones respond to attractive and repulsive cues, both by contact and at a distance ([Tessier-Lavigne and Goodman 1996](https://doi.org/10.1126/science.274.5290.1123)). Graded cues map one sheet of neurons onto another.

- **Evidence.** Eph receptors and ephrins form the best-supported graded system in retinal maps, and spontaneous activity refines the result ([McLaughlin and O'Leary 2005](https://doi.org/10.1146/annurev.neuro.28.061604.135714)).
- **Confidence.** Established.
- **Models.**
    1. Probability that falls with distance.
    2. Matching of graded coordinates between source and target.
    3. Growth cones that move in simulated gradients.

### V3. Development overproduces, then removes

Many nervous systems form more neurons and synapses than they keep.

- **Quantities.** About half of the neurons generated are commonly assumed to die during development ([Ohsawa and Miura 2008](https://pubmed.ncbi.nlm.nih.gov/18421976/)). Synaptic density peaks near 3 months of age in human auditory cortex and after 15 months in prefrontal cortex ([Huttenlocher and Dabholkar 1997](https://pubmed.ncbi.nlm.nih.gov/9336221/)). Spine density in human prefrontal cortex exceeds adult values two- to threefold in childhood and continues to fall into the third decade ([Petanjek et al. 2011](https://doi.org/10.1073/pnas.1105108108)).
- **Confidence.** Established for synapse elimination in several systems.
- **Limits.** Blocking programmed cell death has produced few striking behavioral effects so far ([Buss et al. 2006](https://doi.org/10.1146/annurev.neuro.29.051605.112800)). In *C. elegans*, maturation from birth adds and strengthens connections on a stable layout ([Witvliet et al. 2021](https://doi.org/10.1038/s41586-021-03778-8)). Overproduction is therefore not universal.
- **Glia.** Microglia engulf presynaptic inputs during pruning in the mouse visual thalamus, and this depends on activity and complement signaling ([Schafer et al. 2012](https://doi.org/10.1016/j.neuron.2012.03.026)). The stand-in is a removal rule with probability set by low relative activity.
- **Models.**
    1. Build the final network directly.
    2. Overbuild, then remove the weakest fraction.
    3. Remove by local competition and activity.
    4. Add neuron death by trophic matching to target size.
- **For simsim.** Overproduction costs energy early. It should win only when the genome cannot specify the network well or the environment varies.

### V4. Spontaneous activity shapes circuits before the senses work

Developing networks generate their own patterned activity, which refines connections before experience does ([Katz and Shatz 1996](https://doi.org/10.1126/science.274.5290.1133)).

- **Quantities.** In the developing ferret and cat retina, waves crossed at about 100 µm/s, with bursts of a few seconds separated by 1 to 2 minutes ([Meister et al. 1991](https://doi.org/10.1126/science.2035024)).
- **Confidence.** Established in the visual system. Supported elsewhere.
- **Models.**
    1. None.
    2. A prenatal phase with correlated noise and plasticity on.
    3. Traveling waves over sensor positions.
    4. Activity that reproduces the statistics of expected input.
- **For simsim.** Prenatal training on self-generated input costs energy but no risk. Compare it with random initialization and with full genetic specification.

### V5. Plasticity has critical periods

Some circuits are highly modifiable for a limited time and then become stable.

- **Quantities.** In kittens, sensitivity to closing one eye begins near the fourth week, peaks before weeks six to eight, and ends near three months. Closure for 3 to 4 days at the peak changes cortical responses ([Hubel and Wiesel 1970](https://doi.org/10.1113/jphysiol.1970.sp009022)).
- **Confidence.** Established for sensory cortex.
- **Evidence.** Maturation of specific inhibitory neurons triggers the period, and changes in the extracellular matrix help to end it ([Hensch 2005](https://doi.org/10.1038/nrn1787)).
- **Disputes.** The persistence of new neurons in the adult human hippocampus is contested. One study found none ([Sorrells et al. 2018](https://doi.org/10.1038/nature25975)). Others report immature neurons or dividing progenitors in adults ([Boldrini et al. 2018](https://doi.org/10.1016/j.stem.2018.03.015); [Moreno-Jiménez et al. 2019](https://doi.org/10.1038/s41591-019-0375-9); [Dumitru et al. 2025](https://doi.org/10.1126/science.adu9575)).
- **Models.**
    1. Constant eta.
    2. eta that falls with age at an evolvable rate.
    3. A window opened by inhibition and closed by a structural variable.
    4. A different window for each neuron type.

## Muscle and movement

### M1. Motor units are recruited in order of size

One motor neuron and its muscle fibers form a motor unit. Small units are recruited first, and firing rate then adds force. This gives fine control at low force and saves energy.

- **Confidence.** Established ([Heckman and Enoka 2012](https://doi.org/10.1002/cphy.c100087)). A review of proposed exceptions attributes most of them to reduced precision of ordering rather than to a reversed order ([Bawa et al. 2014](https://doi.org/10.3389/fnhum.2014.00532)).
- **Models.**
    1. Force proportional to activation.
    2. A pool of units with ordered thresholds and unit sizes.
    3. Spiking motor neurons with twitch summation.

### M2. Muscle force depends on activation, length, and velocity

A muscle is not a torque motor. Force builds and falls with delay, is largest at intermediate length, falls when the muscle shortens faster, and rises when it is stretched.

- **Quantities.** In frog fibers, force is maximal at sarcomere lengths of 2.05 to 2.2 µm and falls steeply below about 1.67 µm ([Gordon et al. 1966](https://doi.org/10.1113/jphysiol.1966.sp007909)). One widely used model sets activation and deactivation time constants of 10 and 40 ms ([Millard et al. 2013](https://doi.org/10.1115/1.4023390)). Human leg muscles produced about 150 kN/m² of cross section ([Maganaris et al. 2001](https://doi.org/10.1152/jappl.2001.90.3.865)).
- **Confidence.** Established for the main curves. Maximum shortening velocity, passive force, and submaximal behavior vary by muscle and are less certain.
- **Evidence.** Whole-muscle active length-tension curves match scaled sarcomeres, and passive tension does not ([Winters et al. 2011](https://doi.org/10.1016/j.jbiomech.2010.08.033)). For submaximally activated muscle, common models have mean errors of about 16 to 19% of maximum force ([Millard et al. 2013](https://doi.org/10.1115/1.4023390)).
- **Models.**
    1. First-order activation filter: da/dt = (u - a)/tau.
    2. Hill-type force: F = F_max (a f_L(l) f_V(v) + f_PE(l)).
    3. Add an elastic tendon ([Zajac 1989](https://pubmed.ncbi.nlm.nih.gov/2676342/)).
    4. Add fiber types and fatigue.

### M3. Muscles act in opposing groups and set stiffness as well as position

Muscles only pull, so joints need opposing pairs. Contracting both raises stiffness without movement.

- **Evidence.** Muscle has spring-like behavior, and coordinated activation of opposing muscles can set limb stiffness in different directions ([Hogan 1985](https://doi.org/10.1007/BF00355754)). During locomotion muscles act as motors, brakes, springs, and struts, and the mechanics of the body resists perturbations before the nervous system responds ([Dickinson et al. 2000](https://doi.org/10.1126/science.288.5463.100)).
- **Confidence.** Established for the mechanics. The extent to which the nervous system controls stiffness explicitly is less certain.
- **Models.**
    1. One signed torque per joint.
    2. Two muscles per joint with moment arms.
    3. Muscles that cross two joints.
- **For simsim.** Body mechanics can reduce the amount of control required. Include morphology in the genome, and measure success with the network disconnected.

### M4. Rhythm generators produce repeated movement

Some circuits generate rhythmic output without rhythmic input. They drive walking, swimming, breathing, and flight ([Marder and Bucher 2001](https://doi.org/10.1016/s0960-9822(01)00581-4)).

- **Evidence.** Spinal networks set the timing of muscles, brainstem commands set speed, and sensory input corrects for perturbation ([Grillner and El Manira 2020](https://doi.org/10.1152/physrev.00015.2019)). Locomotor networks are modular and reorganize with speed ([Kiehn 2016](https://doi.org/10.1038/nrn.2016.9)).
- **Limits.** In *C. elegans*, forward waves propagate through stretch feedback between neighboring body regions rather than through a chain of independent oscillators ([Wen et al. 2012](https://doi.org/10.1016/j.neuron.2012.08.039)).
- **Confidence.** Established in many vertebrates and invertebrates.
- **Models.**
    1. Free recurrent network.
    2. Two mutually inhibiting neurons with adaptation.
    3. A chain of coupled oscillators.
    4. Stretch-coupled segments without oscillators.

### M5. Feedback and prediction stabilize movement

Receptors in muscle, tendon, joints, and skin report body position, movement, and force ([Proske and Gandevia 2012](https://doi.org/10.1152/physrev.00048.2011)). Feedback arrives late, so larger or faster animals need prediction.

- **Quantities.** When a foot is perturbed at comparable running speed, conduction delay takes about 4% of stance in a shrew and about 40% in an elephant ([More et al. 2010](https://doi.org/10.1098/rspb.2010.0898)).
- **Confidence.** Established that both feedback and prediction are used ([Wolpert et al. 2011](https://doi.org/10.1038/nrn3112)). The neural form of internal models is less certain.
- **Models.**
    1. Joint angle and velocity as inputs.
    2. Muscle length and velocity with delay.
    3. A copy of the motor command as an extra input.
    4. A learned forward model.

### M6. Muscle consumes energy even without movement

Muscles release heat and use energy when they hold a position as well as when they do work.

- **Quantities.** Maximum mechanical efficiency measured 0.31 in a fast mouse muscle and 0.48 in a slow one, from the initial energy release during shortening ([Barclay et al. 2010](https://doi.org/10.1113/jphysiol.2010.192799)). Efficiency that includes recovery metabolism is lower and was not checked here.
- **Confidence.** Established in general. Predictive models agree acceptably with experiments ([Umberger et al. 2003](https://doi.org/10.1080/1025584031000091678)).
- **Models.**
    1. Cost proportional to squared activation.
    2. Activation cost plus positive work divided by efficiency.
    3. A model with separate activation, maintenance, shortening, and work terms.

## Energy

### P1. Nervous tissue is expensive, including at rest

- **Quantities.** Glucose use averaged 5.8 × 10^-9 µmol per neuron per minute across six rodent and primate species, or about 6 kcal per day per billion neurons. This is about 3 × 10^-10 W per neuron. Cost per neuron is more than ten times higher in cerebral cortex than in cerebellum ([Herculano-Houzel 2011](https://doi.org/10.1371/journal.pone.0017514)). The human brain uses about 20% of the body's energy with about 2% of its mass ([Herculano-Houzel 2011](https://doi.org/10.1371/journal.pone.0017514)).
- **Confidence.** Established that brains are expensive. A constant cost per neuron is supported for a small sample of species.
- **Evidence.** The time available for feeding may have limited brain and body size in great apes ([Fonseca-Azevedo and Herculano-Houzel 2012](https://doi.org/10.1073/pnas.1206390109)). Guppies selected for larger brains performed better in a learning test, had smaller guts in some lines, and produced fewer offspring ([Kotrschal et al. 2013](https://doi.org/10.1016/j.cub.2012.11.058)).
- **Models.**
    1. Constant cost per neuron.
    2. Constant cost plus an activity term.
    3. Cost scaled by cell size, type, and temperature.

### P2. Synapses and spikes dominate the cost of signaling

- **Quantities.** Synaptic transmission uses most of the energy in the brain ([Harris et al. 2012](https://doi.org/10.1016/j.neuron.2012.08.019)). One budget for cerebral cortex at an average of 4 Hz assigns 50% of signaling energy to postsynaptic glutamate receptors, 21% to action potentials, 20% to resting potentials, 5% to release, and 4% to transmitter recycling ([Howarth et al. 2012](https://doi.org/10.1038/jcbfm.2012.35)). An earlier budget assigned 47% to action potentials and 34% to postsynaptic effects ([Attwell and Laughlin 2001](https://doi.org/10.1097/00004647-200110000-00001)). The revision followed evidence that some mammalian axons spend only 1.3 times the theoretical minimum per spike, rather than 4 times ([Alle et al. 2009](https://doi.org/10.1126/science.1174331)).
- **Confidence.** Supported. These are model-based budgets with assumed firing rates, and the split differs between regions.
- **Limits.** Spike efficiency varies by location and is poor at the site of initiation ([Hallermann et al. 2012](https://doi.org/10.1038/nn.3132)). Just under half of brain energy goes to processes other than signaling, and estimates for several of these differ widely ([Engl and Attwell 2015](https://doi.org/10.1113/jphysiol.2014.282517)). A different audit assigns about 0.1 W to computation and 3.5 W to communication in human cortex ([Levy and Calvert 2021](https://doi.org/10.1073/pnas.2008173118)).
- **Models.**
    1. Cost proportional to sum of y.
    2. Separate terms for rest, output, and synaptic input: c_N + c_y y_i + c_W sum_j |W_ij| y_j.
    3. Add length-dependent spike cost.

### P3. Limited energy favors sparse activity and efficient codes

- **Quantities.** One estimate for human cortex allows fewer than 1% of neurons to be strongly active at once ([Lennie 2003](https://doi.org/10.1016/s0960-9822(03)00135-0)). An estimate for rodent cortex predicts codes with at most about 15% active ([Attwell and Laughlin 2001](https://doi.org/10.1097/00004647-200110000-00001)). In fly retina, one bit costs about 10^4 ATP at a chemical synapse and 10^6 to 10^7 ATP in graded or spiking signals ([Laughlin et al. 1998](https://doi.org/10.1038/236)).
- **Confidence.** Supported. Cost clearly limits activity, and the claim that codes are optimal depends on assumptions.
- **Evidence.** High information capacity raises the cost per bit, so excess capacity is penalized ([Niven et al. 2007](https://doi.org/10.1371/journal.pbio.0050116)). Energy may also limit the number of synapses per neuron ([Levy and Calvert 2021](https://doi.org/10.1073/pnas.2008173118)).
- **Models.**
    1. No explicit sparsity term. Let selection act through E.
    2. An explicit activity penalty, as a comparison.
- **For simsim.** Sparse activity should emerge when food is scarce. If it does not, the cost constants or the time available for evolution are probably wrong.

### P4. Energy supply is local, limited, and depends on glia and vessels

Neurons store little fuel. Blood flow and astrocytes supply it in step with activity.

- **Confidence.** Established that supply is coupled to activity ([Magistretti and Allaman 2015](https://doi.org/10.1016/j.neuron.2015.03.035)).
- **Disputes.** The role of lactate passed from astrocytes to neurons is contested. A detailed review treats it as controversial and favors neuronal oxidation of glucose ([Dienel 2019](https://doi.org/10.1152/physrev.00062.2017)).
- **Glia.** Astrocytes and vessels deliver fuel. The stand-in is a local store per neuron or region with a maximum refill rate.
- **Models.**
    1. One body-wide store E.
    2. Local stores e_i with refill rate r and output that falls when e_i is low.
    3. Refill that follows recent activity with a delay.

### P5. Hungry animals reduce spending on neural processing

- **Quantities.** Food restriction in mice reduced synaptic ATP use by 29% in visual cortex and broadened orientation tuning by 32% ([Padamsey et al. 2022](https://doi.org/10.1016/j.neuron.2021.10.024)).
- **Confidence.** Supported in mouse cortex and in *Drosophila*.
- **Evidence.** Starved flies stop forming a costly form of long-term memory, and forcing it reduced their survival ([Plaçais and Preat 2013](https://doi.org/10.1126/science.1226018)).
- **Models.**
    1. None.
    2. Gain or eta multiplied by a function of E.
    3. Evolvable dependence of each parameter on E.

## Cleanup and rest

### Q1. Ions and transmitters must be removed after signaling

Spikes raise extracellular potassium, and synapses release glutamate. Both disturb signaling, and high glutamate is toxic.

- **Confidence.** Established.
- **Glia.** Astrocytes disperse potassium ([Kofuji and Newman 2004](https://doi.org/10.1016/j.neuroscience.2004.06.008)). Transporters in glia and neurons are the only significant route for removing extracellular glutamate ([Danbolt 2001](https://doi.org/10.1016/s0301-0082(00)00067-8)). The stand-in is a local pool that rises with activity and decays at a set rate.
- **Models.**
    1. None.
    2. A pool per region: dk/dt = alpha y - k/tau_k, with bias raised by k.
    3. Diffusion between regions.
    4. Damage when the pool stays high.
- **For simsim.** A pool that raises excitability can produce runaway activity. Cleanup capacity then becomes a cost that selection can trade against activity.

### Q2. Waste accumulates and is cleared, and the role of sleep is disputed

Metabolism produces waste, including proteins such as amyloid beta. Diffusion, fluid flow, and transport across vessels remove it.

- **Confidence.** Established that clearance is needed. Disputed for route and for dependence on sleep.
- **Disputes.** Tracer studies proposed flow along vessels that depends on the astrocyte water channel aquaporin-4 ([Iliff et al. 2012](https://doi.org/10.1126/scitranslmed.3003748)), with clearance raised during sleep ([Xie et al. 2013](https://doi.org/10.1126/science.1241224)). A re-examination found diffusive transport that did not depend on aquaporin-4 ([Smith et al. 2017](https://doi.org/10.7554/eLife.27679)). Five groups then reported that it did, and attributed the conflict to methods ([Mestre et al. 2018](https://doi.org/10.7554/eLife.40070)). A later study found clearance reduced during sleep and anesthesia ([Miao et al. 2024](https://doi.org/10.1038/s41593-024-01638-y)). Another linked clearance in sleep to slow oscillations of norepinephrine and vessel diameter ([Hauglund et al. 2025](https://doi.org/10.1016/j.cell.2024.11.027)). A 2026 methods review concludes that the results cannot be reconciled without a standard measurement ([Cho et al. 2026](https://doi.org/10.1177/0271678X261498576)).
- **Models.**
    1. No waste.
    2. dQ/dt = p activity - k Q, with performance falling as Q rises.
    3. k set by state, with awake and rest values free to evolve in either direction.
    4. Local waste with transport.
- **For simsim.** Do not build in a benefit of rest. Give k an evolvable dependence on state and record whether rest appears.

### Q3. Rest may restore synapses and stabilize memory

- **Evidence.** The synaptic homeostasis hypothesis proposes that waking strengthens synapses on average and sleep weakens them ([Tononi and Cirelli 2014](https://doi.org/10.1016/j.neuron.2013.12.025)). A separate line of work supports active replay and consolidation of memory during sleep ([Rasch and Born 2013](https://doi.org/10.1152/physrev.00032.2012)).
- **Confidence.** Benefits of sleep for memory are supported. The mechanisms are disputed, and the two accounts are not exclusive.
- **Models.**
    1. None.
    2. Uniform downscaling of W during rest.
    3. Replay of recent activity with plasticity on.
    4. Both, with evolvable amounts.

### Q4. Components wear out and must be replaced

Proteins have limited lifetimes that differ by type and location, and the brain must replace them continuously. One study measured lifetimes for about 3,500 brain proteins in mice ([Fornasiero et al. 2018](https://doi.org/10.1038/s41467-018-06519-0)).

- **Confidence.** Established.
- **Models.**
    1. Maintenance included in the resting cost.
    2. Slow random decay of W and other parameters unless repair energy is paid.
    3. Damage that accumulates with age and sets lifespan.
- **For simsim.** Decay with paid repair gives a cost to stored memory that does not depend on activity.

## Senses

### S1. Sensors have thresholds, limits, and adaptation

A sensor turns a physical quantity into a current. Range is limited, so many sensors shift their sensitivity to recent conditions.

- **Evidence.** The response curve of a fly visual interneuron matches the distribution of contrast in natural scenes, which uses its range efficiently ([Laughlin 1981](https://pubmed.ncbi.nlm.nih.gov/7303823/)).
- **Confidence.** Established for adaptation and saturation. Supported for efficiency as a general principle.
- **Models.**
    1. u = tanh(k (s - theta)).
    2. The same form with theta tracking the recent mean of s, and k tracking its spread.
    3. Noise and cost that depend on k.
- **For simsim.** One form can serve every sense. The evolvable parameters are gain k, threshold theta, adaptation time, position on the body, receptive direction, and number of sensors.

| Sense | Physical variable in the world | Simplest signal | Source of difficulty |
| --- | --- | --- | --- |
| Light | Radiance along rays | Brightness in a few directions | Shadow, noise at low light |
| Sound | Pressure wave from sources | Level and arrival time at two points | Attenuation, echo |
| Heat | Temperature field | Local value and its rate of change | Slow diffusion |
| Pressure and touch | Contact force on the body surface | Force per patch | Self-generated contact |
| Texture | Fine surface height or friction | Vibration while sliding | Depends on speed |
| Gravity and motion | Linear and angular acceleration | Tilt and rotation | Tilt and linear acceleration are confused |
| Chemical | Concentration field | Local value and its rate of change | Turbulence, slow spread |

### S2. Light

Opsin proteins absorb photons and trigger an amplifying cascade.

- **Quantities.** A single absorbed photon produces a current of about 1 pA in a toad rod ([Baylor et al. 1979](https://pubmed.ncbi.nlm.nih.gov/112243/)).
- **Confidence.** Established.
- **Evidence.** Photoreceptors fall into two broad classes. Differences in sensitivity, range, speed, and ATP cost may explain which lineages use each ([Fain et al. 2010](https://doi.org/10.1016/j.cub.2009.12.006)).
- **Models.**
    1. Brightness in two to eight directions.
    2. A sensor array with an angular acceptance function.
    3. Photon noise with variance equal to the mean.
    4. Spectral channels.

### S3. Sound

Hair cells convert vibration to current. In vertebrate hearing they also add energy to the vibration.

- **Quantities.** The active process amplifies weak sounds several hundredfold and sharpens frequency selectivity. The system appears to operate near a Hopf bifurcation, the point at which an oscillator begins to oscillate by itself ([Hudspeth 2014](https://doi.org/10.1038/nrn3786)).
- **Confidence.** Established for the active process. Supported for the near-bifurcation description.
- **Models.**
    1. Sound level at two body points.
    2. A bank of damped resonators.
    3. Resonators with adjustable damping near zero.
    4. Active feedback that holds each resonator near its bifurcation.
- **For simsim.** One damping parameter controls sensitivity, selectivity, and compression. This is the clearest case of a sensor tuned through its dynamical regime.

### S4. Heat

Temperature-sensitive channels and signaling cascades report warmth, cold, and damaging heat.

- **Quantities.** Animals can detect changes as small as 0.1 °C ([Ramot et al. 2008](https://doi.org/10.1038/nn.2157)). The channel TRPM8 responds below about 26 °C and is the main detector of cold in mice ([Bautista et al. 2007](https://doi.org/10.1038/nature05910)). TRPV1 responds to temperatures in the painful range ([Caterina et al. 1997](https://doi.org/10.1038/39807)).
- **Confidence.** Established for these receptors.
- **Evidence.** One *C. elegans* neuron signals both warming and cooling through nonlinear amplification ([Ramot et al. 2008](https://doi.org/10.1038/nn.2157)).
- **Models.**
    1. Local temperature.
    2. Difference from an adapting set point.
    3. Separate warm, cold, and damage channels.
    4. Direct effect on neural rates (N5).

### S5. Pressure, touch, and texture

Mechanically gated channels respond to force on the membrane. Skin receptors differ in threshold, field size, and adaptation.

- **Confidence.** Established. Piezo proteins are components of such channels in vertebrates and have relatives in many organisms ([Coste et al. 2010](https://doi.org/10.1126/science.1193270)).
- **Evidence.** Distinct classes of low-threshold receptors encode different features of touch ([Abraira and Ginty 2013](https://doi.org/10.1016/j.neuron.2013.07.051)). Contact signals guide each phase of object manipulation ([Johansson and Flanagan 2009](https://doi.org/10.1038/nrn2621)). Coarse texture is coded in the spatial pattern of activity. Most natural textures are coded in precise spike timing driven by vibration during scanning ([Weber et al. 2013](https://doi.org/10.1073/pnas.1305509110)).
- **Models.**
    1. Normal force per body patch.
    2. A slow channel for force and a fast channel for change of force.
    3. Shear and vibration spectrum.
    4. Active scanning, in which movement controls the signal.
- **For simsim.** Texture requires movement, so it tests whether action and sensing evolve together.

### S6. Gravity and acceleration

Vertebrate canals sense rotation. Otolith organs sense linear acceleration, including gravity.

- **Confidence.** Established.
- **Limits.** An otolith cannot by itself separate tilt from linear acceleration. The brain combines canal, otolith, and movement signals to do so ([Angelaki and Cullen 2008](https://doi.org/10.1146/annurev.neuro.31.060407.125555)).
- **Models.**
    1. Gravity direction in body coordinates.
    2. A sensed mass on a spring, which mixes tilt and acceleration.
    3. Rotation sensors with high-pass filtering.
    4. A learned estimate that combines both.

### S7. Sensors cost energy, and performance is increasingly expensive

- **Quantities.** In fly photoreceptors, resting in the dark costs about 20% of maximum consumption. Resting cost was about 20 times higher in large, high-performance species than in *Drosophila* ([Niven et al. 2007](https://doi.org/10.1371/journal.pbio.0050116)).
- **Confidence.** Supported. The strongest data come from insect vision ([Niven and Laughlin 2008](https://doi.org/10.1242/jeb.017574)).
- **Models.**
    1. Fixed cost per sensor.
    2. Cost that rises faster than linearly with gain or bandwidth.
    3. Cost derived from the current needed for a given noise level.
- **For simsim.** This gives a direct test for loss of senses in worlds where a cue carries no information.

### S8. Chemical gradients

The request did not list chemical sensing. It is included because a gradient around food is the simplest useful signal for a first world.

- **Evidence.** An evolved network with one ON-OFF pair of sensory neurons and one pair of motor neurons reproduced realistic steering up a gradient in a *C. elegans* model ([Izquierdo and Lockery 2010](https://doi.org/10.1523/JNEUROSCI.2606-10.2010)).
- **Confidence.** Established that small nervous systems use gradients in this way. The minimal circuit is a model result.
- **Models.**
    1. Concentration at one point.
    2. Rate of change.
    3. Two separated sensors.
- **For simsim.** This published result is a benchmark. A first world should recover gradient climbing with about four neurons.

## Evolution and populations

### R1. Nervous systems arose from cells that could already sense, secrete, and contract

- **Evidence.** One hypothesis holds that coupling of membrane depolarization to contraction and secretion began as a response to membrane damage in single cells. Division of labor then gave sensory cells, neurons, and muscle ([Brunet and Arendt 2016](https://doi.org/10.1098/rstb.2015.0043)). Another holds that networks of peptide-secreting cells came first and synapses came later ([Jékely 2021](https://doi.org/10.1098/rstb.2019.0761)). Placozoans have no neurons, but they have 14 types of peptide-secreting cells that express parts of the presynaptic machinery. These cells derive from progenitors with gene expression typical of neuron formation ([Najle et al. 2023](https://doi.org/10.1016/j.cell.2023.08.027)).
- **Confidence.** Supported for the reuse of older machinery (R7). Disputed for the number of origins and the first architecture.
- **Disputes.** Genome data from comb jellies were used to argue for a separate origin of their neural systems ([Moroz et al. 2014](https://doi.org/10.1038/nature13400)). Part of a comb jelly nerve net is a continuous syncytium rather than separate cells joined by synapses ([Burkhardt et al. 2023](https://doi.org/10.1126/science.ade5645)). Gene order on chromosomes places comb jellies as the sister group of all other animals ([Schultz et al. 2023](https://doi.org/10.1038/s41586-023-05936-6)). Neurons would then have arisen more than once, or been lost in sponges and placozoans. Filtered sequence data gave mixed results, with a shift toward sponges as the sister group ([McCarthy et al. 2023](https://doi.org/10.1093/molbev/msac276)). A 2025 analysis that favored sponges was retracted in 2026 and is not used here ([Thorp 2026](https://doi.org/10.1126/science.aef5589)).
- **Models.**
    1. Begin with a controller from R7 and no W.
    2. Wire sensors directly to muscles.
    3. Add interneurons by duplication.
    4. Compare lineages that begin with only W, only G, or only a shared chemical signal.

### R2. Selection acts through energy, survival, and reproduction

No external score exists in nature. Individuals that gather more energy than they use can reproduce.

- **Confidence.** Established as a general principle.
- **Evidence.** Energy limits have shaped sensory systems across vertebrates and invertebrates ([Niven and Laughlin 2008](https://doi.org/10.1242/jeb.017574)). A fixed objective can misdirect artificial evolution, and search for behavioral novelty alone solved some tasks better ([Lehman and Stanley 2011](https://doi.org/10.1162/EVCO_a_00025)).
- **Models.**
    1. Reproduce when E exceeds a threshold, and die when E reaches zero.
    2. Offspring receive a share of parental energy.
    3. Competition for shared food, so fitness depends on the other individuals.
    4. Fixed task score or novelty search, as comparisons.

### R3. Learning is favored when the environment is variable but predictable enough, and it has a cost

- **Evidence.** In a simple model with 20 genes, learning within a lifetime guided evolution to a solution that evolution without learning would rarely find ([Hinton and Nowlan 1987](https://www.cs.toronto.edu/~hinton/absps/evolution.htm)). Fly populations selected for better learning became poorer larval competitors ([Mery and Kawecki 2003](https://doi.org/10.1098/rspb.2003.2548)). Forming long-term memory reduced resistance to stress ([Mery and Kawecki 2005](https://doi.org/10.1126/science.1111331)). After 40 generations, flies evolved better learning for the cue that had been reliable ([Dunlap and Stephens 2014](https://doi.org/10.1073/pnas.1404176111)).
- **Confidence.** Supported by theory and by experiments mainly in *Drosophila*.
- **Models.**
    1. Compare fixed and plastic agents under equal energy budgets.
    2. Evolve eta with a cost.
    3. Evolve the learning rule, as in earlier work on evolved plastic networks ([Soltoggio et al. 2018](https://doi.org/10.1016/j.neunet.2018.07.013)).
- **For simsim.** Vary two parameters: how often the world changes between generations, and how reliably a cue predicts food within a life. Learning should appear only in part of this plane.

### R4. A cost on connections promotes modular networks

- **Evidence.** In simulated evolution, selecting for performance and low connection cost produced networks that were more modular and adapted faster than selection for performance alone ([Clune et al. 2013](https://doi.org/10.1098/rspb.2012.2863)).
- **Confidence.** Supported in simulation. It is one of several explanations for biological modularity.
- **Models.**
    1. Cost per connection.
    2. Cost per unit length.
    3. Compare with changing goals as a separate cause of modularity.

### R5. Chance limits what selection can achieve

Random deaths and small populations cause genetic drift. Drift can remove useful variants and preserve slightly harmful ones.

- **Evidence.** The drift-barrier hypothesis proposes that drift limits how far selection can refine a trait such as replication fidelity ([Lynch et al. 2016](https://doi.org/10.1038/nrg.2016.104)).
- **Confidence.** Established for drift. Supported for the drift barrier as an explanation of mutation rates.
- **Models.**
    1. Constant random deletion rate.
    2. Deletion correlated in space, such as a local catastrophe.
    3. Rare events that remove most of the population.
- **For simsim.** Repeat every experiment with several random seeds. Report effective population size, and treat single-run successes as provisional.

### R6. Interacting individuals produce collective order

Statistical physics describes how local interactions and noise give rise to order or disorder in a population.

- **Evidence.** Simple models of imitation show transitions between consensus and disorder as noise changes. A review covers opinion, culture, crowds, and hierarchy, and compares models with data ([Castellano et al. 2009](https://arxiv.org/abs/0710.3256)).
- **Confidence.** Established for the models. Their match to real social systems is disputed and often untested.
- **Models.**
    1. No interaction except competition for food.
    2. Agents sense nearby agents.
    3. Signals that others can use.
    4. Imitation or shared learning.
- **For simsim.** Useful order parameters are alignment of movement, clustering in space, inequality of energy, and correlation of choices. Record them from the first multi-agent world.

### R7. Control and memory existed before neurons

Single cells, plants, and animals without neurons sense, move, coordinate, and retain recent events. Genes supply the channels, receptors, secreted signals, and regulatory networks. Neurons were added to bodies that already had working control.

| Capacity | Organism | Mechanism | Scale | Source |
| --- | --- | --- | --- | --- |
| Compare the present with the recent past | *E. coli* | Receptor methylation | About 4 s of history | [Segall et al. 1986](https://doi.org/10.1073/pnas.83.23.8987) |
| Escape an obstacle | *Paramecium* | Calcium action potential reverses the cilia | One cell, swimming at about 1 mm/s | [Brette 2021](https://doi.org/10.1523/ENEURO.0018-21.2021) |
| Contract as a group | Choanoflagellate colonies | Light receptor with cGMP in one species, voltage-gated calcium channels in another | Whole colony | [Brunet et al. 2019](https://doi.org/10.1126/science.aay2346); [Colgren and Burkhardt 2025](https://doi.org/10.1126/sciadv.adr7434) |
| Stop the water current | Glass sponge | All-or-none electrical impulse through fused tissue | 0.27 cm/s, refractory for 29 s | [Leys et al. 1999](https://doi.org/10.1242/jeb.202.9.1139) |
| Pause to feed | *Trichoplax* | Secreted peptides, probably amplified by further release | Whole animal, from about 4% of ventral cells | [Senatore et al. 2017](https://doi.org/10.1242/jeb.162396) |
| Coordinate metabolism | *B. subtilis* biofilm | Potassium channels relay a wave of depolarization | Amplitude does not fall with distance | [Prindle et al. 2015](https://doi.org/10.1038/nature15709) |
| Count two touches | Venus flytrap | Calcium adds up toward a threshold | About 30 s | [Suda et al. 2020](https://doi.org/10.1038/s41477-020-00773-1) |
| Ignore a repeated touch | *Stentor* | Receptor changes and calcium signaling (proposed) | Recovery within 15 min in one study, and 2 to 6 h in earlier work | [Rajan et al. 2023](https://doi.org/10.1016/j.cub.2022.11.010); [Rajan et al. 2026](https://doi.org/10.1016/j.cub.2026.03.080) |
| Hold an imposed pattern | *B. subtilis* biofilm | Membrane potential, set by potassium channels | Hours | [Yang et al. 2020](https://doi.org/10.1016/j.cels.2020.04.002) |
| Record where food was | *Physarum* | Diameter of the body's tubes | Whole body | [Kramar and Alim 2021](https://doi.org/10.1073/pnas.2007815118) |
| Keep daily time | Cyanobacteria | Three proteins and ATP, without transcription | About a day, stable across temperature | [Nakajima et al. 2005](https://doi.org/10.1126/science.1108451) |
| Prepare for the next condition | *E. coli* and yeast | Order of events built into gene regulation | Set by evolution, not within a life | [Mitchell et al. 2009](https://doi.org/10.1038/nature08112) |

- **Where memory is held.** In these cases, memory lies in receptor chemistry, ion levels, membrane potential, body structure, or gene regulation. None requires a stored synaptic weight. Human neuroblastoma and kidney cell lines also respond more to spaced than to massed chemical pulses, as animals do in training ([Kukushkin et al. 2024](https://doi.org/10.1038/s41467-024-53922-x)).
- **What neurons reused.** A relative of animal sodium channels exists in a single-celled choanoflagellate ([Liebeskind et al. 2011](https://doi.org/10.1073/pnas.1106363108)). So do a protein complex used in vesicle release ([Burkhardt et al. 2011](https://doi.org/10.1073/pnas.1106189108)) and precursors of two neuropeptides ([Yañez-Guerra et al. 2022](https://doi.org/10.1093/molbev/msac051)). A sponge genome has relatives of nearly all postsynaptic proteins, but no ionotropic glutamate receptors ([Sakarya et al. 2007](https://doi.org/10.1371/journal.pone.0000506)). Sponges also have secretory cells that contact feeding cells and use modules later found in synapses ([Musser et al. 2021](https://doi.org/10.1126/science.abj2949)).
- **Limits.** *Trichoplax* crawls at about 5 µm/s. Across animals of 0.2 to 2 mm, larger ones moved in a less ordered way ([Davidescu et al. 2023](https://doi.org/10.1073/pnas.2206163120)). Diffusion also restricts chemical coordination to small bodies ([Jékely 2021](https://doi.org/10.1098/rstb.2019.0761)). Both limits are proposed reasons for long cell projections and nervous systems.
- **Confidence.** Established for sensing, movement, and coordination without neurons, and for the age of many synaptic proteins. Supported for habituation in *Stentor* and *Physarum* ([Boisseau et al. 2016](https://doi.org/10.1098/rspb.2016.0446)). Disputed for associative learning in single cells.
- **Disputes.** Early reports of conditioning in *Paramecium* have been defended ([Gershman et al. 2021](https://doi.org/10.7554/eLife.61907)). A later review argues that food may have strengthened feeding behavior in general rather than an association with a cue ([Brette 2021](https://doi.org/10.1523/ENEURO.0018-21.2021)). In *Stentor*, blocking protein synthesis sped up habituation and prolonged retention, contrary to its effect in animals ([Rajan et al. 2026](https://doi.org/10.1016/j.cub.2026.03.080)). Living sponges and placozoans are not ancestors, and they may have lost features.
- **Models.**
    1. Reflex: a = S u, with S set by the genome and each sensor driving a nearby effector. No W. In a model of *Trichoplax*, many such cells joined mechanically move toward food without chemical signals between cells ([Smith et al. 2019](https://doi.org/10.1073/pnas.1815655116)).
    2. Adaptation: y = f(u - m), dm/dt = k (y - y_0). Exact adaptation that tolerates parameter changes needs integral feedback of this kind ([Yi et al. 2000](https://doi.org/10.1073/pnas.97.9.4649)).
    3. Local memory: a counter that rises with each event and leaks, or a receptor number that falls with use.
    4. Shared chemical signal over the body: ds/dt = D_s laplacian(s) - s/tau_s + release(y), with optional release triggered by s.
    5. Local coupling: effectors joined to neighbors by springs ([Davidescu et al. 2023](https://doi.org/10.1073/pnas.2206163120)), or by G with a threshold and a refractory period.
    6. Slow gene state: expression that changes with conditions and biases levels 1 to 5.
- **For simsim.** Give each body a controller from levels 1 to 3 before it has neurons, at the same energy prices. Let neurons evolve against that baseline while body size and required response speed vary. The hypothesis is that neurons repay their cost only above some size or speed. For memory, test whether behavior that depends on the past appears before any W exists.

## Stand-ins for glia and other support cells

Glia are not model elements in simsim. Several functions depend on them, and each can be represented by a simple term.

| Function | Biological basis | Stand-in | Entry |
| --- | --- | --- | --- |
| Fast conduction | Myelin | Speed multiplier with build and upkeep cost | N3 |
| Fuel supply | Astrocytes and vessels | Local store with limited refill | P4 |
| Potassium and glutamate removal | Astrocytes | Local pool with decay | Q1 |
| Waste removal | Astrocytes, vessels, fluid flow | Waste variable with state-dependent clearance | Q2 |
| Synapse removal | Microglia | Activity-based pruning probability | V3 |
| Neuron production and guidance | Radial glia | Division counts and placement rule | V1 |

## Order of model development

| Stage | Entries | Question |
| --- | --- | --- |
| 0. React | R7, S1, S8 | What can a body do before it has neurons? |
| 1. Survive | N1, N4, Y1, P1, P2, S1, S8, R2, R5 | Can random W evolve into agents that find food? |
| 2. Encode | G1, G2, G3, C1, D3, R4 | Which genome-to-matrix rule evolves best per parameter? |
| 3. Couple | Y3, C2, C3 | What do gap junctions and dynamical regime contribute? |
| 4. Learn | L1, L2, L3, P5, R3 | When does learning repay its cost? |
| 5. Sense | S2 to S7, N5 | Which senses evolve in which physical worlds? |
| 6. Move | M1 to M6, N3 | Do muscle and delay change the best controller? |
| 7. Develop | V1 to V5, G4, L5 | Does growth beat direct construction? |
| 8. Maintain | P4, Q1 to Q4 | Do rest and cleanup evolve without being built in? |
| 9. Interact | R6, Y5 | Does competition or signaling create collective order? |
| 10. Refine | N2, Y2, D1, D2, C4, L4 | Which biophysical details change an earlier result? |

## Tests with a clear failure outcome

Each test names a result that would be evidence against the principle or its implementation. Both outcomes belong in the experiment log.

| Test | Expected | Failure outcome |
| --- | --- | --- |
| Gradient climbing with four neurons (S8) | Evolves in most seeds | Needs many more neurons |
| Activity under food scarcity (P3) | Falls | Unchanged or higher |
| W = Z R Z^T against direct encoding (G1, G3) | Better per genome parameter as N grows | No advantage at any N |
| Connection cost and modularity (R4) | More modular and faster to adapt | No change in modularity |
| Useless sense in a dark world (S7) | Lost over generations | Retained despite cost |
| Learning across variability and reliability (R3) | Favored in part of the plane | Always or never favored |
| Overproduction and pruning (V3) | Favored with short genomes or variable worlds | Never repays its cost |
| Rest with free clearance values (Q2) | No prediction | None, so report either result |
| Gap junctions alone (Y3, R1) | Coordinates movement but limits separate responses | Equals or exceeds chemical synapses |
| Neuron-free controller across body sizes (R7) | Neurons repay their cost only above some size or speed | Neurons win at every size, or at none |
| Branched neuron against point neurons at equal cost (D2) | Better on tasks that combine inputs | No difference |

## Methods and limits of this review

- Sources were located through PubMed and web search, and each was opened. For most journal articles only the abstract was read. The reference list marks each one.
- The review selects sources that inform a modeling choice. It is not systematic, and it favors well-known model systems.
- Values come from particular species and conditions. Check the source before using a value outside them.
- Statements without a citation are textbook background or modeling proposals.
- Revisit disputed entries first. Record a change with the date, the entry ID, and the new source.

## References

The last words of each entry give the depth of reading: abstract, full-text passages, web page, or PubMed notice.

- Abbott LF, Regehr WG. Synaptic computation. Nature 2004;431:796-803. [Link](https://doi.org/10.1038/nature03010). Read: abstract.
- Abraira VE, Ginty DD. The sensory neurons of touch. Neuron 2013;79:618-39. [Link](https://doi.org/10.1016/j.neuron.2013.07.051). Read: abstract.
- Alle H, Roth A, Geiger JRP. Energy-efficient action potentials in hippocampal mossy fibers. Science 2009;325:1405-8. [Link](https://doi.org/10.1126/science.1174331). Read: abstract.
- Angelaki DE, Cullen KE. Vestibular system: the many facets of a multimodal sense. Annu Rev Neurosci 2008;31:125-50. [Link](https://doi.org/10.1146/annurev.neuro.31.060407.125555). Read: abstract.
- Attwell D, Laughlin SB. An energy budget for signaling in the grey matter of the brain. J Cereb Blood Flow Metab 2001;21:1133-45. [Link](https://doi.org/10.1097/00004647-200110000-00001). Read: abstract.
- Azevedo FAC et al. Equal numbers of neuronal and nonneuronal cells make the human brain an isometrically scaled-up primate brain. J Comp Neurol 2009;513:532-41. [Link](https://doi.org/10.1002/cne.21974). Read: abstract.
- Barabási DL, Barabási AL. A genetic model of the connectome. Neuron 2020;105:435-445. [Link](https://doi.org/10.1016/j.neuron.2019.10.031). Read: abstract.
- Barclay CJ, Woledge RC, Curtin NA. Is the efficiency of mammalian (mouse) skeletal muscle temperature dependent? J Physiol 2010;588:3819-31. [Link](https://doi.org/10.1113/jphysiol.2010.192799). Read: abstract.
- Bautista DM et al. The menthol receptor TRPM8 is the principal detector of environmental cold. Nature 2007;448:204-8. [Link](https://doi.org/10.1038/nature05910). Read: abstract.
- Bawa PNS, Jones KE, Stein RB. Assessment of size ordered recruitment. Front Hum Neurosci 2014;8:532. [Link](https://doi.org/10.3389/fnhum.2014.00532). Read: full-text passages.
- Baylor DA, Lamb TD, Yau KW. Responses of retinal rods to single photons. J Physiol 1979;288:613-34. [Link](https://pubmed.ncbi.nlm.nih.gov/112243/). Read: abstract.
- Beggs JM, Plenz D. Neuronal avalanches in neocortical circuits. J Neurosci 2003;23:11167-77. [Link](https://doi.org/10.1523/JNEUROSCI.23-35-11167.2003). Read: abstract.
- Beniaguev D, Segev I, London M. Single cortical neurons as deep artificial neural networks. Neuron 2021;109:2727-2739. [Link](https://doi.org/10.1016/j.neuron.2021.07.002). Read: abstract.
- Bi GQ, Poo MM. Synaptic modifications in cultured hippocampal neurons: dependence on spike timing, synaptic strength, and postsynaptic cell type. J Neurosci 1998;18:10464-72. [Link](https://doi.org/10.1523/JNEUROSCI.18-24-10464.1998). Read: abstract.
- Bittner KC, Milstein AD, Grienberger C, Romani S, Magee JC. Behavioral time scale synaptic plasticity underlies CA1 place fields. Science 2017;357:1033-6. [Link](https://doi.org/10.1126/science.aan3846). Read: abstract.
- Boisseau RP, Vogel D, Dussutour A. Habituation in non-neural organisms: evidence from slime moulds. Proc R Soc B 2016;283:20160446. [Link](https://doi.org/10.1098/rspb.2016.0446). Read: abstract.
- Boldrini M et al. Human hippocampal neurogenesis persists throughout aging. Cell Stem Cell 2018;22:589-599. [Link](https://doi.org/10.1016/j.stem.2018.03.015). Read: abstract.
- Borst JGG. The low synaptic release probability in vivo. Trends Neurosci 2010;33:259-66. [Link](https://doi.org/10.1016/j.tins.2010.03.003). Read: abstract.
- Brette R. Integrative neuroscience of Paramecium, a "swimming neuron". eNeuro 2021;8:ENEURO.0018-21.2021. [Link](https://doi.org/10.1523/ENEURO.0018-21.2021). Read: full-text passages.
- Brunet T et al. Light-regulated collective contractility in a multicellular choanoflagellate. Science 2019;366:326-34. [Link](https://doi.org/10.1126/science.aay2346). Read: abstract.
- Brunet T, Arendt D. From damage response to action potentials: early evolution of neural and contractile modules in stem eukaryotes. Philos Trans R Soc Lond B 2016;371:20150043. [Link](https://doi.org/10.1098/rstb.2015.0043). Read: abstract.
- Bullmore E, Sporns O. The economy of brain network organization. Nat Rev Neurosci 2012;13:336-49. [Link](https://doi.org/10.1038/nrn3214). Read: abstract.
- Burkhardt P et al. Primordial neurosecretory apparatus identified in the choanoflagellate Monosiga brevicollis. Proc Natl Acad Sci USA 2011;108:15264-9. [Link](https://doi.org/10.1073/pnas.1106189108). Read: abstract.
- Burkhardt P et al. Syncytial nerve net in a ctenophore adds insights on the evolution of nervous systems. Science 2023;380:293-7. [Link](https://doi.org/10.1126/science.ade5645). Read: abstract.
- Buss RR, Sun W, Oppenheim RW. Adaptive roles of programmed cell death during nervous system development. Annu Rev Neurosci 2006;29:1-35. [Link](https://doi.org/10.1146/annurev.neuro.29.051605.112800). Read: abstract.
- Buzsáki G, Mizuseki K. The log-dynamic brain: how skewed distributions affect network operations. Nat Rev Neurosci 2014;15:264-78. [Link](https://doi.org/10.1038/nrn3687). Read: abstract.
- Byrne JH. Resting potentials and action potentials. In: Neuroscience Online, McGovern Medical School. Section 1, chapter 1. [Link](https://nba.uth.tmc.edu/neuroscience/m/s1/chapter01.html). Read: web page.
- Campagnola L et al. Local connectivity and synaptic dynamics in mouse and human neocortex. Science 2022;375:eabj5861. [Link](https://doi.org/10.1126/science.abj5861). Read: abstract.
- Castellano C, Fortunato S, Loreto V. Statistical physics of social dynamics. Rev Mod Phys 2009;81:591. [Link](https://arxiv.org/abs/0710.3256). Read: web page.
- Caterina MJ et al. The capsaicin receptor: a heat-activated ion channel in the pain pathway. Nature 1997;389:816-24. [Link](https://doi.org/10.1038/39807). Read: abstract.
- Chklovskii DB, Schikorski T, Stevens CF. Wiring optimization in cortical circuits. Neuron 2002;34:341-7. [Link](https://doi.org/10.1016/s0896-6273(02)00679-7). Read: abstract.
- Cho G et al. Measuring solute clearance across brain states: methods and the sleep-brain-drain debate. J Cereb Blood Flow Metab 2026. [Link](https://doi.org/10.1177/0271678X261498576). Read: abstract.
- Clune J, Mouret JB, Lipson H. The evolutionary origins of modularity. Proc Biol Sci 2013;280:20122863. [Link](https://doi.org/10.1098/rspb.2012.2863). Read: abstract.
- Colgren J, Burkhardt P. Electrical signaling and coordinated behavior in the closest relative of animals. Sci Adv 2025;11:eadr7434. [Link](https://doi.org/10.1126/sciadv.adr7434). Read: full-text passages.
- Connors BW, Long MA. Electrical synapses in the mammalian brain. Annu Rev Neurosci 2004;27:393-418. [Link](https://doi.org/10.1146/annurev.neuro.26.041002.131128). Read: abstract.
- Cook SJ et al. Whole-animal connectomes of both Caenorhabditis elegans sexes. Nature 2019;571:63-71. [Link](https://doi.org/10.1038/s41586-019-1352-7). Read: full-text passages.
- Coste B et al. Piezo1 and Piezo2 are essential components of distinct mechanically activated cation channels. Science 2010;330:55-60. [Link](https://doi.org/10.1126/science.1193270). Read: abstract.
- Cuntz H, Forstner F, Borst A, Häusser M. One rule to grow them all: a general theory of neuronal branching and its practical application. PLoS Comput Biol 2010;6:e1000877. [Link](https://doi.org/10.1371/journal.pcbi.1000877). Read: abstract.
- Danbolt NC. Glutamate uptake. Prog Neurobiol 2001;65:1-105. [Link](https://doi.org/10.1016/s0301-0082(00)00067-8). Read: abstract.
- Davidescu MR, Romanczuk P, Gregor T, Couzin ID. Growth produces coordination trade-offs in Trichoplax adhaerens, an animal lacking a central nervous system. Proc Natl Acad Sci USA 2023;120:e2206163120. [Link](https://doi.org/10.1073/pnas.2206163120). Read: full-text passages.
- Dickinson MH et al. How animals move: an integrative view. Science 2000;288:100-6. [Link](https://doi.org/10.1126/science.288.5463.100). Read: abstract.
- Dienel GA. Brain glucose metabolism: integration of energetics with function. Physiol Rev 2019;99:949-1045. [Link](https://doi.org/10.1152/physrev.00062.2017). Read: abstract.
- Dorkenwald S et al. Neuronal wiring diagram of an adult brain. Nature 2024;634:124-38. [Link](https://doi.org/10.1038/s41586-024-07558-y). Read: abstract.
- Dumitru I et al. Identification of proliferating neural progenitors in the adult human hippocampus. Science 2025;389:58-63. [Link](https://doi.org/10.1126/science.adu9575). Read: abstract.
- Dunlap AS, Stephens DW. Experimental evolution of prepared learning. Proc Natl Acad Sci USA 2014;111:11750-5. [Link](https://doi.org/10.1073/pnas.1404176111). Read: abstract.
- Engl E, Attwell D. Non-signalling energy use in the brain. J Physiol 2015;593:3417-29. [Link](https://doi.org/10.1113/jphysiol.2014.282517). Read: abstract.
- Ercsey-Ravasz M et al. A predictive network model of cerebral cortical connectivity based on a distance rule. Neuron 2013;80:184-97. [Link](https://doi.org/10.1016/j.neuron.2013.07.036). Read: abstract.
- Eyal G et al. Unique membrane properties and enhanced signal processing in human neocortical neurons. eLife 2016;5:e16553. [Link](https://doi.org/10.7554/eLife.16553). Read: abstract.
- Fain GL, Hardie R, Laughlin SB. Phototransduction and the evolution of photoreceptors. Curr Biol 2010;20:R114-24. [Link](https://doi.org/10.1016/j.cub.2009.12.006). Read: abstract.
- Faisal AA, Selen LPJ, Wolpert DM. Noise in the nervous system. Nat Rev Neurosci 2008;9:292-303. [Link](https://doi.org/10.1038/nrn2258). Read: abstract.
- Faisal AA, White JA, Laughlin SB. Ion-channel noise places limits on the miniaturization of the brain's wiring. Curr Biol 2005;15:1143-9. [Link](https://doi.org/10.1016/j.cub.2005.05.056). Read: abstract.
- Fonseca-Azevedo K, Herculano-Houzel S. Metabolic constraint imposes tradeoff between body size and number of brain neurons in human evolution. Proc Natl Acad Sci USA 2012;109:18571-6. [Link](https://doi.org/10.1073/pnas.1206390109). Read: abstract.
- Fornasiero EF et al. Precisely measured protein lifetimes in the mouse brain reveal differences across tissues and subcellular fractions. Nat Commun 2018;9:4230. [Link](https://doi.org/10.1038/s41467-018-06519-0). Read: abstract.
- Frémaux N, Gerstner W. Neuromodulated spike-timing-dependent plasticity, and theory of three-factor learning rules. Front Neural Circuits 2016;9:85. [Link](https://doi.org/10.3389/fncir.2015.00085). Read: abstract.
- Gershman SJ, Balbi PE, Gallistel CR, Gunawardena J. Reconsidering the evidence for learning in single cells. eLife 2021;10:e61907. [Link](https://doi.org/10.7554/eLife.61907). Read: full-text passages.
- Gerstner W, Kistler WM, Naud R, Paninski L. Neuronal Dynamics, section 3.1, Synapses. Cambridge University Press; 2014. [Link](https://neuronaldynamics.epfl.ch/online/Ch3.S1.html). Read: web page.
- Gerstner W, Lehmann M, Liakoni V, Corneil D, Brea J. Eligibility traces and plasticity on behavioral time scales. Front Neural Circuits 2018;12:53. [Link](https://doi.org/10.3389/fncir.2018.00053). Read: full-text passages.
- Gidon A et al. Dendritic action potentials and computation in human layer 2/3 cortical neurons. Science 2020;367:83-7. [Link](https://doi.org/10.1126/science.aax6239). Read: abstract.
- Goodman MB, Hall DH, Avery L, Lockery SR. Active currents regulate sensitivity and dynamic range in C. elegans neurons. Neuron 1998;20:763-72. [Link](https://doi.org/10.1016/s0896-6273(00)81014-4). Read: abstract.
- Gordon AM, Huxley AF, Julian FJ. The variation in isometric tension with sarcomere length in vertebrate muscle fibres. J Physiol 1966;184:170-92. [Link](https://doi.org/10.1113/jphysiol.1966.sp007909). Read: abstract.
- Grillner S, El Manira A. Current principles of motor control, with special reference to vertebrate locomotion. Physiol Rev 2020;100:271-320. [Link](https://doi.org/10.1152/physrev.00015.2019). Read: abstract.
- Hallermann S, de Kock CPJ, Stuart GJ, Kole MHP. State and location dependence of action potential metabolic cost in cortical pyramidal neurons. Nat Neurosci 2012;15:1007-14. [Link](https://doi.org/10.1038/nn.3132). Read: abstract.
- Harris JJ, Attwell D. The energetics of CNS white matter. J Neurosci 2012;32:356-71. [Link](https://doi.org/10.1523/JNEUROSCI.3430-11.2012). Read: abstract.
- Harris JJ, Jolivet R, Attwell D. Synaptic energy use and supply. Neuron 2012;75:762-77. [Link](https://doi.org/10.1016/j.neuron.2012.08.019). Read: abstract.
- Hauglund NL et al. Norepinephrine-mediated slow vasomotion drives glymphatic clearance during sleep. Cell 2025;188:606-622. [Link](https://doi.org/10.1016/j.cell.2024.11.027). Read: abstract.
- Hawrylycz MJ et al. An anatomically comprehensive atlas of the adult human brain transcriptome. Nature 2012;489:391-9. [Link](https://doi.org/10.1038/nature11405). Read: abstract.
- Heckman CJ, Enoka RM. Motor unit. Compr Physiol 2012;2:2629-82. [Link](https://doi.org/10.1002/cphy.c100087). Read: abstract.
- Hensch TK. Critical period plasticity in local cortical circuits. Nat Rev Neurosci 2005;6:877-88. [Link](https://doi.org/10.1038/nrn1787). Read: abstract.
- Herculano-Houzel S. Scaling of brain metabolism with a fixed energy budget per neuron. PLoS One 2011;6:e17514. [Link](https://doi.org/10.1371/journal.pone.0017514). Read: full-text passages.
- Hinton GE, Nowlan SJ. How learning can guide evolution. Complex Systems 1987;1:495-502. [Link](https://www.cs.toronto.edu/~hinton/absps/evolution.htm). Read: web page.
- Hobert O. Regulatory logic of neuronal diversity: terminal selector genes and selector motifs. Proc Natl Acad Sci USA 2008;105:20067-71. [Link](https://doi.org/10.1073/pnas.0806070105). Read: abstract.
- Hogan N. The mechanics of multi-joint posture and movement control. Biol Cybern 1985;52:315-31. [Link](https://doi.org/10.1007/BF00355754). Read: abstract.
- Holtmaat A, Svoboda K. Experience-dependent structural synaptic plasticity in the mammalian brain. Nat Rev Neurosci 2009;10:647-58. [Link](https://doi.org/10.1038/nrn2699). Read: abstract.
- Howarth C, Gleeson P, Attwell D. Updated energy budgets for neural computation in the neocortex and cerebellum. J Cereb Blood Flow Metab 2012;32:1222-32. [Link](https://doi.org/10.1038/jcbfm.2012.35). Read: full-text passages.
- Hubel DH, Wiesel TN. The period of susceptibility to the physiological effects of unilateral eye closure in kittens. J Physiol 1970;206:419-36. [Link](https://doi.org/10.1113/jphysiol.1970.sp009022). Read: abstract.
- Hudspeth AJ. Integrating the active process of hair cells with cochlear function. Nat Rev Neurosci 2014;15:600-14. [Link](https://doi.org/10.1038/nrn3786). Read: abstract.
- Huttenlocher PR, Dabholkar AS. Regional differences in synaptogenesis in human cerebral cortex. J Comp Neurol 1997;387:167-78. [Link](https://pubmed.ncbi.nlm.nih.gov/9336221/). Read: abstract.
- Iliff JJ et al. A paravascular pathway facilitates CSF flow through the brain parenchyma and the clearance of interstitial solutes, including amyloid beta. Sci Transl Med 2012;4:147ra111. [Link](https://doi.org/10.1126/scitranslmed.3003748). Read: abstract.
- Inglebert Y, Aljadeff J, Brunel N, Debanne D. Synaptic plasticity rules with physiological calcium levels. Proc Natl Acad Sci USA 2020;117:33639-48. [Link](https://doi.org/10.1073/pnas.2013663117). Read: abstract.
- Izhikevich EM. Simple model of spiking neurons. IEEE Trans Neural Netw 2003;14:1569-72. [Link](https://doi.org/10.1109/TNN.2003.820440). Read: abstract.
- Izhikevich EM. Which model to use for cortical spiking neurons? IEEE Trans Neural Netw 2004;15:1063-70. [Link](https://doi.org/10.1109/TNN.2004.832719). Read: abstract.
- Izquierdo EJ, Lockery SR. Evolution and analysis of minimal neural circuits for klinotaxis in Caenorhabditis elegans. J Neurosci 2010;30:12908-17. [Link](https://doi.org/10.1523/JNEUROSCI.2606-10.2010). Read: abstract.
- Jékely G. The chemical brain hypothesis for the origin of nervous systems. Philos Trans R Soc Lond B 2021;376:20190761. [Link](https://doi.org/10.1098/rstb.2019.0761). Read: full-text passages.
- Jeong H et al. Mesolimbic dopamine release conveys causal associations. Science 2022;378:eabq6740. [Link](https://doi.org/10.1126/science.abq6740). Read: abstract.
- Johansson RS, Flanagan JR. Coding and use of tactile signals from the fingertips in object manipulation tasks. Nat Rev Neurosci 2009;10:345-59. [Link](https://doi.org/10.1038/nrn2621). Read: abstract.
- Katz LC, Shatz CJ. Synaptic activity and the construction of cortical circuits. Science 1996;274:1133-8. [Link](https://doi.org/10.1126/science.274.5290.1133). Read: abstract.
- Kiehn O. Decoding the organization of spinal circuits that control locomotion. Nat Rev Neurosci 2016;17:224-38. [Link](https://doi.org/10.1038/nrn.2016.9). Read: abstract.
- Kofuji P, Newman EA. Potassium buffering in the central nervous system. Neuroscience 2004;129:1045-56. [Link](https://doi.org/10.1016/j.neuroscience.2004.06.008). Read: abstract.
- Kotrschal A et al. Artificial selection on relative brain size in the guppy reveals costs and benefits of evolving a larger brain. Curr Biol 2013;23:168-71. [Link](https://doi.org/10.1016/j.cub.2012.11.058). Read: abstract.
- Kramar M, Alim K. Encoding memory in tube diameter hierarchy of living flow network. Proc Natl Acad Sci USA 2021;118:e2007815118. [Link](https://doi.org/10.1073/pnas.2007815118). Read: abstract.
- Kukushkin NV, Carney RE, Tabassum T, Carew TJ. The massed-spaced learning effect in non-neural human cells. Nat Commun 2024;15:9635. [Link](https://doi.org/10.1038/s41467-024-53922-x). Read: full-text passages.
- Laughlin S. A simple coding procedure enhances a neuron's information capacity. Z Naturforsch C 1981;36:910-2. [Link](https://pubmed.ncbi.nlm.nih.gov/7303823/). Read: abstract.
- Laughlin SB, de Ruyter van Steveninck RR, Anderson JC. The metabolic cost of neural information. Nat Neurosci 1998;1:36-41. [Link](https://doi.org/10.1038/236). Read: abstract.
- Lehman J, Stanley KO. Abandoning objectives: evolution through the search for novelty alone. Evol Comput 2011;19:189-223. [Link](https://doi.org/10.1162/EVCO_a_00025). Read: abstract.
- Lennie P. The cost of cortical computation. Curr Biol 2003;13:493-7. [Link](https://doi.org/10.1016/s0960-9822(03)00135-0). Read: abstract.
- Levy WB, Calvert VG. Communication consumes 35 times more energy than computation in the human cortex, but both costs are needed to predict synapse number. Proc Natl Acad Sci USA 2021;118:e2008173118. [Link](https://doi.org/10.1073/pnas.2008173118). Read: full-text passages.
- Leys SP, Mackie GO, Meech RW. Impulse conduction in a sponge. J Exp Biol 1999;202:1139-50. [Link](https://doi.org/10.1242/jeb.202.9.1139). Read: abstract.
- Liebeskind BJ, Hillis DM, Zakon HH. Evolution of sodium channels predates the origin of nervous systems in animals. Proc Natl Acad Sci USA 2011;108:9154-9. [Link](https://doi.org/10.1073/pnas.1106363108). Read: abstract.
- Lillicrap TP, Santoro A, Marris L, Akerman CJ, Hinton G. Backpropagation and the brain. Nat Rev Neurosci 2020;21:335-46. [Link](https://doi.org/10.1038/s41583-020-0277-3). Read: abstract.
- Liu Q, Kidd PB, Dobosiewicz M, Bargmann CI. C. elegans AWA olfactory neurons fire calcium-mediated all-or-none action potentials. Cell 2018;175:57-70. [Link](https://doi.org/10.1016/j.cell.2018.08.018). Read: abstract.
- London M, Häusser M. Dendritic computation. Annu Rev Neurosci 2005;28:503-32. [Link](https://doi.org/10.1146/annurev.neuro.28.061604.135703). Read: abstract.
- Loomba S et al. Connectomic comparison of mouse and human cortex. Science 2022;377:eabo0924. [Link](https://doi.org/10.1126/science.abo0924). Read: abstract.
- Lynch M et al. Genetic drift, selection and the evolution of the mutation rate. Nat Rev Genet 2016;17:704-14. [Link](https://doi.org/10.1038/nrg.2016.104). Read: abstract.
- Maganaris CN, Baltzopoulos V, Ball D, Sargeant AJ. In vivo specific tension of human skeletal muscle. J Appl Physiol 2001;90:865-72. [Link](https://doi.org/10.1152/jappl.2001.90.3.865). Read: abstract.
- Magistretti PJ, Allaman I. A cellular perspective on brain energy metabolism and functional imaging. Neuron 2015;86:883-901. [Link](https://doi.org/10.1016/j.neuron.2015.03.035). Read: abstract.
- Mainen ZF, Sejnowski TJ. Influence of dendritic structure on firing pattern in model neocortical neurons. Nature 1996;382:363-6. [Link](https://doi.org/10.1038/382363a0). Read: abstract.
- Major G, Larkum ME, Schiller J. Active properties of neocortical pyramidal neuron dendrites. Annu Rev Neurosci 2013;36:1-24. [Link](https://doi.org/10.1146/annurev-neuro-062111-150343). Read: abstract.
- Marder E, Bucher D. Central pattern generators and the control of rhythmic movements. Curr Biol 2001;11:R986-96. [Link](https://doi.org/10.1016/s0960-9822(01)00581-4). Read: abstract.
- Marder E, Goaillard JM. Variability, compensation and homeostasis in neuron and network function. Nat Rev Neurosci 2006;7:563-74. [Link](https://doi.org/10.1038/nrn1949). Read: abstract.
- Marder E. Neuromodulation of neuronal circuits: back to the future. Neuron 2012;76:1-11. [Link](https://doi.org/10.1016/j.neuron.2012.09.010). Read: abstract.
- McCarthy CGP et al. Improving orthologous signal and model fit in datasets addressing the root of the animal phylogeny. Mol Biol Evol 2023;40:msac276. [Link](https://doi.org/10.1093/molbev/msac276). Read: abstract.
- McLaughlin T, O'Leary DDM. Molecular gradients and development of retinotopic maps. Annu Rev Neurosci 2005;28:327-55. [Link](https://doi.org/10.1146/annurev.neuro.28.061604.135714). Read: abstract.
- Meister M, Wong ROL, Baylor DA, Shatz CJ. Synchronous bursts of action potentials in ganglion cells of the developing mammalian retina. Science 1991;252:939-43. [Link](https://doi.org/10.1126/science.2035024). Read: abstract.
- Mery F, Kawecki TJ. A cost of long-term memory in Drosophila. Science 2005;308:1148. [Link](https://doi.org/10.1126/science.1111331). Read: abstract.
- Mery F, Kawecki TJ. A fitness cost of learning ability in Drosophila melanogaster. Proc Biol Sci 2003;270:2465-9. [Link](https://doi.org/10.1098/rspb.2003.2548). Read: abstract.
- Mestre H et al. Aquaporin-4-dependent glymphatic solute transport in the rodent brain. eLife 2018;7:e40070. [Link](https://doi.org/10.7554/eLife.40070). Read: abstract.
- Miao A et al. Brain clearance is reduced during sleep and anesthesia. Nat Neurosci 2024;27:1046-50. [Link](https://doi.org/10.1038/s41593-024-01638-y). Read: abstract.
- Millard M, Uchida T, Seth A, Delp SL. Flexing computational muscle: modeling and simulation of musculotendon dynamics. J Biomech Eng 2013;135:021005. [Link](https://doi.org/10.1115/1.4023390). Read: full-text passages.
- Mitchell A et al. Adaptive prediction of environmental changes by microorganisms. Nature 2009;460:220-4. [Link](https://doi.org/10.1038/nature08112). Read: abstract.
- More HL et al. Scaling of sensorimotor control in terrestrial mammals. Proc Biol Sci 2010;277:3563-8. [Link](https://doi.org/10.1098/rspb.2010.0898). Read: full-text passages.
- Moreno-Jiménez EP et al. Adult hippocampal neurogenesis is abundant in neurologically healthy subjects and drops sharply in patients with Alzheimer's disease. Nat Med 2019;25:554-60. [Link](https://doi.org/10.1038/s41591-019-0375-9). Read: abstract.
- Moroz LL et al. The ctenophore genome and the evolutionary origins of neural systems. Nature 2014;510:109-14. [Link](https://doi.org/10.1038/nature13400). Read: abstract.
- Musser JM et al. Profiling cellular diversity in sponges informs animal cell type and nervous system evolution. Science 2021;374:717-23. [Link](https://doi.org/10.1126/science.abj2949). Read: full-text passages.
- Najle SR et al. Stepwise emergence of the neuronal gene expression program in early animal evolution. Cell 2023;186:4676-93. [Link](https://doi.org/10.1016/j.cell.2023.08.027). Read: abstract.
- Nakajima M et al. Reconstitution of circadian oscillation of cyanobacterial KaiC phosphorylation in vitro. Science 2005;308:414-5. [Link](https://doi.org/10.1126/science.1108451). Read: abstract.
- Niven JE, Anderson JC, Laughlin SB. Fly photoreceptors demonstrate energy-information trade-offs in neural coding. PLoS Biol 2007;5:e116. [Link](https://doi.org/10.1371/journal.pbio.0050116). Read: full-text passages.
- Niven JE, Laughlin SB. Energy limitation as a selective pressure on the evolution of sensory systems. J Exp Biol 2008;211:1792-804. [Link](https://doi.org/10.1242/jeb.017574). Read: abstract.
- Ohsawa S, Miura M. Programmed cell death in the nervous system. Brain Nerve 2008;60:343-50. In Japanese, English abstract. [Link](https://pubmed.ncbi.nlm.nih.gov/18421976/). Read: abstract.
- Padamsey Z, Katsanevaki D, Dupuy N, Rochefort NL. Neocortex saves energy by reducing coding precision during food scarcity. Neuron 2022;110:280-296. [Link](https://doi.org/10.1016/j.neuron.2021.10.024). Read: abstract.
- Pereda AE. Electrical synapses and their functional interactions with chemical synapses. Nat Rev Neurosci 2014;15:250-63. [Link](https://doi.org/10.1038/nrn3708). Read: full-text passages.
- Petanjek Z et al. Extraordinary neoteny of synaptic spines in the human prefrontal cortex. Proc Natl Acad Sci USA 2011;108:13281-6. [Link](https://doi.org/10.1073/pnas.1105108108). Read: abstract.
- Pilz GA et al. Amplification of progenitors in the mammalian telencephalon includes a new radial glial cell type. Nat Commun 2013;4:2125. [Link](https://doi.org/10.1038/ncomms3125). Read: abstract.
- Plaçais PY, Preat T. To favor survival under food shortage, the brain disables costly memory. Science 2013;339:440-2. [Link](https://doi.org/10.1126/science.1226018). Read: abstract.
- Poirazi P, Brannon T, Mel BW. Pyramidal neuron as two-layer neural network. Neuron 2003;37:989-99. [Link](https://doi.org/10.1016/s0896-6273(03)00149-1). Read: abstract.
- Prindle A et al. Ion channels enable electrical communication in bacterial communities. Nature 2015;527:59-63. [Link](https://doi.org/10.1038/nature15709). Read: full-text passages.
- Prinz AA, Bucher D, Marder E. Similar network activity from disparate circuit parameters. Nat Neurosci 2004;7:1345-52. [Link](https://doi.org/10.1038/nn1352). Read: abstract.
- Proske U, Gandevia SC. The proprioceptive senses: their roles in signaling body shape, body position and movement, and muscle force. Physiol Rev 2012;92:1651-97. [Link](https://doi.org/10.1152/physrev.00048.2011). Read: abstract.
- Purves D et al., eds. Increased conduction velocity as a result of myelination. In: Neuroscience, 2nd ed. Sinauer; 2001. [Link](https://www.ncbi.nlm.nih.gov/books/NBK10921/). Read: web page.
- Rajan D et al. Single-cell analysis of habituation in Stentor coeruleus. Curr Biol 2023;33:241-51. [Link](https://doi.org/10.1016/j.cub.2022.11.010). Read: full-text passages.
- Rajan DH et al. Molecular pathways for learning in the single-cell Stentor coeruleus. Curr Biol 2026;36:2367-81. [Link](https://doi.org/10.1016/j.cub.2026.03.080). Read: full-text passages.
- Rakic P. Specification of cerebral cortical areas. Science 1988;241:170-6. [Link](https://doi.org/10.1126/science.3291116). Read: abstract.
- Ramot D, MacInnis BL, Goodman MB. Bidirectional temperature-sensing by a single thermosensory neuron in C. elegans. Nat Neurosci 2008;11:908-15. [Link](https://doi.org/10.1038/nn.2157). Read: abstract.
- Randi F, Sharma AK, Dvali S, Leifer AM. Neural signal propagation atlas of Caenorhabditis elegans. Nature 2023;623:406-14. [Link](https://doi.org/10.1038/s41586-023-06683-4). Read: full-text passages.
- Rasch B, Born J. About sleep's role in memory. Physiol Rev 2013;93:681-766. [Link](https://doi.org/10.1152/physrev.00032.2012). Read: abstract.
- Reilly MB, Cros C, Varol E, Yemini E, Hobert O. Unique homeobox codes delineate all the neuron classes of C. elegans. Nature 2020;584:595-601. [Link](https://doi.org/10.1038/s41586-020-2618-9). Read: abstract.
- Ripoll-Sánchez L et al. The neuropeptidergic connectome of C. elegans. Neuron 2023;111:3570-3589. [Link](https://doi.org/10.1016/j.neuron.2023.09.043). Read: abstract.
- Sakarya O et al. A post-synaptic scaffold at the origin of the animal kingdom. PLoS One 2007;2:e506. [Link](https://doi.org/10.1371/journal.pone.0000506). Read: abstract.
- Sanes JR, Zipursky SL. Synaptic specificity, recognition molecules, and assembly of neural circuits. Cell 2020;181:536-56. [Link](https://doi.org/10.1016/j.cell.2020.04.008). Read: abstract.
- Schafer DP et al. Microglia sculpt postnatal neural circuits in an activity and complement-dependent manner. Neuron 2012;74:691-705. [Link](https://doi.org/10.1016/j.neuron.2012.03.026). Read: abstract.
- Schultz DT et al. Ancient gene linkages support ctenophores as sister to other animals. Nature 2023;618:110-7. [Link](https://doi.org/10.1038/s41586-023-05936-6). Read: abstract.
- Schultz W, Dayan P, Montague PR. A neural substrate of prediction and reward. Science 1997;275:1593-9. [Link](https://doi.org/10.1126/science.275.5306.1593). Read: abstract.
- Segall JE, Block SM, Berg HC. Temporal comparisons in bacterial chemotaxis. Proc Natl Acad Sci USA 1986;83:8987-91. [Link](https://doi.org/10.1073/pnas.83.23.8987). Read: abstract.
- Senatore A, Reese TS, Smith CL. Neuropeptidergic integration of behavior in Trichoplax adhaerens, an animal without synapses. J Exp Biol 2017;220:3381-90. [Link](https://doi.org/10.1242/jeb.162396). Read: full-text passages.
- Shuvaev S, Lachi D, Koulakov A, Zador A. Encoding innate ability through a genomic bottleneck. Proc Natl Acad Sci USA 2024;121:e2409160121. [Link](https://doi.org/10.1073/pnas.2409160121). Read: abstract.
- Silbereis JC, Pochareddy S, Zhu Y, Li M, Sestan N. The cellular and molecular landscapes of the developing human central nervous system. Neuron 2016;89:248-68. [Link](https://doi.org/10.1016/j.neuron.2015.12.008). Read: abstract.
- Siletti K et al. Transcriptomic diversity of cell types across the adult human brain. Science 2023;382:eadd7046. [Link](https://doi.org/10.1126/science.add7046). Read: abstract.
- Smith AJ, Yao X, Dix JA, Jin BJ, Verkman AS. Test of the glymphatic hypothesis demonstrates diffusive and aquaporin-4-independent solute transport in rodent brain parenchyma. eLife 2017;6:e27679. [Link](https://doi.org/10.7554/eLife.27679). Read: abstract.
- Smith CL, Reese TS, Govezensky T, Barrio RA. Coherent directed movement toward food modeled in Trichoplax, a ciliated animal lacking a nervous system. Proc Natl Acad Sci USA 2019;116:8901-8. [Link](https://doi.org/10.1073/pnas.1815655116). Read: abstract.
- Soltoggio A, Stanley KO, Risi S. Born to learn: the inspiration, progress, and future of evolved plastic artificial neural networks. Neural Netw 2018;108:48-67. [Link](https://doi.org/10.1016/j.neunet.2018.07.013). Read: abstract.
- Sompolinsky H, Crisanti A, Sommers HJ. Chaos in random neural networks. Phys Rev Lett 1988;61:259-62. [Link](https://doi.org/10.1103/PhysRevLett.61.259). Read: abstract.
- Song S, Miller KD, Abbott LF. Competitive Hebbian learning through spike-timing-dependent synaptic plasticity. Nat Neurosci 2000;3:919-26. [Link](https://doi.org/10.1038/78829). Read: abstract.
- Song S, Sjöström PJ, Reigl M, Nelson S, Chklovskii DB. Highly nonrandom features of synaptic connectivity in local cortical circuits. PLoS Biol 2005;3:e68. [Link](https://doi.org/10.1371/journal.pbio.0030068). Read: full-text passages.
- Sorrells SF et al. Human hippocampal neurogenesis drops sharply in children to undetectable levels in adults. Nature 2018;555:377-81. [Link](https://doi.org/10.1038/nature25975). Read: abstract.
- Stanley KO, D'Ambrosio DB, Gauci J. A hypercube-based encoding for evolving large-scale neural networks. Artif Life 2009;15:185-212. [Link](https://doi.org/10.1162/artl.2009.15.2.15202). Read: abstract.
- Suda H et al. Calcium dynamics during trap closure visualized in transgenic Venus flytrap. Nat Plants 2020;6:1219-24. [Link](https://doi.org/10.1038/s41477-020-00773-1). Read: abstract.
- Sulston JE, Schierenberg E, White JG, Thomson JN. The embryonic cell lineage of the nematode Caenorhabditis elegans. Dev Biol 1983;100:64-119. [Link](https://doi.org/10.1016/0012-1606(83)90201-4). Read: abstract.
- Tang LS et al. Precise temperature compensation of phase in a rhythmic motor pattern. PLoS Biol 2010;8:e1000469. [Link](https://doi.org/10.1371/journal.pbio.1000469). Read: abstract.
- Tessier-Lavigne M, Goodman CS. The molecular biology of axon guidance. Science 1996;274:1123-33. [Link](https://doi.org/10.1126/science.274.5290.1123). Read: abstract.
- The Brain from Top to Bottom. Chemical and electrical synapses. McGill University. [Link](https://thebrain.lecerveau.ca/flash/d/d_01/d_01_m/d_01_m_ana/d_01_m_ana.html). Read: web page.
- Thorp HH. Retraction of research article "Integrative phylogenomics positions sponges at the root of the animal tree". Science 2026;391:564. [Link](https://doi.org/10.1126/science.aef5589). Read: notice in PubMed.
- Tononi G, Cirelli C. Sleep and the price of plasticity: from synaptic and cellular homeostasis to memory consolidation and integration. Neuron 2014;81:12-34. [Link](https://doi.org/10.1016/j.neuron.2013.12.025). Read: abstract.
- Touboul J, Destexhe A. Power-law statistics and universal scaling in the absence of criticality. Phys Rev E 2017;95:012413. [Link](https://doi.org/10.1103/PhysRevE.95.012413). Read: abstract.
- Tsodyks MV, Markram H. The neural code between neocortical pyramidal neurons depends on neurotransmitter release probability. Proc Natl Acad Sci USA 1997;94:719-23. [Link](https://doi.org/10.1073/pnas.94.2.719). Read: abstract.
- Turrigiano GG, Leslie KR, Desai NS, Rutherford LC, Nelson SB. Activity-dependent scaling of quantal amplitude in neocortical neurons. Nature 1998;391:892-6. [Link](https://doi.org/10.1038/36103). Read: abstract.
- Turrigiano GG. The self-tuning neuron: synaptic scaling of excitatory synapses. Cell 2008;135:422-35. [Link](https://doi.org/10.1016/j.cell.2008.10.008). Read: full-text passages.
- Umberger BR, Gerritsen KGM, Martin PE. A model of human muscle energy expenditure. Comput Methods Biomech Biomed Engin 2003;6:99-111. [Link](https://doi.org/10.1080/1025584031000091678). Read: abstract.
- Vaaga CE, Borisovska M, Westbrook GL. Dual-transmitter neurons: functional implications of co-release and co-transmission. Curr Opin Neurobiol 2014;29:25-32. [Link](https://doi.org/10.1016/j.conb.2014.04.010). Read: abstract.
- van Vreeswijk C, Sompolinsky H. Chaos in neuronal networks with balanced excitatory and inhibitory activity. Science 1996;274:1724-6. [Link](https://doi.org/10.1126/science.274.5293.1724). Read: abstract.
- Varshney LR, Chen BL, Paniagua E, Hall DH, Chklovskii DB. Structural properties of the Caenorhabditis elegans neuronal network. PLoS Comput Biol 2011;7:e1001066. [Link](https://doi.org/10.1371/journal.pcbi.1001066). Read: full-text passages.
- Vogels TP, Sprekeler H, Zenke F, Clopath C, Gerstner W. Inhibitory plasticity balances excitation and inhibition in sensory pathways and memory networks. Science 2011;334:1569-73. [Link](https://doi.org/10.1126/science.1211095). Read: abstract.
- Vyas S, Golub MD, Sussillo D, Shenoy KV. Computation through neural population dynamics. Annu Rev Neurosci 2020;43:249-75. [Link](https://doi.org/10.1146/annurev-neuro-092619-094115). Read: abstract.
- Weber AI et al. Spatial and temporal codes mediate the tactile perception of natural textures. Proc Natl Acad Sci USA 2013;110:17107-12. [Link](https://doi.org/10.1073/pnas.1305509110). Read: abstract.
- Wen Q et al. Proprioceptive coupling within motor neurons drives C. elegans forward locomotion. Neuron 2012;76:750-61. [Link](https://doi.org/10.1016/j.neuron.2012.08.039). Read: abstract.
- White JG, Southgate E, Thomson JN, Brenner S. The structure of the nervous system of the nematode Caenorhabditis elegans. Philos Trans R Soc Lond B 1986;314:1-340. [Link](https://doi.org/10.1098/rstb.1986.0056). Read: abstract.
- Wilting J, Priesemann V. 25 years of criticality in neuroscience: established results, open controversies, novel concepts. Curr Opin Neurobiol 2019;58:105-11. [Link](https://doi.org/10.1016/j.conb.2019.08.002). Read: abstract.
- Winding M et al. The connectome of an insect brain. Science 2023;379:eadd9330. [Link](https://doi.org/10.1126/science.add9330). Read: abstract.
- Winters TM, Takahashi M, Lieber RL, Ward SR. Whole muscle length-tension relationships are accurately modeled as scaled sarcomeres in rabbit hindlimb muscles. J Biomech 2011;44:109-15. [Link](https://doi.org/10.1016/j.jbiomech.2010.08.033). Read: abstract.
- Witvliet D et al. Connectomes across development reveal principles of brain maturation. Nature 2021;596:257-61. [Link](https://doi.org/10.1038/s41586-021-03778-8). Read: abstract.
- Wolpert DM, Diedrichsen J, Flanagan JR. Principles of sensorimotor learning. Nat Rev Neurosci 2011;12:739-51. [Link](https://doi.org/10.1038/nrn3112). Read: abstract.
- Xie L et al. Sleep drives metabolite clearance from the adult brain. Science 2013;342:373-7. [Link](https://doi.org/10.1126/science.1241224). Read: abstract.
- Yañez-Guerra LA, Thiel D, Jékely G. Premetazoan origin of neuropeptide signaling. Mol Biol Evol 2022;39:msac051. [Link](https://doi.org/10.1093/molbev/msac051). Read: abstract.
- Yang CY et al. Encoding membrane-potential-based memory within a microbial community. Cell Syst 2020;10:417-23. [Link](https://doi.org/10.1016/j.cels.2020.04.002). Read: abstract.
- Yap EL, Greenberg ME. Activity-regulated transcription: bridging the gap between neural activity and behavior. Neuron 2018;100:330-48. [Link](https://doi.org/10.1016/j.neuron.2018.10.013). Read: abstract.
- Yi TM, Huang Y, Simon MI, Doyle J. Robust perfect adaptation in bacterial chemotaxis through integral feedback control. Proc Natl Acad Sci USA 2000;97:4649-53. [Link](https://doi.org/10.1073/pnas.97.9.4649). Read: abstract.
- Zador AM. A critique of pure learning and what artificial neural networks can learn from animal brains. Nat Commun 2019;10:3770. [Link](https://doi.org/10.1038/s41467-019-11786-6). Read: full-text passages.
- Zajac FE. Muscle and tendon: properties, models, scaling, and application to biomechanics and motor control. Crit Rev Biomed Eng 1989;17:359-411. [Link](https://pubmed.ncbi.nlm.nih.gov/2676342/). Read: abstract.
- Zenke F, Gerstner W, Ganguli S. The temporal paradox of Hebbian learning and homeostatic plasticity. Curr Opin Neurobiol 2017;43:166-76. [Link](https://doi.org/10.1016/j.conb.2017.03.015). Read: abstract.
