// Language: English and Dutch. The child never needs to read – text is for the
// grown-up panel, the name banner and for the voice that says names and facts.
// To add a language: add a block below and a voice tag list in speech.js.
export const LANGS = ['en', 'nl'];

const STR = {
  en: {
    title: 'My Dino',
    lang_name: 'English',
    parents: 'For grown-ups',
    hold_hint: 'Hold the button to open',
    language: 'Language',
    sound: 'Sound',
    music: 'Music',
    voice: 'Say names out loud',
    mic: 'Call the dinos with your voice',
    mic_hint: 'Uses the microphone only to hear how loud it is. Nothing is recorded or sent anywhere.',
    ouch: 'Squabbles and small ouches',
    ouch_hint: 'Now and then two dinosaurs squabble (they always make up), or one has a bump or the sniffles and asks for a plaster or medicine. Nothing gets worse; left alone it gets better by itself.',
    mic_denied: 'The microphone is not available. Check the browser permission.',
    transfer: 'Move to another device',
    transfer_hint: 'Scan this code with the other device, or open the link there. Its park is replaced by this one.',
    copy_link: 'Copy link',
    copied: 'Copied!',
    save_file: 'Save to file',
    load_file: 'Load from file',
    photos: 'Photos',
    photos_hint: 'Taken with the camera in the close-up (one per dinosaur; a new one replaces the old one). Tap a photo to save or share it.',
    transfer_photos: 'The link and the code carry the dinosaurs but not the photos; a saved file carries both.',
    loaded: 'Loaded!',
    bad_file: 'That file could not be read.',
    import_q: 'Open the park from this link? The park on this device will be replaced.',
    import_yes: 'Yes, open it',
    import_no: 'No, keep mine',
    reset: 'Start over',
    reset_q: 'Really start over? All dinosaurs go back into their eggs.',
    reset_yes: 'Yes, start over',
    cancel: 'Cancel',
    close: 'Close',
    on: 'On',
    off: 'Off',
    about: 'Made with love for a little dinosaur expert. Everything stays on this device.',
    version: 'Version',
    fullscreen: 'Full screen',
    eats_plants: 'eats plants',
    eats_meat: 'eats meat',
    eats_fish: 'eats fish',
    stage_0: 'baby', stage_1: 'kid', stage_2: 'grown-up',
    a_food: 'Food', a_toys: 'Toys', a_dress: 'Dress up', a_place: 'Places', a_sleep: 'Sleep', a_wake: 'Wake up', a_album: 'Dinosaur album', a_stars: 'Stars', a_play: 'Play', a_visit: 'Visit a dinosaur', a_look: 'Binoculars', a_water: 'Watering can', a_care: 'Clean and heal', a_home: 'Call it home', a_photo: 'Take a photo',
    tagline: 'A gentle dinosaur game for the youngest experts. No reading, no ads.',
    about_open: 'For parents: what is this?',
    about_title: 'For parents',
    about_lead: 'A calm dinosaur pet game for children from about three.',
    about_sub: 'Hatch an egg, look after the baby, watch it grow, earn the next egg.',
    about_badges: 'No reading|Pictures and spoken names|Nothing can go wrong|No losing, no timers, nothing scary|No ads, no data|Nothing to buy, nothing leaves the device|Short sessions|Three to five minutes is plenty',
    guide: 'How to play together',
    guide_sub: 'What the pictures mean, in one minute',
    guide_steps: 'It asks|A picture above a head is a wish.|Take it|Tap that food: now it is in the hand.|Give it|Touch the dinosaur it is for. A star!',
    guide_wrong: 'Wrong dinosaur? It shakes its head and shows what it does eat. Pick the food up and try again.',
    guide_pics: 'What the pictures mean',
    guide_tiles: 'Hungry|Give it this food|Stroke me|Rub its head or back|Play|Fetch this toy from the toy box|Sleepy|The moon button makes it night|Cross|Touch one of them: friends again|Ouch|Touch it, then give the plaster|Poop|Tap it: a flower grows|Muddy|Rolled in a puddle after the rain: in the close-up, rub it with the sponge|Droopy flowers|Tap the watering can beside them|Gift box|Tap it open',
    guide_earn: 'What your child earns',
    guide_earns: 'Stars become gift boxes|A wish fulfilled is a star. A full star is a gift box: binoculars, hats, toys, new places.|Care becomes a new egg|Wishes make that dinosaur grow. When the baby is big, a nest of eggs arrives. A dinosaur that grows up gets a big blue present: the thing its kind loves most.',
    guide_more: 'Good to know',
    guide_notes: 'A wish that is ignored goes away by itself. Nobody starves, runs away or stays sad.|After a few right meals a species asks with an empty bowl: now your child has to know what it eats. A wrong try shows the food again.|New buttons arrive one at a time, and none of them can be missed.|A good way to stop: the moon button puts everybody to bed.|Binoculars: one finger slides the view, two fingers zoom. What comes into the middle is named.|Squabbles, little ouches and poop can each be switched off.|The microphone is off unless you switch it on. Then a shout calls the dinosaurs; nothing is recorded.|It works offline and can be put on the home screen. A park moves to another tablet with a QR code.|Settings: hold the gear in the top right corner for a second.',
    guide_ask: 'Things to ask',
    guide_qs: '“What does a T. rex eat?”|“Who is hungry?”|“Who is the smallest?”|“Why are they cross?”|“Can you find the Pteranodon?”|“Shall we put them to bed?”',
    sight_pteranodon: 'Pteranodon', sight_dragonfly: 'Giant dragonfly', sight_volcano: 'Volcano',
    sightfact_pteranodon: 'It could fly. It was not a dinosaur, but a flying reptile.',
    sightfact_dragonfly: 'Long ago, dragonflies were as big as a bird.',
    sightfact_volcano: 'Smoke comes out of the top.',
    sight_moon: 'The moon', sight_turtle: 'Turtle', sight_longnecks: 'Long-necks', sight_nest: 'Pteranodon nest', sight_archaeopteryx: 'Archaeopteryx',
    sight_lizard: 'Lizard', sight_plesiosaur: 'Plesiosaur', sight_snail: 'Snail', sight_ammonite: 'Ammonite', sight_mammal: 'Little mammal', sight_shootingstar: 'Shooting star',
    sightfact_moon: 'The dinosaurs saw the very same moon.',
    sightfact_turtle: 'Turtles already lived in the time of the dinosaurs.',
    sightfact_longnecks: 'They walk in a herd and eat the leaves of the tallest trees.',
    sightfact_nest: 'The chick is waiting for a fish.',
    sightfact_archaeopteryx: 'A little dinosaur with feathers. One of the very first birds.',
    sightfact_lizard: 'It warms itself in the sun on a stone.',
    sightfact_plesiosaur: 'It swam in the sea with four flippers. It was not a dinosaur.',
    sightfact_snail: 'It carries its house on its back.',
    sightfact_ammonite: 'A fossil: the shell of a sea animal, turned to stone.',
    sightfact_mammal: 'Small and furry, like a mouse. It hides from the big dinosaurs.',
    sightfact_shootingstar: 'A little stone from space that glows in the sky.',
    hello: 'Hello, {name}!',
    new_dino: 'It is a {name}!',
    brush: 'Brush, brush!', // brushing teeth in the close-up (#44)
    trick_paw: 'Give a paw!', trick_sit: 'Sit!', trick_spin: 'Spin around!', // tricks (#46)
    // the far meadow (#5): who goes out, who comes home, who is found out there
    to_meadow: 'Bye bye, {name}! Off to the meadow.',
    come_home: '{name}, come home!',
    cheese: 'Cheese!',
    who_stays: 'Who stays with you?', // (#59: the park is full, a tap keeps one)
    back_home: '{name} is home!',
    in_meadow: 'There is {name}, in the meadow!',
    // counting the bounces of a game of catch (#45)
    n1: 'one!',
    n2: 'two!',
    n3: 'three!',
    n4: 'four!',
    n5: 'five!',
    n6: 'six!',
    n7: 'seven!',
    n8: 'eight!',
    n9: 'nine!',
    n10: 'ten!',
    growing: 'Look! {name} is growing!',
    poop: 'Poop to clean up',
    likes: 'Yum! {name} likes that.', not_eat: '{name} does not eat that.', who_gets: 'Who is it for?', clean: 'All clean!',
    grew_kid: '{name} is bigger now!',
    grew_big: '{name} is all grown up!',
  },
  nl: {
    title: 'Mijn Dino',
    lang_name: 'Nederlands',
    parents: 'Voor grote mensen',
    hold_hint: 'Houd de knop ingedrukt om te openen',
    language: 'Taal',
    sound: 'Geluid',
    music: 'Muziek',
    voice: 'Namen hardop zeggen',
    mic: 'Roep de dino’s met je stem',
    mic_hint: 'Gebruikt de microfoon alleen om te horen hoe hard het geluid is. Er wordt niets opgenomen of verstuurd.',
    ouch: 'Ruzietjes en kleine pijntjes',
    ouch_hint: 'Af en toe hebben twee dino’s een ruzietje (ze maken het altijd weer goed), of heeft er eentje een bult of een verkoudheid en vraagt om een pleister of een drankje. Het wordt nooit erger; vanzelf gaat het ook over.',
    mic_denied: 'De microfoon is niet beschikbaar. Controleer de toestemming in de browser.',
    transfer: 'Naar een ander apparaat',
    transfer_hint: 'Scan deze code met het andere apparaat, of open daar de link. Het park daar wordt vervangen door dit park.',
    copy_link: 'Link kopiëren',
    copied: 'Gekopieerd!',
    save_file: 'Opslaan als bestand',
    load_file: 'Bestand laden',
    photos: "Foto's",
    photos_hint: "Gemaakt met het fototoestel in de close-up (één per dinosaurus; een nieuwe vervangt de oude). Tik op een foto om hem te bewaren of te delen.",
    transfer_photos: "De link en de code nemen de dinosaurussen mee, maar niet de foto's; een opgeslagen bestand neemt allebei mee.",
    loaded: 'Geladen!',
    bad_file: 'Dat bestand kon niet worden gelezen.',
    import_q: 'Het park uit deze link openen? Het park op dit apparaat wordt vervangen.',
    import_yes: 'Ja, openen',
    import_no: 'Nee, het mijne houden',
    reset: 'Opnieuw beginnen',
    reset_q: 'Echt opnieuw beginnen? Alle dinosaurussen gaan terug in hun ei.',
    reset_yes: 'Ja, opnieuw beginnen',
    cancel: 'Annuleren',
    close: 'Sluiten',
    on: 'Aan',
    off: 'Uit',
    about: 'Met liefde gemaakt voor een kleine dino-expert. Alles blijft op dit apparaat.',
    version: 'Versie',
    fullscreen: 'Volledig scherm',
    eats_plants: 'eet planten',
    eats_meat: 'eet vlees',
    eats_fish: 'eet vis',
    stage_0: 'baby', stage_1: 'kind', stage_2: 'groot',
    a_food: 'Eten', a_toys: 'Speelgoed', a_dress: 'Verkleden', a_place: 'Plekken', a_sleep: 'Slapen', a_wake: 'Wakker worden', a_album: 'Dino-album', a_stars: 'Sterren', a_play: 'Spelen', a_visit: 'Op bezoek bij een dinosaurus', a_look: 'Verrekijker', a_water: 'Gieter', a_care: 'Wassen en beter maken', a_home: 'Naar huis roepen', a_photo: 'Maak een foto',
    tagline: 'Een lief dinospel voor de allerkleinste kenners. Zonder lezen, zonder reclame.',
    about_open: 'Voor ouders: wat is dit?',
    about_title: 'Voor ouders',
    about_lead: 'Een rustig dinospel voor kinderen vanaf een jaar of drie.',
    about_sub: 'Een ei uitbroeden, voor de baby zorgen, hem zien groeien en zo het volgende ei verdienen.',
    about_badges: 'Lezen hoeft niet|Plaatjes en voorgelezen namen|Er kan niets misgaan|Geen verliezen, geen tijdsdruk, niets engs|Geen reclame, geen data|Niets te koop, niets verlaat het apparaat|Korte speeltijd|Drie tot vijf minuten is genoeg',
    guide: 'Zo speel je samen',
    guide_sub: 'Wat de plaatjes betekenen, in één minuut',
    guide_steps: 'Hij vraagt iets|Een plaatje boven een kop is een wens.|Pak het|Tik op dat eten: nu is het in de hand.|Geef het|Raak de dino aan voor wie het is. Een ster!',
    guide_wrong: 'Verkeerde dino? Hij schudt zijn kop en laat zien wat hij wél eet. Pak het eten weer op en probeer het opnieuw.',
    guide_pics: 'Wat de plaatjes betekenen',
    guide_tiles: 'Honger|Geef hem dit eten|Aai mij|Wrijf over zijn kop of rug|Spelen|Pak dit speeltje uit de speelgoedbak|Moe|De maanknop maakt het nacht|Boos|Raak er één aan: weer vriendjes|Au|Raak hem aan en geef de pleister|Poep|Tik erop: er groeit een bloem|Modderig|Na de regen in een plas gerold: wrijf hem in de close-up schoon met de spons|Slappe bloemen|Tik op de gieter naast de bloemen|Cadeau|Tik het open',
    guide_earn: 'Wat je kind verdient',
    guide_earns: 'Sterren worden cadeaus|Een vervulde wens is een ster. Een volle ster is een cadeau: een verrekijker, hoedjes, speelgoed, nieuwe plekken.|Zorgen wordt een nieuw ei|Van wensen groeit die dino. Is de baby groot, dan komt er een nest met eieren. Wordt een dino volwassen, dan krijgt hij een groot blauw cadeau: waar zijn soort het meest van houdt.',
    guide_more: 'Goed om te weten',
    guide_notes: 'Een wens die blijft liggen gaat vanzelf weg. Niemand lijdt honger, loopt weg of blijft verdrietig.|Na een paar goede hapjes vraagt een soort met een lege kom: nu moet je kind weten wat hij eet. Bij een verkeerde gok verschijnt het eten weer.|Nieuwe knoppen komen één voor één, en je kunt er geen missen.|Een goede manier om te stoppen: de maanknop brengt iedereen naar bed.|Verrekijker: één vinger schuift het beeld, twee vingers zoomen. Wat in het midden komt wordt genoemd.|Ruzietjes, kleine pijntjes en poep kun je elk uitzetten.|De microfoon staat uit tot jij hem aanzet. Dan roept een schreeuw de dino’s; er wordt niets opgenomen.|Het werkt zonder internet en kan op het beginscherm. Een park verhuist met een QR-code naar een andere tablet.|Instellingen: houd het tandwiel rechtsboven een tel vast.',
    guide_ask: 'Om te vragen',
    guide_qs: '“Wat eet een T. rex?”|“Wie heeft er honger?”|“Wie is de kleinste?”|“Waarom zijn ze boos?”|“Kun jij de Pteranodon vinden?”|“Zullen we ze naar bed brengen?”',
    sight_pteranodon: 'Pteranodon', sight_dragonfly: 'Reuzenlibel', sight_volcano: 'Vulkaan',
    sightfact_pteranodon: 'Hij kon vliegen. Het was geen dinosaurus, maar een vliegend reptiel.',
    sightfact_dragonfly: 'Heel lang geleden waren libellen zo groot als een vogel.',
    sightfact_volcano: 'Er komt rook uit de top.',
    sight_moon: 'De maan', sight_turtle: 'Schildpad', sight_longnecks: 'Langnekken', sight_nest: 'Nest van de Pteranodon', sight_archaeopteryx: 'Archaeopteryx',
    sight_lizard: 'Hagedis', sight_plesiosaur: 'Plesiosaurus', sight_snail: 'Slak', sight_ammonite: 'Ammoniet', sight_mammal: 'Zoogdiertje', sight_shootingstar: 'Vallende ster',
    sightfact_moon: 'De dino\'s zagen precies dezelfde maan.',
    sightfact_turtle: 'Schildpadden leefden al in de tijd van de dino\'s.',
    sightfact_longnecks: 'Ze lopen in een kudde en eten de blaadjes van de hoogste bomen.',
    sightfact_nest: 'Het jong wacht op een visje.',
    sightfact_archaeopteryx: 'Een kleine dino met veren. Een van de allereerste vogels.',
    sightfact_lizard: 'Hij warmt zich op in de zon, op een steen.',
    sightfact_plesiosaur: 'Hij zwom in de zee met vier zwempoten. Het was geen dinosaurus.',
    sightfact_snail: 'Hij draagt zijn huisje op zijn rug.',
    sightfact_ammonite: 'Een fossiel: de schelp van een zeedier, van steen geworden.',
    sightfact_mammal: 'Klein en harig, als een muis. Het verstopt zich voor de grote dino\'s.',
    sightfact_shootingstar: 'Een steentje uit de ruimte dat gloeit in de lucht.',
    hello: 'Hallo, {name}!',
    new_dino: 'Het is een {name}!',
    brush: 'Poets, poets!', // tandenpoetsen in de close-up (#44)
    trick_paw: 'Geef een pootje!', trick_sit: 'Zit!', trick_spin: 'Rondje draaien!', // kunstjes (#46)
    // de wei (#5): wie gaat er naar buiten, wie komt er thuis, wie zie je daar
    to_meadow: 'Dag dag, {name}! Naar de wei.',
    come_home: '{name}, kom maar naar huis!',
    cheese: 'Zeg eens kaas!',
    who_stays: 'Wie blijft er bij jou?',
    back_home: '{name} is weer thuis!',
    in_meadow: 'Daar is {name}, in de wei!',
    // de stuiters van een potje overgooien tellen (#45)
    n1: 'een!',
    n2: 'twee!',
    n3: 'drie!',
    n4: 'vier!',
    n5: 'vijf!',
    n6: 'zes!',
    n7: 'zeven!',
    n8: 'acht!',
    n9: 'negen!',
    n10: 'tien!',
    growing: 'Kijk! {name} groeit!',
    poop: 'Poep om op te ruimen',
    likes: 'Mmm! {name} vindt dat lekker.', not_eat: '{name} eet dat niet.', who_gets: 'Voor wie is het?', clean: 'Helemaal schoon!',
    grew_kid: '{name} is nu groter!',
    grew_big: '{name} is nu helemaal groot!',
  },
};

/**
 * Species texts. `name` is shown, `say` is what the voice pronounces (spelled
 * so the speech engine gets it right), `facts` are short, true and friendly.
 */
const DINO = {
  en: {
    trex: { name: 'Tyrannosaurus rex', say: 'Tyrannosaurus rex', facts: ['T. rex had teeth as big as bananas.', 'T. rex had tiny arms with two fingers.', 'T. rex could smell food from very far away.'] },
    triceratops: { name: 'Triceratops', say: 'Triceratops', facts: ['Triceratops had three horns on its face.', 'Triceratops had a big frill behind its head.', 'Triceratops had a beak like a parrot.'] },
    stegosaurus: { name: 'Stegosaurus', say: 'Stegosaurus', facts: ['Stegosaurus had big plates on its back.', 'Stegosaurus had four spikes on its tail.', 'Stegosaurus had a very small head.'] },
    brachiosaurus: { name: 'Brachiosaurus', say: 'Brachiosaurus', facts: ['Brachiosaurus was as tall as a house.', 'Brachiosaurus ate leaves from the tops of trees.', 'Brachiosaurus had front legs longer than its back legs.'] },
    ankylosaurus: { name: 'Ankylosaurus', say: 'Ankylosaurus', facts: ['Ankylosaurus wore armour like a knight.', 'Ankylosaurus had a club at the end of its tail.', 'Ankylosaurus was as wide as a car.'] },
    parasaurolophus: { name: 'Parasaurolophus', say: 'Para-saw-rolo-fus', facts: ['Parasaurolophus could toot its crest like a trumpet.', 'Parasaurolophus could walk on two legs or four.', 'Parasaurolophus probably lived in herds.'] },
    velociraptor: { name: 'Velociraptor', say: 'Velociraptor', facts: ['Velociraptor was only as big as a turkey.', 'Velociraptor had feathers.', 'Velociraptor had a big curved claw on each foot.'] },
    spinosaurus: { name: 'Spinosaurus', say: 'Spinosaurus', facts: ['Spinosaurus had a big sail on its back.', 'Spinosaurus loved to eat fish.', 'Spinosaurus spent lots of time in the water.'] },
  },
  nl: {
    trex: { name: 'Tyrannosaurus rex', say: 'Tyrannosaurus rex', facts: ['T. rex had tanden zo groot als bananen.', 'T. rex had heel kleine armpjes met twee vingers.', 'T. rex kon eten van heel ver ruiken.'] },
    triceratops: { name: 'Triceratops', say: 'Triceratops', facts: ['Triceratops had drie hoorns op zijn kop.', 'Triceratops had een groot nekschild.', 'Triceratops had een snavel, net als een papegaai.'] },
    stegosaurus: { name: 'Stegosaurus', say: 'Stegosaurus', facts: ['Stegosaurus had grote platen op zijn rug.', 'Stegosaurus had vier stekels op zijn staart.', 'Stegosaurus had een heel klein kopje.'] },
    brachiosaurus: { name: 'Brachiosaurus', say: 'Brachiosaurus', facts: ['Brachiosaurus was zo hoog als een huis.', 'Brachiosaurus at blaadjes uit de toppen van de bomen.', 'Brachiosaurus had voorpoten die langer waren dan zijn achterpoten.'] },
    ankylosaurus: { name: 'Ankylosaurus', say: 'Ankylosaurus', facts: ['Ankylosaurus droeg een harnas, net als een ridder.', 'Ankylosaurus had een knots aan het eind van zijn staart.', 'Ankylosaurus was zo breed als een auto.'] },
    parasaurolophus: { name: 'Parasaurolophus', say: 'Para-sauro-lofus', facts: ['Parasaurolophus kon toeteren met zijn kam, net als een trompet.', 'Parasaurolophus kon op twee of op vier poten lopen.', 'Parasaurolophus leefde waarschijnlijk in kuddes.'] },
    velociraptor: { name: 'Velociraptor', say: 'Velociraptor', facts: ['Velociraptor was maar zo groot als een kalkoen.', 'Velociraptor had veren.', 'Velociraptor had een grote kromme klauw aan elke voet.'] },
    spinosaurus: { name: 'Spinosaurus', say: 'Spinosaurus', facts: ['Spinosaurus had een groot zeil op zijn rug.', 'Spinosaurus at het liefst vis.', 'Spinosaurus was heel vaak in het water.'] },
  },
};

let lang = 'en';
const listeners = new Set();

export function detectLang() {
  const n = (navigator.languages?.[0] ?? navigator.language ?? 'en').toLowerCase();
  return n.startsWith('nl') ? 'nl' : 'en';
}

export function setLang(l) {
  lang = LANGS.includes(l) ? l : 'en';
  if (typeof document !== 'undefined') document.documentElement.lang = lang; // (tools read the words in Node)
  for (const fn of listeners) fn(lang);
}
export const getLang = () => lang;
export const onLang = (fn) => { listeners.add(fn); };

/** UI string. Unknown keys fall back to English, then to the key itself. */
export function t(key, vars) {
  let s = STR[lang]?.[key] ?? STR.en[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, v);
  return s;
}

export function dinoText(speciesId) {
  return DINO[lang]?.[speciesId] ?? DINO.en[speciesId] ?? { name: speciesId, say: speciesId, facts: [] };
}
