# Game loop v2 — "the dinosaurs ask, he works it out"

Written December 2026 after the owner's second round of feedback. This is the direction for
the core loop. Where it disagrees with `design.md`, this file wins. What is built and what
is not is in [state.md](state.md); the work itself is in the issue tracker (see
[roadmap.md](roadmap.md)).

## Why change it

The owner, about his nephew:

> I really do like that the game design is safe for a 3 year old. If he does not understand
> what he needs to do, nothing really goes wrong. […] I'm worried you underestimate his
> ability to find links and solutions a bit. And as a result this game loop could get boring
> quickly. 3 year olds are really good in following rules they have seen before in real
> life. For example now you can just pour food on the ground and the dino finds the correct
> one themselves. He has seen that the right food goes in the right feeder of the right
> pets. That is something he understands and thus can apply.

Version 1 was built so that nothing could be done wrong, and ended up with nothing to
*work out*: every button made every dinosaur happy. Safe, and boring after a day.

## The five rules of v2

1. **A dinosaur asks, with a picture. He works out what it means and does it for *that*
   dinosaur.** That small "aha" is the game. Everything else is a toy.
2. **Every task is a rule he knows from real life.** Hungry → its own food. Muddy → a wash.
   Poop → clean it up. Droopy plant → water. Bump → plaster. Tired → bed. Cross → make up.
   We do not invent game logic he has to be taught; we borrow logic he is proud to know.
3. **Still nothing can go wrong.** A wrong try is a funny "no" that shows the answer. A task
   nobody does sorts itself out after a while (without a reward). Nothing gets worse, ever.
4. **Never more than two things asked at once**, and quiet stretches in between. One thing
   at a time while he has a single dinosaur. If he wants something to do there is always one
   within half a minute; if he just wants to throw the ball, nobody nags.
5. **New things arrive one at a time, at the moment they make sense.** What play needs comes
   early and free. What is special — a new dinosaur above all — is earned by caring.

## Wishes

A *wish* is one dinosaur wanting one thing: a thought bubble that stays over its head, and
the animal acts it out (rubs its tummy, yawns, scratches a muddy flank).

| Wish | The picture | What he does | If he does nothing |
| --- | --- | --- | --- |
| hungry | its food | takes that food and gives it to *that* dinosaur | it finds a snack by itself |
| cuddle | a hand stroking a happy head (a heart was read as "love", not as "stroke me") | strokes it (park or close-up) | it nuzzles a friend |
| play | ball / stick / bubbles | gives it that toy | it plays alone |
| sleepy | a moon | makes it night; its star comes **in the morning**, when it wakes up (#62) | everybody dozes off at dusk |
| teeth (sometimes, after a meal he gave) | a toothbrush; the close-up button beckons with one | close-up, the toothbrush, rubs | the bubble goes (it peeks) |
| trick (now and then, once tricks have been seen) | the trick's picture (paw, sitting dino, round arrow, a mouth with sound waves); the close-up button beckons with it | close-up, that picture (or its gesture) | ends after its time like any wish |
| sore (bump, sniffles) | plaster / syrup | close-up, the right remedy | gone after a few minutes |
| cross (squabble) | storm clouds over two of them, a snack between them | touches one of them, or (cleverer, a star) gives the other one a snack too | they make up alone, one eats it |
| muddy (after a roll in a rain puddle or its own mud) | a sponge | close-up: the sponge from the tray, every touch scrubs a patch off; clean = a star (the sponge stays in the close-up once washing has come, #72: on a clean one it only makes bubbles, no star, and goes back by itself after four spots) | the mud dries and drops off (about 3 min) |
| poop | — (it lies there) | taps it: a shovel carries it to the flower row at the back, a flower grows, a star | a dung beetle rolls it away |
| thirsty plant (not one of the things asked, #73) | droopy flowers (a bed, or the poop-flower row; on a phone only a bed) and a watering can beside them (#52) | taps the can, or the flowers: they stand up, a star | after 1½ min a shower comes and waters them (no star) |
| outfit | a hat, glasses or neck piece it is not wearing | dresses it in exactly that piece | it forgets |
| favourite place | its favourite thing (the pond, the tall tree …) | puts that decoration in the park | it forgets |

The director (`src/dino/wishes.js`; built for hungry, cuddle, play, sleepy, outfit, favourite place and wash — how it works in code: `architecture.md`, "Wishes and giving"):

- at most **1 wish while there is one dinosaur, 2 from then on** (a squabble, an ouch, a
  pile of poop or drooping flowers counts as one);
- the next wish comes 15–35 s after the last one ended; the first one of a session after
  about 8 s (2½ s in a brand-new game, and 6–10 s between the three first wishes);
- a wish lasts about 90 s, then the dinosaur helps itself: no star, no sad face;
- the youngest dinosaur asks most often (babies need more care; it is also how the next egg
  is earned);
- only kinds he has met are used, and a new kind is introduced alone (see the schedule).

**Giving.** One verb for everything in the tray: *take it, give it to somebody.* A tap on a
picture puts the thing "in his hand" (it hovers big above the tray, everybody who wants it
looks up); a tap on a dinosaur gives it to that one. Dragging the picture onto a dinosaur
does the same in one move. A tap on the ground puts it on the ground like before. Held for
six seconds without a second tap, it drops in front: never stuck.

- Right thing, right dinosaur: it is delighted, the wish is done, **a star and growth for
  that dinosaur**.
- Wrong food: sniff, head shake, and its bubble shows what it does eat. The food stays on
  the ground for whoever likes it.
- Food on the ground still gets eaten by whoever is hungry and likes it. That fills the
  tummy but earns no star: the star is for working out who gets what.
- Food that was refused stays where it is for a few seconds and **can be picked up again**
  (a touch puts it back in his hand), so a wrong try is followed by a second try, not by the
  game solving it for him.
- Toys are not held: a toy lands in the park at once (with the dinosaur that asked for it, if
  one did). What he works out there is *which* toy.

**Said out loud.** The owner: two taps are fine "as long as you introduce it correctly with
the right visual feedback, or maybe spoken text". So the voice says *"Who is it for?"* the
first three times he takes a food, *"<name> likes that!"* when a hungry wish is answered and
*"<name> does not eat that."* at a refusal. The pictures still carry everything with the
sound off.

**Poop** (owner: "yes I like it please add. The family is fine with it"). 22–45 s after a
meal a dinosaur may sit down and leave a pile (never at night, never more than two, never
before his fourth wish). It counts as one of the things being asked. A tap is the whole
job: the shovel flies it to the flower row, a flower pops up (the row is his record, 14
at most, saved) and a star. The others sniff it and shake their heads. Nobody is ever dirty
or sad about it; after 2½ minutes a dung beetle rolls it away. A switch for grown-ups.

**The empty bowl** (built, then removed, #81). Once he had fed a species right three times
by hand, its hungry bubble showed an empty bowl instead of the food: now he had to *know* that
a T. rex eats meat. The owner, playing an old save, could not read the bowl himself (its three
"empty" lines read as steam: hot soup, which the game does not have). Decision: a hungry
dinosaur always shows its food, like every other wish; knowing what it eats is learned from
the pictures, not tested. The old `save.know` counter is no longer kept (old saves and links
with it still open).

## Rewards: three currencies, three meanings

One star meter paying for everything made a new dinosaur feel like any other present.

| What | Earned by | Feels like |
| --- | --- | --- |
| **Growing** (per dinosaur) | caring for *that* dinosaur: its wishes, playing with it | "I made it big" |
| **A new egg** | the youngest dinosaur growing from baby to kid | "my baby is big, now there is room for a new one" |
| **Its favourite thing** | a dinosaur becoming adult: the decoration that species loves | "it is grown up and gets its own place" |
| **Stars → gift boxes** | everything else: wishes, finds with the binoculars, making peace, free play (slowly) | pocket money: hats, toys, decorations, places |

So the chain of dinosaurs is: hatch → care → it grows → a nest arrives beside the proud
dinosaur → pick an egg → a new baby to care for. One baby at a time.

**Favourite things** (built, issue #12; owner: "it might be nice if specific dinos want
specific features in the environment, e.g. one that likes a water pool where they can fish
or bathe", and: ideas that "give more personality to them and something to watch even if he
decides not to press anything"). The second growth step pays too: right after the
growing-up show a **big blue present** lands beside the new grown-up, and in it is the thing
its species loves. It is an ordinary decoration from then on (in the place tray, movable,
can be tidied away), except that it always stands *inside* the park, where the dinosaurs
can reach it.

| Species | Its thing | What it does there |
| --- | --- | --- |
| Spinosaurus | pond | wades in, a fish jumps, it catches and eats it |
| Brachiosaurus | tall tree | eats the leaves at its own height: the baby the lowest, the grown-up the top |
| Triceratops | fern patch | nose in, a rummage, three mouthfuls |
| Stegosaurus | sunny rock | lies on it and basks, stretches, hops off |
| Ankylosaurus | mud puddle | wallows from side to side, shakes itself |
| T. rex | roar rock | jumps on, roars, an echo answers |
| Velociraptor | tall grass | hides, peeks, pounces out (at a friend if one is near) |
| Parasaurolophus | hollow log | toots into one end, the notes come out of the other |

- **Any size uses it.** The thing is earned by the first grown-up of a species, but a baby
  of that species (there is one dinosaur per species, so: the same animal in an old park,
  or after a transfer) uses it just the same.
- **Something to watch, nothing to do.** About once a minute at most, never while it has a
  wish, an ouch or a squabble, a dinosaur walks to its thing by itself. No star for it: the
  act is the reward (a star would make it a machine). A tap on a dinosaur that is busy there
  gives a heart and lets it finish. The others only come and sniff, like at any decoration.
- **Putting the thing in the park calls its dinosaur**: it comes within a few seconds. So
  the present, and the place tray, show at once what the thing is for.
- **The wish.** With the thing tidied away its dinosaur now and then wishes for it (the
  picture of the thing; about one wish in five, never two such wishes in a row); putting it
  back is the wish done. Only once the place tray is open.
- **One present at a time.** A favourite thing waits for a gift box or a nest that already
  stands in the park. The one that just grew up goes first; a nest that is due goes before
  things owed from earlier. A park from before this existed is paid its grown-ups' things
  one at a time, with a pause of ¾ minute after each, so every thing gets its moment.
- **The pond** was a gift-box decoration before. It no longer is (favourite things are
  their own currency: 24 things are left in the boxes; the dinosaurs' binoculars come with his own, #48). A park that already has the pond
  keeps it; a Spinosaurus that grows up there gets no second one, it simply uses it.
- Nothing is ever broken by it, the leaves and ferns stay. The Ankylosaurus does come out of
  its mud puddle muddy (as everybody does from a rain puddle, #9): happy, and washed with the
  sponge or dry and clean again in three minutes.

**Pace** (owner, December 2026: "10–15 minutes is long for a play session, I rather think
0–5"; "maybe the 2nd you get slightly faster and 3rd slower and the 4th even slower …
because the interaction between two is nice and if you have to wait too long for it he
might quit before seeing it"). So:

- a session is **three to five minutes** and must hold at least one event (a gift box, a
  button, a growth, an egg);
- growth points count ×1.5 for the first baby, ×0.8 for the second, ×0.6 for the third and
  ×0.5 from the fourth on (`BABY_RATE`, only while it is a baby): the second dinosaur should
  hatch in the **second or third short session**, later ones take a few sessions each;
- gift boxes cost 3, 5, 7, 9 … stars (`STAR_STEPS`): the first one (binoculars) in the
  first session.

**Measured** (`node tools/pace.mjs 30 2`, 15 December 2026, on the merged game: park cap (#5),
rain, mud and watering (#9, #10), catch, teeth and tricks (#44–#46), fetch (#50). The bot now
also answers toothbrush and trick wishes in the close-up, washes, waters, scoops and treats
ouches, each with the same chance and delay as any wish; two runs per child; minutes of play,
so "session 2" starts at minute 4 or 5):

| | keen (answers every wish) | casual (half, slowly) | ignoring (never) |
| --- | --- | --- | --- |
| first gift box (binoculars) | 0.6–0.7 | 2.2 | 1.5–1.8 |
| second dinosaur | 2.6–2.7 | 4.9–5.4 | 4.0–4.7 |
| third dinosaur | 8.9–9.0 | 16.5–16.7 | 14.7–16.4 |
| fourth dinosaur | 18.6–19.4 | 27.3 – later | 29.5 – later |
| gift boxes in 30 min | 9 | 6–7 | 5–6 |
| longest stretch with nothing new | 4.6–5.2 | 4.7–6.2 | 5.9–6.2 |

The keen child is where it was. The casual child got slower than in the measurement before
(same day, on the #9/#10 branch alone: first gift box 1.1–1.5, second dinosaur 2.7–2.8, third
10.3–13.2). Not yet explained; the likely cause is that the merged game asks for more kinds
of things (a toothbrush often right after a meal, a trick, a wash, flowers, piles) and a wish
the casual child lets run out holds one of the two "asked" places for its whole life. Two
runs per child, so partly noise. Still inside the targets (second dinosaur in the second
session, something new within about six minutes), but the casual child's margin is gone.
How often the toothbrush is asked for is one of the owner's questions in #57.

**Re-measured** 16 December 2026 for #62/#64/#75 (the sleepy star paid in the morning, time
standing still after a minute without a touch, change-overs at the start and every five
minutes; the children now call `game.touched()` whenever they act). Before → after, same day,
two runs each:

| | keen | casual | ignoring |
| --- | --- | --- | --- |
| first gift box | 0.58–0.59 → 0.57 | 1.07–1.34 → 1.09–1.37 | 1.49–1.56 → 1.35–1.97 |
| second dinosaur | 2.3–2.4 → 2.4 | 4.1–4.2 → 2.7–2.8 | 3.2–4.7 → 3.8–4.6 |
| third dinosaur | 8.8–9.2 → 7.7–8.8 | 11.3–16.2 → 9.5–12.3 | 12.5 → 12.2–13.3 |
| fourth dinosaur | 18.9–20.1 → 17.8–18.4 | 21.1 – later → 23.4–24.7 | 23.7–29.0 → 24.6–25.6 |
| gift boxes in 30 min | 9 → 9–10 | 6–7 → 7 | 6 → 6 |
| longest stretch with nothing new | 4.4–5.1 → 4.9–5.5 | 4.7–7.8 → 4.7–6.6 | 4.8–5.5 → 6.7–6.9 |
| seconds time stood still | – → 0 | – → 0 | – → 0 |

Within the noise of two runs: for a child who plays nothing changed (time never stood still for
any of the three; the ignoring child taps every 4–8 s). The ignoring child's longest quiet
stretch came out longer in both runs (6.7–6.9 minutes, mid-game); worth watching in the next
measurement, it may be noise.

**Re-measured after the review**, same day, now in sessions of five minutes (`SESSION=5`, each
opening with its change-over), two runs each; before = the branch before the review fixes
(whole-park change-overs, no "came home" hold), after = one-dinosaur change-overs, the 90 s
hold, growing up before the nest, the hatch that waits for a touch:

| tablet (park of 4) | keen | casual | ignoring |
| --- | --- | --- | --- |
| second dinosaur | 2.9–3.0 → 2.5–2.6 | 2.9–4.4 → 2.8–4.5 | 4.0–4.2 → 4.2–4.8 |
| third dinosaur | 11.0–13.1 → 8.9–9.6 | 11.8–14.5 → 9.8–11.2 | 11.2–14.6 → 14.7–14.8 |
| fourth dinosaur | 23.9–24.4 → 19.6–20.4 | 24.1–26.6 → 22.3–27.2 | 22.9–25.8 → 26.1–28.1 |
| longest stretch with nothing new | 3.7–4.3 → 4.1–4.8 | 4.6–5.2 → 4.7–5.1 | 6.4–6.6 → 4.8–7.0 |

| phone (park of 3, `ROOM=3`) | keen | casual | ignoring |
| --- | --- | --- | --- |
| fourth dinosaur (park full) | 18.5–21.4 → 17.1–18.0 | 20.2 → 24.6 – later | 26.1–28.1 → 27.0 – later |
| hellos / goodbyes at the gate in 30 min | 3–5 / 4–5 → 4–5 / 5–7 | 2–3 / 2–4 → 0–2 / 0–3 | 1 / 1–2 → 0 / 0–1 |

Within the noise of two runs. Time never stood still for any child. A family stays at most
the park's size for the first 20 minutes or so, so session change-overs only start to move
dinosaurs late in these runs; the parade the review found (a complete family of 8) is outside
them (a smoke step and the review's script cover it: one hello and one goodbye now).
**Watering no longer counts as asked (#73), measured 16 December 2026** (`node tools/pace.mjs
30 2`, before and after, same machine, busy with other runs; two runs per child):

| | keen before → after | casual before → after | ignoring before → after |
| --- | --- | --- | --- |
| second dinosaur | 2.2–2.4 → 2.5–2.8 | 2.7–2.9 → 2.7–3.6 | 4.1–5.3 → 4.0–5.0 |
| third dinosaur | 9.0–9.9 → 10.0–11.5 | 11.5–14.0 → 10.9–11.0 | 12.7–16.0 → 11.9–14.6 |
| fourth dinosaur | 19.7–20.3 → 18.4–23.3 | 22.2–27.1 → 22.1–22.7 | 23.7–26.7 → 25.3–27.6 |
| gift boxes in 30 min | 9 → 9 | 6–7 → 7 | 6 → 6 |
| longest stretch with nothing new | 3.7–4.3 → 3.8–4.7 | 5.6–6.4 → 6.3–7.7 | 5.5–6.6 → 5.5–6.9 |

Within the noise of two runs: freeing the "asked" place did not make the game measurably
quicker (the casual child's third and fourth dinosaur came a little sooner and more evenly; the
keen child, who waters at once, is unchanged). So #58's guess that watering cost the keen child
2–4 minutes is not borne out by this bot. With `ROOM=3` (a phone's park) the same: fourth
dinosaur 17.9–28.2 before, 17.6–27.9 after. (The phone's "no thirsty flower row" is not in
these numbers: the bot plays on a desktop-sized page. In the after runs the sponge arriving,
#72, still counted as an event, so their "longest stretch" may be a little flattered; pace.mjs
no longer counts it.)

So: the two dinosaurs meet in the first or second short session; each later baby takes
longer (2 → 6 → 10 minutes for a keen child), as the owner asked. A child who answers wishes
gets something new in every 4-minute stretch; a child who ignores every bubble is never
stuck, but has had one stretch of about six minutes with nothing new (mid-game, between the
fourth and fifth gift box). Re-measure after changing `BABY_RATE`, `STAR_STEPS`, `FREE_STAR`,
xp per act or the wish timing.


**Until everything is unlocked, measured 16 December 2026** (`node tools/pace.mjs 300 1`, two
runs for the keen and casual child, one for the ignoring one; minutes of play in 5-minute
sessions; the owner asked for the number in the README):

| | keen | casual | ignoring |
| --- | --- | --- | --- |
| every species hatched (8) | 78–83 | 107 | 88 |
| every gift unlocked (24) | 109–113 | 161–168 | 220 |
| every dinosaur grown up | 133–146 | 170–180 | 168 |
| 5-minute sessions with nothing new, of 60 | 14–16 | 26–29 | 36 |

Late in the game it gets quiet: once everybody has hatched, a gift box is all that is left
to arrive, and after the 24th the presents are parties. Ideas to make it last longer: #101.

The ball is a park game (#68): after a throw the dinosaur sometimes plays on with it by itself
(a kick, a nose push, a pounce, bouncing it on its nose, a friend joining) and then brings it back
or leaves it. Something to watch, never something to wait for: a new throw (a flick on the ball
while it lies or rolls; not while a small head noses it home) ends the game at once. What it pays:
the player one play star at its first move (36 s cool-down per dinosaur; with a ball wish the
wish pays instead, and the bring-back can then add a free-play star), a friend who joins its
own play star. All of it goes through the park-wide free-play clock below, so throwing again
and again earns no more than other free play (review: 3.5 minutes of nonstop throwing, 6–7
stars, the same as the clock allows).

Free play (tapping, petting, the ball, bubbles) keeps earning a star now and then, so a child
who ignores every bubble still gets presents, but **at most one star per 30 s for the whole
park** (`FREE_STAR`). Before that clock (measured the same day) free play paid as much as
wishes: 12 gift boxes in 30 minutes for a child who never answered a wish, against 11–12 for
a keen one, and five dinosaurs with the bubbles made 14 stars a minute. Answering wishes is
now clearly the quicker way (9 boxes against 6), which is what the loop is for.

## Night and nobody there: what waits

**The night is for sleeping** (#62, owner after his first bedtime on a phone: "even before my
Dino was in his bed we got a star and as a result new eggs; this messed up the sleeping. Maybe
the sleep star should be given after waking up"). The moon answers a sleepy wish, but its star
(and its growth) is paid when that dinosaur wakes up in the morning: the hearts, the cheer and
the star flying to the meter are its "good morning". Nothing that wakes the park happens at
night: no gift box or nest lands, no growing-up show, no hatch. A full meter, a nest that is
due and a dinosaur that has grown enough all wait for the sun, and come one after the other
in the morning: first it wakes and its star flies, then it grows up, then the nest or present
lands (beside it). The moon waits too: during a growing-up show it only yawns. A present already standing in the park sleeps too: it stops sparkling, and a
tap on it only gets a z z z; in the morning it opens.

**Time stands still while nobody plays** (#64, owner: "if I walk away the game keeps moving:
I suddenly have a grown dino and a new egg while I was not there"). After a minute without a
touch (or a shout), the clocks that make progress stop: nobody grows or earns a star, no new
wish, pile, squabble, cold, thirsty flower bed or shower starts, nobody gets hungrier, no
button arrives by the clock, the day does not get later, no change-over, no present or nest
lands, the "he did not choose" wait. The park keeps
living: they wander, sit, nap, visit their favourite things; a wish he left runs out as
usual (so the park gets quieter, not busier). The first touch starts it all again, and
whatever waited (a full meter) comes. A finger that stays down and moves (a long stroke,
rubbing, a drag) is playing too. A wish he completed is paid in full even then. A present's
scene goes on by itself (an egg chosen, a crack) only while he touched in the last 20 s: one
tap on a nest and walking away is not a hatch without him (lead's decision after the
review). A hidden tab already pauses everything. A child who
plays touches far more often than once a minute, so the pace did not change ("Re-measured" under Pace, above).

## When things arrive (the release schedule)

The first minute used to show eleven buttons. Now the bar grows with him. A button appears
with a pop and the pointing hand exactly when its reason is on screen.

| Moment | Arrives | Why then | At the latest |
| --- | --- | --- | --- |
| start | the egg scene, then a park with his baby and the **food** button; after 2½ s the first wish: hungry | one button, one bubble: the picture in the bubble is the picture on the button | at once |
| after the first meal | wish: play → the **toy** button (ball, bubbles) | food and stroking alone get boring fast | 40 s of play |
| after that | wish: stroke me → the **close-up** button; the hand shows the stroking | | 80 s |
| late in the day | wish: sleepy → the **moon** | the first day ends, the first morning starts | 2½ min |
| first gift box (3 stars) | **binoculars** (his favourite): the looking button | early, because he loves them | 4 min |
| second gift box | a hat → the **dress-up** button | | 7 min |
| third gift box | a decoration → the **place** button | | 10 min |
| the baby is a kid | **a nest with eggs**; with the second dinosaur come the **album** and squabbles (the megaphone is gone: #52) | things that need two | |
| after his fourth wish | poop; **thirsty flowers** (a bed or the flower row; on a phone only a bed); with the close-up also **rain showers** (a puddle: mud → a wash; from the first mud on the sponge stays in the close-up, #72) | something new once the basics sit; each comes now and then, never two care tasks over the limit (thirsty flowers do not count, #73) | |
| a dinosaur is grown up | **its favourite thing** (a big present): pond, tall tree, fern patch, sunny rock, mud puddle, roar rock, tall grass, hollow log; it opens the **place** button if that was not there yet | it is grown up and gets its own place | |
| with its decoration | washing (the Ankylosaurus' mud puddle makes it muddy), watering (a flower bed can droop) | the thing brings its task | |
| later gift boxes | more toys, hats, decorations, the other places | | |

**Never stuck** (owner: "the progress path is a bit too linear now. That is dangerous in
case he does not get a step he will be stuck … there should always be multiple points to
guard against this"). Three guards: an intro wish gives up after 40 s and the next one
comes anyway; every button has a latest time on the play clock (`save.playT`, the column on
the right) after which it simply arrives; and stars from free play fill the meter without
any wish. The very first version started with no buttons at all, which was "confusing and
hard to get you need to pet": hence the food button from the first second.

A save that already has progress simply has everything open.

## A park that never gets crowded

He can follow about three to five animals, fewer on a phone. So the park holds **4 on a
phone held sideways and on a tablet (3 on a phone until #94), 5 on a big screen** (`roomFor`); the rest of the family is out in the far meadow
(built, #5).

- The newest baby is in the park (he may send it out himself, #87; the next page load brings it back).
- When there is one too many because of him (a hatch, a call-in), **he chooses who goes**
  (#59, turned round in #87, below); if he does not, the one who has been in longest waves and walks out through
  a gate at the side. In the morning the family changes over by itself; at the start of a
  session and after five minutes of play one comes home and one goes (#75).
- A tap on one that is waving goodbye (or still on its way to the gate) keeps it (#75).
- The album shows who is home; a tap on somebody who is out names it, and the big button with its face
  that then comes into the album's head calls it in (#76; and he chooses who
  goes out).
- Through the binoculars the ones in the meadow can be seen grazing on the far hill.
- Only dinosaurs in the park have wishes, squabbles, bumps and poop.

How it plays (decisions the issue left open, each easy to turn back):

- **Screen size**: shortest side 860+ and longest 1400+ = big screen (5); everything else
  (tablets, and phones, which are held sideways since #84) = 4 (`roomFor`). Phones held 3
  until #94: the owner saw room for one more once upright phones were gone, and four grown-ups
  side by side at 844×390 leave the park as roomy as three did (the park's size does not change). `?room=N` overrides it. Fixed for the
  session once the game has started (review: resizing a window or Split View sent dinosaurs
  out and never brought them back).
- **On load** a park that is too full is trimmed without a walk (the newest baby, then the
  ones that came in last stay; ties: the first dinosaurs he had); one that has room brings in
  whoever has been out longest. Nobody walks at the start of a session.
- **Who leaves by the rule** (when he does not choose, and in the morning; fixed after the review, December 2026: the first version sent the T. rex
  out 0.2 s after he gave it the meat it wished for): the longest-in that is *calm* – no wish,
  no ouch, no food on its way to it, not the chosen one, not busy. Never one under his finger
  or being stroked. After about 8 s with nobody calm, anybody without a wish or an ouch goes
  (it may be eating or bouncing; a bump is healed). Ties go to the newer one, as on load.
  Nobody leaves during a hatch, a gift or a growth, nor for 30 s after (not "It is a
  Velociraptor!" and "Bye bye, Rex!" in one breath), nor in the 3 s after a call-in (so
  "Rex, come home!" is heard). It waves, the gate swings open, it walks out to the
  side; the voice says "Bye bye, Rex! Off to the meadow." The first two times a hand points
  at the album button.
- **He chooses who goes** (#59 as "who stays"; owner on #56: "it can feel gradual and he can
  easily come back. Maybe make him choose which one he keeps once the max is reached". Turned
  round after the owner's play-test, #87: "Pick who leaves is less confusing. Since you pick who
  stays that is more clicks and thus more room for confusion", and "it can also be the baby if he
  does not want him"). Designed as a moment, not a menu (sketches and the three concepts
  compared: the #59 report):
  1. The newcomer gets its moment first: the choosing starts about 6 s after the hatch scene
     (the "nobody leaves" hold of 30 s is down to 24), or about 6 s after the one he called
     home is in (its arrival sets the same 30 s hold: "Rex is home!" first).
  2. Every dinosaur that may go (the `_leaver` rules, but the newest baby too (#87); not the one he just
     called home, not frozen, scripted, growing or asleep, no wish, no ouch, no food on its
     way, not in a squabble) chirps, takes a few steps towards the front, turns to him and
     shows the **meadow bubble** (the sunny hill of the album's out cards; one following his
     finger stays with the finger). While it lasts
     they get no new wishes, squabbles or piles. Until he has chosen two by tapping, the voice asks
     "Who goes out to play?" and the hand taps one (once a session at most; `save.tips.keep`
     counts his taps, a new key in the save; the hand points where the dinosaur is walking to).
  3. **One tap sends one out** (#87): its name is shown, it waves, the ones that stay wave back,
     "Bye bye, Rex! Off to the meadow.", the walk through the gate. One tap, whoever it is
     (the newest baby too: then the eggs wait until it is back, which the next page load, a
     change-over or the album brings). A stroke, a food given to it by hand, a wish or an ouch
     means he wants it: it is not asked any more. Not the close-up: the door may have picked
     that dinosaur, not he. (Before #87 a tap kept one, with hearts and a heart badge, and the
     untapped ones went: one tap fewer than the family is big, and a toddler taps the one he
     likes, which then stayed while the "goodbye" went to one he never touched.)
  4. When only as many bubbles are left as must go (the others were cared for), those go one
     after the other, never in the hold after a reward or while one is still walking in (one
     under his finger waits until he lets go); never the baby by itself.
  5. **He does not have to choose**: 20 s of play (game time, not counting the close-up, the
     album or the grown-ups' panel) after the bubbles came or after the last one went, the longest-in of the ones still asking goes (after the 30 s hold is over; never the baby by itself: the eggs come from raising it).
  - Only in the park by day: a close-up, the album, a present, a reward or growing-up show, the
    night: bubbles and hearts hide, the clock stops, and it all comes back in the park (2 s
    later, before anybody goes).
  - One choosing at a time: a second overflow while one runs (another hatch or call-in) asks
    the newly free ones too (they walk up with a bubble); the kept ones stay kept, and it
    waits out the reward hold before anybody goes.
  - The **morning change-over** stays automatic (he did not cause it): `autoOut` counts the
    ones it brings, and as many go by the old rule without bubbles.
  - Nothing is saved: a reload in the middle trims the park quietly on load, as always.
- **Coming in**: through the same gate, it runs the last bit, cheers, hearts; "Rex is home!"
  **Looking and calling are two things (#76, owner on #56: "let's split this")**: a tap on an out
  card in the album is a looking tap like on every card (its name and a fact, and a chirp from far
  away), the card gets the yellow ring, and a big round button with **its face** pops into the
  album's head, left (far from the X and from the cards), and wiggles; the pointing hand taps it
  **twice in all** (`tips.homeHand`, counted when the hand shows, not when he calls: a child who
  only likes looking at the out cards is not shown it again and again; lead's decision after the
  #76 review). A tap on another card moves it there, or takes it away for
  one who is home. Chosen over dragging the card out of the album (on a phone the album covers the
  park, the card grid scrolls, a smear would drag, and a drag that ends on the sheet is a silent
  fail) and over a card that opens big (a menu in a menu); sketches and the comparison: the #76
  report. A tap on the button: the card turns into an in card, "Rex, come home!", the
  album closes and it comes. **Not at night**: out in the meadow everybody is asleep, and
  the album sleeps too (owner, December 2026: simpler than #54's asleep cards, which showed a
  night sky and z z z and only yawned). At night the album button is gone with the rest of the
  bar (only the sun is left) and an album that is open closes; in the morning it is back. A
  button that is gone, not a dead one: a button that does nothing feels broken to a toddler.
  The cost: no looking at the album (names, facts, photos) at bedtime. One called home just before the moon still comes and goes to bed
  (nobody leaves at night, so the park holds one more until the morning, and then he chooses).
- **The morning change-over**: as many as are out (but not the newest baby, and at most the
  ones that are in) come in, oldest out first, so each morning brings different faces. Not
  more often than once in 90 s of play.
- **Also at the start of a session and after five minutes of play** (#75; owner on #56: a
  child who never uses the moon never got a change-over, so the same ones stayed out; "after N
  minutes and at the start of the game might be wise"). The same change-over, 5 s into a
  session (before the first wish, after the gathering at the front) and again after
  `CHANGE_EVERY` = 5 minutes of play by day; any change-over (the morning too) starts those
  five minutes again. These two swap **one** dinosaur: the one out longest comes home and one
  goes out (lead, after the review: a whole-park swap at every page load was 4 hellos and 4
  goodbyes in the first half minute, close to a nag, and the first thing he saw). The morning
  still swaps as many as it can. A session is a page load, or coming back to the tab after
  half an hour or more away (owner's decision via the lead). Nobody who came home less than
  a minute and a half ago is sent out again, by any change-over. Why five: a session is three to five minutes (owner), so a session
  normally has exactly one, at its start, and only a long one has a second; more often and
  the goodbyes become the thing he watches. Only time that counts as play: not at night, not
  while time stands still, not in a present's scene. The clock's change-over waits for a calm
  park (no choosing, nobody walking, no present on its way, not in the half minute after a
  moment, not under the album or the grown-ups' panel, not when the park is too full anyway).
- **A tap on one waving goodbye keeps it** (#75; owner on #56: "fix it"). It works as long as
  it waves or walks to the gate (not once it is through): it turns round, hops, hearts, its
  name is said (his answer, as with a keep). The park is one too many again, so after a beat
  (about 4 s) the others are asked who goes instead (it is not asked again), or, after a
  morning or a clock change-over, the next longest-in goes by the old rule.
- **The gate** stands on the left, a little behind the middle, and on a screen held upright
  further towards the back so the walk out is in the picture (#55). It is always there (#88:
  popping up at the first one too many, it came "out of nowhere"). The way beyond it is kept
  clear of rocks, bushes, trees, the sights' perches, the turtle and decorations, and ends out of
  sight short of the sea; on a screen held upright it turns towards the side (#89).
- **The meadow through the binoculars**: they graze (head down, chewing) on the long-necks'
  hill, step aside when a long-neck walks by, sleep at night. Each counts as a medium find:
  it waves and hops, the banner shows its name, the voice says "There is Rex, in the
  meadow!", and a find pays a star (like every sight: not while the glass drifts by itself,
  at most once in 3 minutes per dinosaur; no growth). The drift tour shows them too. They are
  not in `save.found` (that list is for the 14 sights).

## One-on-one (Nintendogs)

The close-up is where he is alone with one dinosaur, and the others sit at the side and watch
(#43). Built: stroking, tummy rub, tricks, feeding by hand, plaster and syrup, **catch** (a tap
throws the ball, its snout bumps it back, the voice counts; #45), **brushing teeth** after a
meal (#44), **tricks on a picture** – paw, sit, spin, speak (#46, #71; also a tap on the chest, a stroke
down over it, a circle drawn anywhere; speak by its picture only), **washing** a muddy dinosaur with a sponge (#9).
And a **camera** (#19): a photo of the dinosaur in the close-up goes on its album card (design.md). Turned down by the owner: peekaboo. Later: **copy me** (he taps a rhythm, it
stamps it back).

## What v2 scraps

- Pouring food on the ground as the way to earn stars.
- Eggs from the star meter.
- All buttons from the first second.
- The three drifting needs as the only source of bubbles (they stay as the "tummy", but the
  wish director decides who asks and when).

## Open questions for the owner

Tracked as `needs-owner` issues. The loop above is built on the recommended answer to each,
and each can be turned back.
