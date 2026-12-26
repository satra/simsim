# Log

What was tried, what worked, and what did not. Failures stay here. Entries are newest first within each day.

## December 26, 2026: the order of tasks

- **Worked.** Nine of ten lineages turned toward food when it lay to the side from the first generation, and four of ten when it lay ahead first (E44). The easier start did harm.

## December 26, 2026: bodies like plants

- **Worked.** On sunlight alone, grown bodies became broad, flat, and still in all six lineages, with 99% leaf. On food they stayed compact, and most walked (E43).
- **Not expected.** With food and sunlight together, all 12 lineages gave up food, also when the light was weak (E43).

## December 26, 2026: a fairer comparison, and bodies that turn

- **Failed for evolution.** A small trained network with gated units kept three lessons at about 1/12 of the operations per gain of the evolved networks (E42). The advantage over transformers comes from not reading the past again, and other networks have it too.
- **Worked.** Jointed bodies turned toward food in 15 of 24 lineages once food lay to the side from the first generation (E41). In E36 it was 0 of 8.
- **Wrong guess.** Motor cells stuck at the end of their range were not the cause of the failure in E36. Freeing them did not help (E41).
- **No clear effect.** A sense of joint angle (E41).

## December 26, 2026: energy sources and the price of a body

- **Worked.** With several sources and a strong trade-off, 8 of 10 worlds split into specialists for plants and for rich patches (E34, recorded again with a corrected count).
- **Not expected.** With twice the sunlight, three quarters of the creatures lived on light and nearly stopped moving. When the sun faded they died out (E34).
- **Worked.** A price on running made bodies about eight times lighter, and they gained as much ground (E40).
- **Unclear.** The price for growth had no clear effect at the size tried (E40).

## December 26, 2026: wings, and attention that carries over

- **Worked.** Flat limbs evolved as wings where the medium could carry a body. Champions glided 4.8 m, and the same bodies with thick limbs went nowhere (E38).
- **Failed.** No body stayed in the air, and in plain air a body of this size falls (E38).
- **Worked.** Six of eight lineages with fast connections kept three lessons for 1,000 trials, at about 1/36 of the operations per gain of a transformer with its whole life in view (E37).
- **A fair warning.** A transformer given each trial as one token kept all lessons at about twice the cost of the evolved networks, and that difference is not clear (E37). Two lineages lost their lessons within 320 trials.
- **Worked.** The attention circuit gave a head start on a second task (E39). A start from networks that average was a handicap.

## December 26, 2026: bodies from one kind of part

- **Worked.** Bodies with up to five pairs of limbs and up to five segments in a limb evolved gaits, and a beat in the muscles nearly doubled the ground they covered (E36).
- **Failed.** Most of them did not turn toward food. Joints and a beat together gained 0.1 m on the food, less than the 0.4 m without a beat (E36).
- **Not expected.** The best walkers were among the simplest, a trunk and one pair of limbs in one piece (E36).

## December 26, 2026: long lives

- **Worked, for one lesson.** Seven of eight lineages kept a lesson from their first trials for 1,000 trials, at a constant cost per trial (E32). A transformer with its whole life in view spent about 60 times as many operations per gain.
- **Failed.** With three lessons, brains scored 0.20 and that transformer 0.84 (E32). How much a brain can hold is now the main weakness.
- **A fair warning.** A transformer that sees only its last 8 trials also has a constant cost, and it spent only about 1.7 times as much as a brain (E32).

## December 26, 2026: trial runs with grown bodies on sunlight

One lineage per setting with a third of the usual budget, not evidence. They set up E43.

| Tried | Outcome | What changed |
| --- | --- | --- |
| Sunlight as the only source | A body of 17 flat parts that covered 0.54 square meters and stood still, with 93% leaf | Main condition |
| Food and strong sunlight | Nearly the same body, with 99% leaf | A group of its own |
| Food alone, or with weak sunlight, and prices from early on | One small part that did not move | Prices start later |
| Food alone, three lineages with the full budget and later prices | One moved, and two became small parts that hardly moved | Food is worth twice as much, 4,000 J an item, and sunlight is raised with it |

## December 26, 2026: trial runs with trained networks of constant cost

One or two networks per setting, not evidence. They set up E42.

| Tried | Outcome | What changed |
| --- | --- | --- |
| Eight gated units, one ready-made token per trial | Kept three lessons over 1,000 trials with scores of 0.84 and 0.93, at 632 operations per trial. Evolved networks used about 5,800 in E37 | The main comparison |
| Linear attention, the same tokens | Full score over 32 trials, and 0.59 and 0.67 over 1,000 | A group of its own |
| Eight gated units on the raw stream | 0.57 after 1,500 batches of training and 0.69 after 3,000, at 3,296 operations per trial | A group of its own, with 3,000 batches |
| Linear attention on the raw stream | Did not learn in 1,500 batches | Left out. This says little about linear attention, since only one way of training was tried |

## December 26, 2026: trial runs with jointed bodies that steer

One or two lineages per setting with a third of the usual budget, not evidence. They set up E41.

| Tried | Outcome | What changed |
| --- | --- | --- |
| Food at the side from the first generation | A clearer use of light in the one pair of runs that compares it. Bodies covered less ground | Used in every group of E41 |
| A sense of joint angle | One lineage gained 2.1 m, another 0.6 m. With the sense removed, these champions did as well | A group of its own |
| Scaled inputs, shifted thresholds, or both, before birth | Motor cells spent less time at the end of their range. Gains on the food were mixed, from -0.4 to 1.5 m | Both together, as a group of its own |

## December 26, 2026: trial runs with a price for growth

One or two lineages per setting, not evidence. They set the prices in E40.

| Tried | Outcome | What changed |
| --- | --- | --- |
| Food worth 100 J, as in the first plan | A body of 6 kg used 2,000 J in 8 s, twenty times the worth of an item, so no gait could pay | An item is worth 2,000 J, and growth costs 200 J for each kilogram |
| The new prices, 30 generations | Bodies that pay for growth weighed 0.4 and 0.8 kg, and those that pay only for running 1.4 and 1.7 kg. The light ones covered as much ground | Settings for E40, with more generations |

## December 26, 2026: trial runs with carrying over

One lineage per setting, not evidence. They set up E39.

| Tried | Outcome | What changed |
| --- | --- | --- |
| Lessons, starting from a population that had evolved recall | Worked at once. The better quarter scored 0.83 in the first generation, and random genes scored 0.09 | Main condition |
| Lessons, starting from a population that had evolved to answer with averages | Slower than random genes. It scored 0.30 after 40 generations | Kept as a control |

## December 26, 2026: trial runs with water and air

One or two lineages per setting, not evidence. They set up E38.

| Tried | Outcome | What changed |
| --- | --- | --- |
| Water, food at different heights | A body of six parts in a row with no limbs, which swims like an eel | Not used yet |
| Thinner media, start at 2 m, food at different heights | Bodies fell and then crawled on the ground | Life ends at landing, and only the ground covered before it counts |
| Leaps from 5 m in media of 20 and 100 | Surprise. In two of three lineages one trunk with one pair of broad, flat limbs evolved. It glides with the muscles off and goes farther with them on | Conditions of E38 |
| Leaps in air at a coarse time step | Some of the distance came from numerical error | Smaller steps, and champions are tested at half the step |

## December 26, 2026: trial runs with three lessons and fast connections

Two lineages per setting, 80 generations, not evidence. They set the price in E37.

| Tried | Outcome | What changed |
| --- | --- | --- |
| Networks of areas with fast connections, almost no price | Kept three lessons for 1,000 trials with scores of 0.86 to 0.99, at 8,000 to 11,000 operations per event | A price on operations |
| The same with a price that starts at 40% of the run | Scores of 0.95 and higher in four of five, at 3,700 to 8,600 operations. One lineage learned but lost its lessons after 320 trials | Settings for E37, with more generations |
| No fast connections | Nothing learned | Comparison |

## December 26, 2026: attention and sources of energy

- **Worked.** Attention evolved in all 32 lineages with connections that change within seconds, and in none of 24 without them (E35). In form it is the linear kind.
- **Mostly failed.** Competition among cells, with room for more of them, rarely led to the stronger form that transformers use. One lineage of 16 came close (E35).
- **Worked.** One world split into specialists for plants and for rich patches in 8 of 10 worlds, when being good at one source cost ability on the others (E34).
- **Fault.** The first reading of E34 also reported specialists for sunlight. They were young foragers that had not eaten yet. The fault showed in the simulator, where creatures marked as living on sunlight had no leaves. Creatures now count only after they have earned some energy, and E34 runs again.
- **Next in E34.** The founders were trained foragers that never stop moving, which leaves cannot pay for. Two groups are added, one with half of the founders untrained and one that also gets twice the sunlight. In four trial worlds of the second kind, most creatures lived on sunlight and hardly moved.
- **Surprise.** Hunters evolved in 3 of 10 worlds where plants were the only supply (E34).

## December 26, 2026: trial runs with attention

One or two lineages per setting, not evidence. They set the loads and the price in E35.

| Tried | Outcome | What changed |
| --- | --- | --- |
| Bare neurons, gating, or competition | Every answer was the average of all contents. Changing one event moved all answers alike | Kept as comparisons |
| Fast connections | Within 60 generations each answer followed the matching event and hardly any other | Main condition |
| Competition added to fast connections, areas of equal size | No better | Room for four times as many cells |
| A price that made the larger area cost more than it could gain | Never used | Lower price |

## December 26, 2026: trial runs with jointed bodies

One to four lineages per setting, not evidence. The bodies grow from one kind of part.

| Tried | Outcome | What changed |
| --- | --- | --- |
| Brain cells alone drive the joints | Bodies barely moved after 80 generations | Muscles get a beat of their own, which the brain can change |
| A beat in the muscles, with random phases | Walking within 30 generations. Fast gaits lost their speed with finer time steps | The physics was checked |
| Feet on the ground | Fault. For one time step a resting foot could grip with far more than its friction, and evolution used it | Each step is solved again until every foot stays within its friction. Gaits now agree from 4 to 80 steps |
| Pressure and touch read at the last moment of each brain step | Fault. Some gaits depended on the time step through what the feet felt | Receptors now feel the mean load over a step |
| Muscles with full force at any speed | Limbs overshot | Force falls as a muscle shortens faster |

## December 26, 2026: center-surround wiring

- **Worked.** Center-surround wiring evolved in 18 of 20 lineages when activity and long wires both cost energy, and in none of 20 without selection (E33).
- **Surprise.** Neither price alone was enough. A price on activity gave a scattered pattern that worked as well, and a price on wires gave single wires (E33).
- **Mixed.** Few cells alone led to the pattern in 7 of 20, less reliably than published networks suggest (E33).

## December 26, 2026: trial runs with several sources of energy

One or two worlds per setting, not evidence. They set the supplies in E34.

| Tried | Outcome | What changed |
| --- | --- | --- |
| Random foragers with equal organs | Failed. All starved, and new arrivals kept the world alive | Start from evolved foragers with varied organs |
| Weak sunlight | Nobody lived on it | More light. In one world more than half of the creatures then lived on it and hardly moved |
| A trade-off that favors specialists | Two or three kinds of specialists live side by side | Main condition |
| A trade-off that favors a bit of everything | Most creatures lived on mixed food | Comparison |
| Plants as the only supply | Surprise. A second kind evolved that lived on other creatures | Kept, and different diets are counted as an effective number |

## December 26, 2026: trial runs with center-surround wiring

Two lineages per setting, not evidence. They set the prices and the definition of the pattern in E33.

| Tried | Outcome | What changed |
| --- | --- | --- |
| No limits, or dim light alone | No pattern. Very different wirings do equally well | Kept as controls |
| A price on activity alone | Neighbors are subtracted, but the wiring is scattered and not round | Kept, to separate the two costs |
| A price on wires alone | Each cell keeps a single wire | Kept, to separate the two costs |
| Both prices | A round center with an opposed ring in most runs | Main condition |
| Few cells and no price | A wide center with an opposed ring | Added as a comparison |
| 200 generations | Some lineages were still improving | 2,000 generations |

## December 26, 2026: trial runs with long lives

One or two seeds each, not evidence. They set up E32. Choices are tasted only in the first trials, and the lesson has to last for the rest of life.

| Tried | Outcome | What changed |
| --- | --- | --- |
| Brains with one meaning (2 runs) | One brain of 8 cells kept its lesson over 3,200 trials without a loss. The other fell from 0.90 to 0.50 | Tests go to 1,000 trials |
| Brains with three meanings (2 runs, 80 generations) | Poor, with scores of 0.10 and 0.28 | 160 generations in E32 |
| Transformer that looks back over its whole life | Learns one and three meanings, and keeps them over 1,000 trials | None |
| Transformer that sees only the last 8 trials (2 runs) | Surprise. It kept one meaning for hundreds of trials by copying its own past choices. It had not learned three | Three times as much training |

## December 23, 2026: the first neurons

- **Worked.** Cells with a long process evolved in six of ten lineages, step by step, as their bodies became longer (E31). They gathered 9 to 22 items per life, and almost nothing when the process was cut.
- **Failed, as a control should.** In bodies that were long from the start, no lineage of ten grew one (E31). The same cells were just as useful there when given at the start. The history of the body decides whether they can evolve.
- **Worked.** Changeable synapses finally had something to do. With three meanings to learn, brains that had them scored 0.38, and fixed brains 0.07 (E30).
- **Close call.** Brains beat bodies without neurons on three meanings by 0.13, with an interval that starts at zero (E30).
- **Not reached.** No lineage kept all three meanings. The best kept about two (E30).

## December 23, 2026: trial runs on the first neurons

One or two seeds each, not evidence. They set up E31.

| Tried | Outcome | What changed |
| --- | --- | --- |
| A process that can grow by small steps, in a body that is long from the start (2 runs) | Failed. Length stayed at zero. No signal reaches the back, so there is nothing to improve | The body starts short and becomes longer over generations |
| The same in a body that becomes longer (2 runs) | Worked in 1 of 2. The process kept pace with the body up to its full length. That creature gathered 12.4 items, and 0.3 with the process cut | Hypothesis of E31 |
| No process, in a body that becomes longer (1 run) | Better than expected, with 5.0 items. Bodies that lengthen slowly keep some use of diffusion | Main comparison of E31 |

## December 23, 2026: trial runs with three meanings

One to two seeds each, not evidence. They set up E30.

| Tried | Outcome | What changed |
| --- | --- | --- |
| Three meanings from the first generation (3 runs, 100 generations) | Mostly failed. One brain with changeable synapses reached 0.12, and the others stayed near zero | Lineages meet one meaning first, then two, then three |
| Meanings drawn at random in every life | Lucky draws hid the first signs of learning | Each genome lives twice, with opposite meanings |
| One, then two, then three meanings (4 runs, 140 generations) | Worked in part. Two brains with changeable synapses scored 0.73 and 0.26, a fixed brain 0.16, and a body without neurons 0.12 | Settings for E30 |

## December 23, 2026: bodies without neurons, moved memories, and chosen sensors

- **Surprise.** A sheet of eight cells with three substances learned what a cue means, in every lineage, and did so earlier in evolution than brains did (E28, E29). At finer time steps half of the first learners failed. With steps that vary during evolution, nine of ten held.
- **Worked.** Neurons paid for themselves once a signal had to cross three rows of cells: 11.3 items against 0.9 (E27).
- **Failed.** Neurons never arose. Lineages that could switch on a whole brain at once did not keep it (E27).
- **Worked.** Synapses that were moved to another brain took the learned meaning with them after a silence of 8 s (E25). Right after learning, the difference from activity is just short of clear.
- **Worked.** Bodies steered in 3D by light and, for the first time, by heat, with sensors that their genes chose and placed (E26).
- **Not settled.** Genes kept the useful sense in 13 of 16 lineages, but also kept the useless one in 8 of 16 (E26).
- **Flaw found.** Some learners alternate between a guess and a correct choice. A memory score taken on one fixed trial misreads them, so that comparison in E29 should not be used.
- **Too easy.** One good trial is all there is to learn in the choice task. More cues are needed before it can show what a larger brain adds.

## December 23, 2026: moving food, shaped bodies, and missing parts

- **Worked.** Creatures migrate with their food when it moves at 0.4 units per second, with no reward for migration (E21).
- **Worked.** A 3D body gained 9.2 m in 8 s by steering to light, and lost it when light was removed (E22). It is the best honest walker so far.
- **Failed.** Food that moves in patches, or goes around in 100 s, was more than evolution could follow (E21).
- **Failed.** Shape genes gave no clear advantage in 80 generations (E22).
- **Humbling.** Eleven parts of the brain were removed one at a time, and none was missed (E23, E24). For tasks this small, brains without interneurons, waste, gap junctions, or a gate on learning do as well. The tasks have to become harder before such details can matter.
- **Also noted.** Two bodies still exploited the coarser time steps of evolution. The finer test step exposed them.

## December 23, 2026: control before neurons, and sensors with a price

A question was added to the plan: how much can a body do before it has neurons? Every earlier creature started with a nervous system, so nothing here had shown what neurons add.

**Trial runs** (one to three seeds each, not evidence):

| Tried | Outcome | What changed |
| --- | --- | --- |
| A sheet of cells without neurons, with receptors at the front and effectors at the back | Failed. Nothing steered, because the two sides mixed before the signal arrived | Effectors can sit beside the receptors, one row away, or three |
| The same with receptors beside effectors | Surprise. It gathered 9 to 12 items per life by light, about as many as the best brains so far | E27 has groups without neurons at every distance |
| Fast diffusion with steps of 0.05 s | Not reliable. One champion lost most of its food at a finer step | Diffusion is slower, and evolution alternates between two steps |
| One gene that builds a whole random brain at once | Failed. No lineage kept it | The gene also sets how strongly neurons act, so they can start weak |
| Sensors in 3D that genes choose and place, with a low price for each | Worked in part. Two bodies gained 2.8 and 4.1 m by light, more than any earlier honest walker, and kept some sensors that their world never used | At three times the price a useless pair still stayed in one body, so E26 uses five times |

## December 23, 2026: memory, rates of change, and energy

Four experiments on the new questions were recorded.

- **Worked.** Learning evolved in 68 of the 76 lineages that could gain from it across E17, E18, and E19, and it evolved with no lasting store at all in eight of ten.
- **Worked.** The rate of change decides who adapts. Genes followed change every 3 generations, and learning took over when change came in each life (E19).
- **Surprise.** Holding a cue for 4 s took no evolution. Some random brains can do it (E18).
- **Failed.** Evolved brains used about five times more operations per life than a small transformer and scored lower (E20). Most of the cost is updating cells on every time step, whether or not anything happens.
- **Not settled.** Whether synapses matter more than activity when every store is available (E17). E25 asks again with transplants, which is a cleaner test than erasure.

## December 23, 2026: new goals

Two questions now direct the work: which principles hold, and whether networks like these can learn with much less energy than current transformers. Others follow from them: when memory starts in evolution and what stores it, what changes when the world itself changes at different rates, which types of behavior appear, and what genes gain by shaping the body along with the brain. The plan was revised for these goals.

**Trial runs for the memory experiments** (one or two seeds each, not evidence):

| Tried | Outcome | What changed |
| --- | --- | --- |
| Swap of meanings at half life, as in E04, E09, and E14 | Some lineages switched at that moment without being told, and after a long silence they chose the wrong cue on almost every trial | The swap now comes at a random time. Two of ten plastic champions of E14 had used the schedule, and its page says so |
| Silent periods of 8 s from the first generation (2 lineages) | Failed. Nothing learned | Silent periods begin after 40 generations. All four lineages tried that way learned |
| Small transformers on the choice task | A network with 356 numbers reached the best possible score when each trial came as one token, and one with 752 did so from the sensor stream | Both are in E20 |
| Operations of the E14 champions | About 900,000 per life, mostly for updating cells on every time step. The small stream transformer needs 177,000 | E20 adds brains that evolve with coarser steps |

**Trial runs for moving food and shaped bodies** (one or two seeds each):

| Tried | Outcome | What changed |
| --- | --- | --- |
| A food zone in a small world that wraps around | Failed. Blind creatures circled the world in a straight line and met the food often enough | The world is 100 units wide, so crossing barren ground costs more than most creatures can store |
| Naming behavior by the turn toward food | One name was wrong. Some lineages swim backward and turn away from food until it lies behind them | The rule now follows the direction of travel, and the share of backward swimmers is recorded |
| Sixteen genes that shape the 3D body (1 seed) | Works. The champion had longer swings and stronger muscles, and its brain did poorly in the standard body | E22 |

E16 was recorded. In 3D, with varied time steps, mirrored growth gained 0.56 m more ground on the light than plain growth. The effect is real but small, and far below the gains that the time step had produced in E13.

## December 23, 2026: evolution found the time step

The best 3D bodies were not walking. Their motor cells changed sign on every 0.02 s step of the brain, a 25 Hz shiver, and the friction model turned the shiver into travel. Running the same genomes with steps of 0.005 s removed almost all of the gain. A shiver whose rate is set by the step is a property of the simulator, not of the creature.

- **Set aside:** E03, E08, E10, and E13. Their verdicts should not be used. E05 is also set aside, because its ancestors were blind.
- **Checked and kept:** E02, E04, E11, and E14. Champions perform about the same at steps of 0.05, 0.025, and 0.01 s.
- **What held up in 3D:** a few slow walkers with large strides, two of which steer to light (E13, seeds 3 and 8).
- **What changed:** `scripts/steps.mjs` runs any stored champion at finer steps, and the simulator page lets you change the step and watch the cheats stop. E16 repeats the 3D comparison with steps that vary between worlds, so that no single step can be exploited. Four pilot lineages walked 3 to 4 m at a step of 0.0025 s and gained 1 to 2 m on the light, a modest result compared with the cheats.

The entry below was written before this check. Its statements about steering in 3D no longer stand.

## December 23, 2026: first fifteen experiments

**What worked**

- Mirrored growth was the largest single improvement. All ten lineages used light to forage (E11), and it raised steering in 3D (E13) and the share of lineages that learn (E14).
- Learning within a lifetime evolved, in synapses and in ongoing activity (E04, E14).
- Competition alone improved foraging, with no stated objective (E07).
- A one-line energy balance predicted population size (E06).

**What failed**

- Plain grown brains foraged blind, and listed wiring beat them (E02).
- E05 could not answer its question, because its ancestors were blind.
- Mirrored growth gave no clear advantage in open-ended competition (E15).
- Relearning a new sense stayed far below the original level after 30 generations, and freeing the sensitivities did not help (E12).
- Two pairs of cues were rarely learned with plain growth (E09).
- Training at even angles left most bodies unable to steer (E10).
- The prediction that an early energy price silences bodies was wrong, although late pricing gave longer walks (E03).

**Next**

- Repeat E09 with mirrored growth, and E15 with scarcer food and longer runs. Both fit the current size limit.
- Test whether mirroring evolves when it has to compete with plain growth.
- The larger runs in the plan wait for approval.

## December 23, 2026: blind foragers, and mirrored growth

E02 passed its test and still showed a problem. Grown brains beat shuffled ones, but removing their light receptors cost them nothing. They had shrunk to a few synapses that kept them moving, and they met food by accident. Brains with every connection listed used about four times the energy and gathered about three times the food.

The same fault undermines E05. Its ancestors were meant to be light foragers and were blind wanderers, so its result says little about retuning a sense.

| Tried in pilots | Outcome | What changed |
| --- | --- | --- |
| Energy price from halfway in the flat world (4 seeds) | Worked in part. Two of four lineages used light | Not adopted alone |
| Scarcer food, so that wandering pays less (4 seeds, early and late price) | Worked in part. Three of eight lineages used light | Not adopted |
| Mirrored growth: both halves of the body grow alike, and connections across the midline have their own rule (8 seeds) | Worked in 7 of 8. Those lineages gathered 7 to 14 items and fell to about 1 or fewer without light | E11 tests each part of the change |
| Mirrored growth in the 3D body (4 seeds) | Worked in 3 of 4. Those bodies gained 10 to 13 m on the light in 8 s, and moved away from it on average when light was removed | E13 |
| Mirrored growth in the choice world (4 runs) | Learning evolved in all four within 50 generations, with fixed synapses in one of them | E14 |

## December 23, 2026: a numerical failure in the first CI run

The first CI run stopped in E07. In one of twelve seeds, evolution found brains with many strong gap junctions, and the explicit update for that term overshot and grew without limit. The update now moves each cell toward a weighted mean, which cannot overshoot at any time step. A test covers the case, the NumPy check was changed separately, and every experiment that uses the brain runs again. Results from the stopped run were discarded.

## December 23, 2026: pilot runs before the first recorded experiments

Pilots used one to four seeds each and different random streams from the recorded experiments. They set defaults and are not evidence.

| Tried | Outcome | What changed |
| --- | --- | --- |
| Full energy price from the first generation in the 3D world (4 seeds) | Failed. Every lineage shrank to 4 to 9 synapses and stood still, because silence costs least | Price now starts late in 3D. E03 tests whether timing is the cause |
| Late price with food in any direction (4 seeds) | Failed. A blind walker gains nothing on average when food can be behind it, so walking was not rewarded | Food starts nearly straight ahead, and the angle widens over generations |
| No price with food nearly ahead (2 seeds, 2 settings each) | Worked in part. Bodies walked up to 14 m in 8 s. They walked as far with every sense cut, so the rhythm is internal | E08 tests steering separately from walking |
| Wider angles after walking evolved (4 seeds) | Failed. Three of four lineages gained as much ground without light as with it, and one gained slightly less | Kept as the E08 hypothesis on sight |
| Four fixed angles, two on each side, after 25 generations of walking (4 runs) | Worked in 1 of 4. One lineage gained ground at every angle with sight, and lost ground on one side without it. A blind walker with food ahead earns about 80% of the gain, so E08 gives sight little value | E10 |
| Learning in the flat world with two kinds of items (4 runs) | Failed. After 150 generations creatures avoided everything | The choice world, which removes navigation from the learning problem |
| Choice world with a fixed, high mutation rate (12 runs) | Failed in nearly all runs. A learner appeared in one lineage, never spread, and was lost | Each child draws its own mutation rate, from 1% to 30% of genes |
| Learning rate of 0.5 at birth (4 runs) | Mostly failed. One learner evolved, and it kept most of its score with plasticity off (0.40 against 0.30) | Starting rate raised to 4 |
| The same with the higher rate (8 runs) | Worked in 4 of 8. Scores of 0.27 to 0.33 fell to zero with plasticity off or taste scrambled | Settings for E04 |
| Fixed synapses in the choice world (4 runs) | Surprise. One lineage learned and reversed its choice with no synaptic change (0.39) | E04 keeps fixed lineages as a full condition, and E09 raises the memory load |
| Genome that lists every connection (1 seed each) | Foraged better than grown wiring (6.5 against 4.1 items) in one pair of runs | E02 compares them with 8 seeds |
