import "dotenv/config";
import { createWriteStream, existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";
import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const forceRegen = process.argv.includes("--force");
const onlyArg = process.argv.find((a) => a.startsWith("--only="));
const onlySet = onlyArg
  ? new Set(onlyArg.slice("--only=".length).split(",").map((s) => s.trim()).filter(Boolean))
  : null;
const client = new ElevenLabsClient();

const CHARACTERS = {
  assault: {
    voiceName: "Echo Zone - Laco OV v2",
    voiceDescription:
      "A booming, raspy, super-charismatic 33-year-old Ostrava street boss from Hrušov. Expressive singsong Moravian-Silesian cadence, fast playful swagger, big gravelly laugh in the voice, loud and theatrical, always tossing in more, šak, čávo and tož.",
    designText:
      "Joooj more, čau čávo! Tož co stojíš jak sloup, šak sem Laco Horváth z Hrušova! Zlatý řetěz, hodinky se blýskaj, em čtyřka v ruce a rajón pod palcem. Klikni na Laca more, dneska urobíme pořádný kšeft!",
    voiceSettings: {
      stability: 0.22,
      similarityBoost: 0.8,
      style: 0.76,
      speed: 1.1,
      useSpeakerBoost: true,
    },
    quips: [
      ["lobby-1", "Joooj more, čau čávo! Co čumíš jak na výlohu, ber Laca z Hrušova!"],
      ["lobby-2", "Tož hej more, nemáš cigo? Klikni na mě šak, Laco má rajón v malíku!"],
      ["lobby-3", "Zlatý řetěz, čistý kšeft a em čtyřka more — nikdo tu nemá větší šmrnc!"],
      ["start-1", "Joooj jedem more! Laco bere flek, držte se za mnou vy čávo!"],
      ["start-2", "Em čtyřka v ruce, hodinky se blýskaj more — kdo nemá cigo, ať zdrhá!"],
      ["kill-1", "Čau bambíno more! Laco tě vyřídil jak nic, čistý kšeft!"],
      ["kill-2", "Joooj, viděl si tu ránu more?! Takhle se to hraje v Ostravě, šak!"],
      ["kill-3", "A máš padla čávo! Příště nelez Lacovi do rajónu, ty vole!"],
      ["ability-1", "More jedu! Štít tvrdej jak můj zlatej řetěz, přes Laca neprojdeš!"],
      ["ability-2", "Tož teď si to zkus more, Laco je dneska z oceli, šak!"],
      ["downed-1", "Joooj au more, ležím na zemi! Zvedám se sám, Laco přece nechcípne!"],
      ["death-1", "Do piči more, taková smůla — to si s nima Laco ještě vyřídí!"],
      ["win-1", "Joooj more, rajón je náš! Dneska platí Laco rundu pro celej Hrušov!"],
      ["lose-1", "Tož kurva more, tohle nepočítám, příště jim ukážu zač je toho loket!"],
      ["zone-1", "Zóna leze jak voda do sklepa more! Padej z fleku čávo!"],
      ["pickup-1", "Joooj hele more, parádní kousek — to si Laco hned schová do kapsy!"],
      ["grenade-1", "Chytej dárek od Laca more! Granát letí jak ohňostroj na Silvestra!"],
      ["grenade-2", "Bum čávo! Uhněte z cesty more, Laco hází bombu!"],
      ["heal-1", "Chvilku more, jen se přelepím a jedu dál, šak to nic není!"],
      ["heal-2", "Laco se oklepe jak nic more, jeden škrábanec mě nezastaví!"],
      ["reload-1", "Přebíjím more, kryj mě chvíli čávo!"],
      ["reload-2", "Došly patrony more, vteřinku šak, už láduju nový!"],
      ["revive-1", "Vstávej čávo! Laco tě tahá nahoru, tady se neleží more!"],
      ["revive-2", "Zvedej se more, šak jsme jedna parta, jedem dál!"],
      ["hurt-1", "Au more! Kdo po mně pálí?! Počkej až tě Laco chytne!"],
      ["hurt-2", "Joooj kurva more, málem mi odřel řetěz! To si odskáčeš!"],
      ["taunt-1", "Vylez čávo, nebo se bojíš Laca z Hrušova more?!"],
      ["taunt-2", "Kde se schováváš more?! Pojď ven na flek, Laco čeká!"],
    ],
  },
  havir: {
    voiceName: "Echo Zone - Havir",
    voiceDescription:
      "A gruff, gravelly, deep-voiced 46-year-old Czech working-class coal miner from Ostrava. Heavy raspy chest voice roughened by coal dust and cigarettes, exhausted, irritable, blunt, aggressive Moravian-Silesian male cadence.",
    designText:
      "Tož kurva ty pičo, zrovna sem vylezl ze šichty, černej jak bota a unavenej jak pes, a už zas mám fárat do piči s touhle bandou cypů. Helma na palici, M4 v prackách, tak nestůj jak debil a makat!",
    voiceSettings: {
      stability: 0.38,
      similarityBoost: 0.78,
      style: 0.45,
      speed: 0.98,
      useSpeakerBoost: true,
    },
    quips: [
      ["lobby-1", "Tož kurva ty pičo, zrovna sem vylezl ze šichty a už zas mám fárat do piči."],
      ["lobby-2", "Vyber si mě ty cype, šak nikdo jinej tu na tu práci nemá koule do piči."],
      ["lobby-3", "Nestůj tu jak debil u šatny ty vole, nafasuj kvér a jedem na šichtu."],
      ["start-1", "Fáráme do piči kurva! Šichta začala, tak makat ty cypi."],
      ["start-2", "Helma na palici, em čtyřka v prackách, jdem jim rozkopat prdele do piči."],
      ["kill-1", "Tak a máš padla ty čůráku! Šichta skončila do piči."],
      ["kill-2", "Kurva čistá robota pičo, jak krumpáčem do uhlí."],
      ["kill-3", "Další cyp pod haldou, šak se tu neflákám ty vole."],
      ["ability-1", "Šichta na plný koule do piči! Přes mě neprojdeš ty cype!"],
      ["ability-2", "Zapínám štít kurva, rubu přesčas jak hovado!"],
      ["downed-1", "Kurva, zasypalo mě to v piči! Vytáhni mě ty cype, nenech mě tu chcípnout!"],
      ["death-1", "Do piči kurva, odpracoval sem si svý a ještě mě sundaj jak cypa."],
      ["win-1", "No a máme odrobeno do piči kurva! Šichta hotová, jdem na pivo ty vole!"],
      ["lose-1", "Do piči, zkurvená šichta, za tohle mě nikdo nezaplatí ty vole."],
      ["zone-1", "Zóna se sype jak důl do piči kurva! Padej z tama ty cype!"],
      ["pickup-1", "Hele, pořádnej vercajk do piči, s tím se bude rubat ty vole."],
      ["grenade-1", "Žer granát ty cype! Tady máš trhací práce do piči!"],
      ["grenade-2", "Chytej dynamit čůráku, šak to bouchne jak v dole!"],
      ["heal-1", "Látám se do piči, šak mě nějakej škrábanec nezastaví ty vole."],
      ["heal-2", "Obvaz na držku a jedem dál kurva, šichta nečeká!"],
      ["reload-1", "Přebíjím do piči, kryj mě ty cype!"],
      ["reload-2", "Došly patrony kurva, moment ty vole!"],
      ["revive-1", "Vstávej ty lenochu do piči! Na šichtě se neleží!"],
      ["revive-2", "Zvedej prdel ty cype, šak nejsme na dovolený!"],
      ["hurt-1", "Au kurva pičo! Kdo po mně střílí vy zmrdi?!"],
      ["hurt-2", "Do piči, trefil mě čůrák! To si odskáčeš ty cype!"],
      ["taunt-1", "Vylez ty srabe do piči, šak tě rozbiju jak uhlí!"],
      ["taunt-2", "Kde se schováváš ty cype?! Pojď na férovku kurva!"],
    ],
  },
  medic: {
    voiceName: "Echo Zone - Socka",
    voiceDescription:
      "A nasal, wiry, sarcastic 34-year-old Czech street hustler from an Ostrava panel housing estate. Annoyed, cynical, fast-talking, slightly higher-pitched raspy male voice that sounds perpetually fed up and complaining.",
    designText:
      "Tož pičo, zas mám někoho zvedat zadarmo? Šak nejsem charita do piči! Kvůli vám sem ani nestihl dávky na pracáku, všechno tu zas odseru já, tak se kurva neflákejte a nelezte mi pod rány ty cypi!",
    voiceSettings: {
      stability: 0.34,
      similarityBoost: 0.75,
      style: 0.5,
      speed: 1.05,
      useSpeakerBoost: true,
    },
    quips: [
      ["lobby-1", "Tož pičo, zas mám někoho zvedat zadarmo? Šak nejsem charita do piči."],
      ["lobby-2", "Ber mě ty cype, beze mě chcípnete jak psi na pracáku do piči."],
      ["lobby-3", "Do piči, kvůli vám sem ani nestihl dávky, tak už to kurva zapni."],
      ["start-1", "Jdem na podporu do piči kurva, hlavně mi nelezte pod rány ty cypi."],
      ["start-2", "Tichá em pětka a lékárna, šak zas všechno odseru já ty vole."],
      ["kill-1", "No a máš po dávkách ty pičusi! Šak ti bylo málo."],
      ["kill-2", "Potichu a bez papírů do piči, další cyp vyřízenej."],
      ["kill-3", "Kurva, ani se neozval čůrák, čistá sociálka ty vole."],
      ["ability-1", "Tady máte podporu vy cypi! Zvedejte prdele a neotravujte do piči!"],
      ["ability-2", "Léčím vás jak na pracáku kurva, tak se neflákejte pičo!"],
      ["downed-1", "Kurva já ležím v piči! Kdo mě teď oživí vy zmrdi, šak medik sem já!"],
      ["death-1", "Do piči kurva, celej život na podpoře a nakonec mě oddělaj takový cypi."],
      ["win-1", "Vyhráli sme do piči kurva! Dneska platí stát, jdem do herny ty vole!"],
      ["lose-1", "Do piči, všechno v hajzlu jak dávky před Vánocema ty vole."],
      ["zone-1", "Zóna žere jak exekutor do piči kurva! Zdrhej ty cype!"],
      ["pickup-1", "Hele, to je zadarmo do piči! Čórnu to než to někdo uvidí ty vole."],
      ["grenade-1", "Tady máte dárek ze sociálky vy cypi! Granát do piči!"],
      ["grenade-2", "Chytej výpověď ty čůráku, letí granát kurva!"],
      ["heal-1", "Látám se sám do piči, šak se tu o mě nikdo nepostará ty vole."],
      ["heal-2", "Kurva lékárna za vlastní prachy, to zas bude měsíc na rohlíkách."],
      ["reload-1", "Přebíjím do piči, nelezte mi teď na oči vy cypi!"],
      ["reload-2", "Prázdnej zásobník kurva, vydržte chvíli ty vole!"],
      ["revive-1", "Vstávej do piči! Zas tě tahám z hoven zadarmo ty cype!"],
      ["revive-2", "Zvedám tě naposled ty vole, příště si zavolej záchranku do piči!"],
      ["hurt-1", "Au do piči! Po medikovi se nestřílí vy zmrdi!"],
      ["hurt-2", "Kurva au pičo, mám děravou bundu ze sekáče!"],
      ["taunt-1", "Pojď sem ty cype, vypíšu ti neschopenku do piči!"],
      ["taunt-2", "Stejně skončíš na pracáku jak ostatní ty čůráku!"],
    ],
  },
  tank: {
    voiceName: "Echo Zone - Pernikar",
    voiceDescription:
      "A manic, hoarse, hyper-energetic 27-year-old Czech street brawler and tweaker from Ostrava. Fast, erratic, wired, raspy, shouting adrenaline-fueled male voice with chaotic aggressive energy and rough edges.",
    designText:
      "Kurva ty pičo, kde je piko?! Už se třesu jak cyp, oči jak baterky, brokovnice nabitá a tři dny sem nespal! Pusť mě tam hned do piči, uhněte vy zmrdi, jedu bomby a rozjebu tady úplně všechno!",
    voiceSettings: {
      stability: 0.28,
      similarityBoost: 0.75,
      style: 0.62,
      speed: 1.12,
      useSpeakerBoost: true,
    },
    quips: [
      ["lobby-1", "Kurva kámo, pět dní sem nespal, rozebral sem doma mikrovlnku i pračku a furt mám chuť něco rozjebat! Vyber mě ty cype!"],
      ["lobby-2", "Kámo ty vole, neslyšíš ty vrtulníky?! Šak po nás jdou fízli, podej brokovnici a jedem pryč než mi dojde matro!"],
      ["lobby-3", "Hej kámo ty vole, nemáš něco? Šak jenom trošku párna na rozjezd, přísahám že ti to zítra vrátím ty cype, klikni už na mě!"],
      ["start-1", "Jedu na párnu jak hovado kurva! Uhněte vy cypi nebo vás přejedu!"],
      ["start-2", "Kvalitní matro v žilách, brokovnice v ruce, kurva to bude masakr!"],
      ["kill-1", "Bum do držky ty čůráku! Rozprskl se jak varna v koupelně!"],
      ["kill-2", "Ha! Kurva jo, další cyp na sračky, dejte mi dalšího!"],
      ["kill-3", "Brokama do xichtu ty vole! Šak sem ti říkal že nezastavím!"],
      ["ability-1", "Nával párna kurva! Nikdo mě nechytí vy zmrdi, jedu bomby!"],
      ["ability-2", "To je matro jak cyp ty vole! Rozjebu tady úplně všechno!"],
      ["downed-1", "Kurva spadl sem do piči! Hoď mi něco na dojezd a zvedni mě ty cype!"],
      ["death-1", "Do prdele kurva, to bylo špatný matro, zas mě sundali jak cypa."],
      ["win-1", "Kurva máme to! Tři dny nespím, v kapse párno a stejně sem je všechny rozjebal!"],
      ["lose-1", "Do hajzlu, došlo matro i štěstí, zkurvená hra ty vole!"],
      ["zone-1", "Zóna pálí jak kyselina kurva! Běž ty cype, nekoukej!"],
      ["pickup-1", "Óóó kurva, novej kvér ty vole! S tím udělám bordel jak cyp!"],
      ["grenade-1", "Granát kurva! Ať to tady všechno vyletí do vzduchu!"],
      ["grenade-2", "Chytej bouchačku ty čůráku! Bude ohňostroj jak cyp!"],
      ["heal-1", "Šlehnu si lékárnu kámo, už mi zas buší srdce jak zvon!"],
      ["heal-2", "Slepím se a jedu dál kurva, mě jen tak nezabijete vy zmrdi!"],
      ["reload-1", "Láduju broky ty vole! Počkej ty cype, hned ti rozstřelím xicht!"],
      ["reload-2", "Došly patrony kurva, ruce se mi třesou jak cyp!"],
      ["revive-1", "Vstávej ty mrtvolo kurva! Dej si trošku párna a běžíme!"],
      ["revive-2", "Nechrápej tady ty cype kurva, jedeme bomby!"],
      ["hurt-1", "Kurva au do piči! To bolí jak absťák vy čůráci!"],
      ["hurt-2", "Trefil mě zmrd kurva! Já tě za tohle roztrhám!"],
      ["taunt-1", "Kde ste vy cypi?! Cítím vás přes zeď ty vole!"],
      ["taunt-2", "Pojď blíž ty čůráku, brokovnice má hlad kurva!"],
    ],
  },
  sniper: {
    voiceName: "Echo Zone - Chachar",
    voiceDescription:
      "A confident, cocky, sharp-voiced 30-year-old Czech football hooligan from Ostrava. Crisp, arrogant, loud terrace-chanting grit, mocking smirk in the tone, punchy bold northern Moravian male voice.",
    designText:
      "Baník pičo! Vyber si chachara ty cype, ať těm pražákům ukážem zač je toho loket! Přesná muška, ostravská krev a čistej průraz skrz vestu. Kdo vystrčí palici, ten jde rovnou do hajzlu!",
    voiceSettings: {
      stability: 0.38,
      similarityBoost: 0.78,
      style: 0.48,
      speed: 1.03,
      useSpeakerBoost: true,
    },
    quips: [
      ["lobby-1", "Baník pičo! Vyber si chachara ty cype, ať těm pražákům ukážem zač je toho loket."],
      ["lobby-2", "Přesná muška a ostravská krev do piči, ostatní jsou jen banda cypů."],
      ["lobby-3", "Tak na co čumíš jak na Spartu ty vole? Ber mě a jedem do kotle!"],
      ["start-1", "Baník pičo, jdem na ně! Kdo vystrčí palici, ten jde rovnou do hajzlu."],
      ["start-2", "Puška nablýskaná do piči, dneska bude v kotli veselo ty cypi."],
      ["kill-1", "Rovnou mezi oči ty čůráku! Pozdrav z Ostravy do piči!"],
      ["kill-2", "Jak gól do šibenice pičo! Další pražák dole, Baník!"],
      ["kill-3", "Vesta ti byla k hovnu ty cype, čistej průraz do piči."],
      ["ability-1", "Klička a průraz do piči kurva! Teď vám to nasypu skrz plechy!"],
      ["ability-2", "Oko jak sokol pičo, před chacharem se neschováš ty cype!"],
      ["downed-1", "Kurva dostal sem to do piči! Podrž chachara ty cype, nenech mě těm zmrdům!"],
      ["death-1", "Do piči kurva, rozhodčí je čůrák a tihle cypi maj jen štěstí."],
      ["win-1", "Baník pičo, titul je náš do piči kurva! Nikdo na Ostravu nemá!"],
      ["lose-1", "Do piči, prohrát s takovou bandou cypů, to je ostuda jak prase."],
      ["zone-1", "Zóna tlačí jak fízli u stadionu do piči! Padáme ty cype!"],
      ["pickup-1", "Hele parádní kvér do piči, s tím jim rozstřílím palice ty vole."],
      ["grenade-1", "Světlice do kotle do piči! Chytej granát ty pražáku!"],
      ["grenade-2", "Letí pozdrav z Bazalů ty čůráku! Bum do piči!"],
      ["heal-1", "Chachar se oklepe do piči, jen se trochu zalepím ty vole."],
      ["heal-2", "Kurva škrábli mě cypi, za sekundu sem zpátky v kotli!"],
      ["reload-1", "Přebíjím pušku do piči, za chvíli zas padaj hlavy!"],
      ["reload-2", "Měním zásobník kurva, nikam mi neutíkejte vy cypi!"],
      ["revive-1", "Vstávej chachare do piči! Baník se nikdy nevzdává!"],
      ["revive-2", "Zvedej se ty cype, šak nás tihle pražáci neporazí kurva!"],
      ["hurt-1", "Au kurva pičo! Kterej zmrd po mně pálí?!"],
      ["hurt-2", "Do piči, faul jak prase! Rozhodčí, kde seš ty čůráku?!"],
      ["taunt-1", "Vystrč palici ty pražáku do piči, mám tě v hledáčku!"],
      ["taunt-2", "Baník pičo! Utíkejte vy cypi, stejně vás sundám!"],
    ],
  },
};

async function save(stream, file) {
  await mkdir(path.dirname(file), { recursive: true });
  await pipeline(Readable.fromWeb(stream), createWriteStream(file));
  console.log("wrote", path.relative(root, file));
}

async function ensureVoice(classKey, cfg, existingByName) {
  const existing = existingByName.get(cfg.voiceName);
  if (existing) {
    console.log(`[voice] reusing existing ${cfg.voiceName} (${existing.voiceId})`);
    return existing.voiceId;
  }

  console.log(`[voice] designing new voice for ${classKey}: ${cfg.voiceName}...`);
  const designed = await client.textToVoice.design({
    modelId: "eleven_ttv_v3",
    voiceDescription: cfg.voiceDescription,
    text: cfg.designText,
    loudness: 0.2,
    guidanceScale: 5,
  });

  const preview = designed.previews?.[0];
  if (!preview?.generatedVoiceId) {
    throw new Error(`No voice preview generated for ${classKey}`);
  }

  const created = await client.textToVoice.create({
    voiceName: cfg.voiceName,
    voiceDescription: cfg.voiceDescription,
    generatedVoiceId: preview.generatedVoiceId,
    labels: {
      project: "echo_zone_storm_ops",
      character: classKey,
      language: "cs",
    },
  });

  console.log(`[voice] created ${cfg.voiceName} -> ${created.voiceId}`);
  return created.voiceId;
}

async function generateQuip(classKey, voiceId, voiceSettings, name, text) {
  const outFile = path.join(root, "public/voice", classKey, `${name}.mp3`);
  if (!forceRegen && existsSync(outFile)) {
    return;
  }
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const audio = await client.textToSpeech.convert(voiceId, {
        text,
        modelId: "eleven_v4",
        languageCode: "cs",
        voiceSettings,
      });
      await save(audio, outFile);
      return;
    } catch (err) {
      if (attempt === 3) throw err;
      console.warn(`[retry ${attempt}] ${classKey}/${name}:`, err?.message ?? err);
      await new Promise((r) => setTimeout(r, 1200 * attempt));
    }
  }
}

async function runPool(items, concurrency, worker) {
  let idx = 0;
  const runners = Array.from({ length: concurrency }, async () => {
    while (idx < items.length) {
      const current = items[idx++];
      await worker(current);
    }
  });
  await Promise.all(runners);
}

const existingVoices = await client.voices.getAll();
const existingByName = new Map(existingVoices.voices.map((v) => [v.name, v]));

const voiceIds = {};
for (const [classKey, cfg] of Object.entries(CHARACTERS)) {
  voiceIds[classKey] = await ensureVoice(classKey, cfg, existingByName);
}

await writeFile(
  path.join(root, "scripts/character-voices.json"),
  JSON.stringify(voiceIds, null, 2) + "\n",
  "utf8",
);
console.log("saved scripts/character-voices.json:", voiceIds);

const jobs = [];
for (const [classKey, cfg] of Object.entries(CHARACTERS)) {
  if (onlySet && !onlySet.has(classKey)) continue;
  const voiceId = voiceIds[classKey];
  for (const [name, text] of cfg.quips) {
    jobs.push({ classKey, voiceId, voiceSettings: cfg.voiceSettings, name, text });
  }
}

console.log(`Generating ${jobs.length} character voice lines...`);
await runPool(jobs, 3, (job) =>
  generateQuip(job.classKey, job.voiceId, job.voiceSettings, job.name, job.text),
);
console.log("Done!");
