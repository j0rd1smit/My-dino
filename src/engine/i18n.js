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
    a_food: 'Food', a_toys: 'Toys', a_dress: 'Dress up', a_place: 'Places', a_sleep: 'Sleep', a_wake: 'Wake up', a_call: 'Call the dinosaurs', a_album: 'Dinosaur album', a_stars: 'Stars', a_play: 'Play', a_visit: 'Visit a dinosaur', a_look: 'Binoculars',
    sight_pteranodon: 'Pteranodon', sight_dragonfly: 'Giant dragonfly', sight_volcano: 'Volcano',
    sightfact_pteranodon: 'It could fly. It was not a dinosaur, but a flying reptile.',
    sightfact_dragonfly: 'Long ago, dragonflies were as big as a bird.',
    sightfact_volcano: 'Smoke comes out of the top.',
    hello: 'Hello, {name}!',
    new_dino: 'It is a {name}!',
    growing: 'Look! {name} is growing!',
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
    a_food: 'Eten', a_toys: 'Speelgoed', a_dress: 'Verkleden', a_place: 'Plekken', a_sleep: 'Slapen', a_wake: 'Wakker worden', a_call: 'Roep de dino\u2019s', a_album: 'Dino-album', a_stars: 'Sterren', a_play: 'Spelen', a_visit: 'Op bezoek bij een dinosaurus', a_look: 'Verrekijker',
    sight_pteranodon: 'Pteranodon', sight_dragonfly: 'Reuzenlibel', sight_volcano: 'Vulkaan',
    sightfact_pteranodon: 'Hij kon vliegen. Het was geen dinosaurus, maar een vliegend reptiel.',
    sightfact_dragonfly: 'Heel lang geleden waren libellen zo groot als een vogel.',
    sightfact_volcano: 'Er komt rook uit de top.',
    hello: 'Hallo, {name}!',
    new_dino: 'Het is een {name}!',
    growing: 'Kijk! {name} groeit!',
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
  document.documentElement.lang = lang;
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
