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
  medic: {
    voiceName: "Echo Zone - Socka v2",
    voiceDescription:
      "An intensely stressed, neurotic, perpetually furious 35-year-old Czech guy from an Ostrava panel estate. Nasal, raspy, fast, clipped, exasperated shouting and constant complaining — sounds permanently on the verge of a nervous breakdown.",
    designText:
      "Ježišmarja do piči, co zas chcete?! Já se z vás tady fakt poseru! Furt něco, furt jen já, ruce se mi klepou, nervy v hajzlu a ještě mám někoho zvedat zadarmo?! Zapni to už kurva než mi rupne cévka!",
    voiceSettings: {
      stability: 0.24,
      similarityBoost: 0.78,
      style: 0.72,
      speed: 1.13,
      useSpeakerBoost: true,
    },
    quips: [
      ["lobby-1", "Ježišmarja do piči, zas já?! Šak mám nervy v hajzlu, tak už to kurva zapni!"],
      ["lobby-2", "Na co čekáš ty cype?! Stojím tu jak debil ve frontě na pracáku, klikni už!"],
      ["lobby-3", "Já se z vás fakt poseru do piči, všechno tu zas odseru jenom já!"],
      ["start-1", "Kurva tak jedem, ale jestli mi někdo zas vleze do rány, tak mě fakt trefí šlak!"],
      ["start-2", "Nervy v kýblu, tichá em pětka a banda cypů kolem — no super den do piči!"],
      ["kill-1", "No konečně kurva ležíš! Musel sem to zas udělat sám do piči!"],
      ["kill-2", "Drž hubu a padni ty pičusi! Nemám na tebe dneska vůbec nervy!"],
      ["kill-3", "A máš po ptákách ty čůráku! Šak mi úplně cuká oko z vás všech!"],
      ["ability-1", "Pracák kurva! Dávka pro mě a ať mi nikdo neotravuje do piči!"],
      ["ability-2", "Zas se musím zalepit sám, nikdo ti tu nepomůže ani za hovno ty vole!"],
      ["downed-1", "Kurva do piči, já ležím! Já se na to fakt vyseru, self-rez kurva rychle!"],
      ["death-1", "No jasně do piči, všechno v hajzlu, celej život v prdeli a ještě tohle!"],
      ["win-1", "Konečně kurva konec! Mám z vás tlak dvěstě na sto, jdu si zapálit do piči!"],
      ["lose-1", "Já sem to kurva říkal! S takovou bandou cypů se nedá nic vyhrát do piči!"],
      ["zone-1", "Zóna zas leze do piči jak exekutor! Pohni prdelí než chcípnem oba!"],
      ["pickup-1", "Aspoň něco zadarmo kurva, než mi to nějakej zmrd vyfoukne před nosem!"],
      ["grenade-1", "Sežerte si ten granát vy cypi! Mám vás všech plný zuby do piči!"],
      ["grenade-2", "Tady máte výpověď kurva! A už mi dejte všichni pokoj!"],
      ["heal-1", "Látám se sám do piči, ruce se mi klepou jak ratlíkovi kurva!"],
      ["heal-2", "Kurva zas vlastní obvaz, všechno platím já, šak mě z toho jebne!"],
      ["reload-1", "Přebíjím do piči, nestřílejte na mě pět sekund kurva!"],
      ["reload-2", "Zas prázdný zásobník, no to je fakt k posrání dneska!"],
      ["revive-1", "Vstávej do piči! Pořád jen někoho zvedám, já nejsem záchranka kurva!"],
      ["revive-2", "Zvedám tě naposledy ty cype, příště si tam klidně chcípni!"],
      ["hurt-1", "Au do piči! Po mně nestřílej ty zmrde, už tak mám nervy v piči!"],
      ["hurt-2", "Kurva au! Rozstřílel mi jedinou bundu, já tě uškrtím holýma rukama!"],
      ["taunt-1", "Vylez ty cype, nebo mi z tebe fakt praskne žilka do piči!"],
      ["taunt-2", "Kde seš ty čůráku?! Nemám čas tu na tebe čekat jak na úřadě!"],
    ],
  },
  tank: {
    voiceName: "Echo Zone - Smazak v3",
    voiceDescription:
      "A wired, raspy, strung-out 26-year-old Czech street tweaker from Ostrava. Fast, jittery, clenched-jaw hoarse male voice, hyper-focused and manic, dry dark street humor, rattling off sentences at high speed on zero sleep.",
    designText:
      "Čau cype, sem vyjetej jak vlak z hlaváku, pátá noc bez spánku, čelist mi jede vlastní život a v ruce brokovnice! Klikni na mě ty vole, než rozložím ještě tady tu lampu na součástky!",
    voiceSettings: {
      stability: 0.22,
      similarityBoost: 0.78,
      style: 0.72,
      speed: 1.15,
      useSpeakerBoost: true,
    },
    quips: [
      ["lobby-1", "Psst kámo, vidíš toho holuba?! Čumí na mě od rána a určitě má v sobě kameru — klikni na mě ty cype než nás zaměří!"],
      ["lobby-2", "Kurva, proč se na mě ta zásuvka tak divně dívá?! Podej brokovnici a jedem!"],
      ["lobby-3", "Kámo ticho! Ten radiátor právě zakašlal — klikni už na mě ty cype!"],
      ["start-1", "Čáryfuk z Přívozu jde na věc kurva! Uhněte vy cypi nebo vás přejedu!"],
      ["start-2", "Pět dní beze spánku, v kapse alobal a v ruce brokovnice — dneska bude na Hlaváku veselo!"],
      ["kill-1", "Bum do držky ty čůráku! Lehl jak bezďák před sběrnou!"],
      ["kill-2", "Ha! Kurva jo, další cyp na sračky, dejte mi jeho tenisky!"],
      ["kill-3", "Brokama do xichtu ty vole! Nečum na mě jak fízl na Hlaváku!"],
      ["ability-1", "Přívozský čáryfuk na scéně kurva! Nikdo mě nechytí vy zmrdi, jedu bomby!"],
      ["ability-2", "Zuby jak sbíječka, oči jak baterky — rozjebu tady úplně všechno!"],
      ["downed-1", "Kurva nohy mě neposlouchaj! Zvedni mě ty cype, nebo mi ukradnou měď z kapsy!"],
      ["death-1", "Do prdele kurva, zkurvenej dojezd, zas mě sundali jak cypa."],
      ["win-1", "Kurva máme to! Tři dny nespím, v batohu dvě kila mědi a stejně sem je všechny rozjebal!"],
      ["lose-1", "Do hajzlu, zavřeli sběrnu i zastavárnu, zkurvenej den ty vole!"],
      ["zone-1", "Zóna tlačí jak revizoři v tramvaji kurva! Běž ty cype, nekoukej!"],
      ["pickup-1", "Óóó kurva, to střelím v zastavárně za litr ty vole! Beru to!"],
      ["grenade-1", "Granát kurva! Ať to tady vyletí jak kotelna v Přívoze!"],
      ["grenade-2", "Chytej bouchačku ty čůráku! Bude ohňostroj jak na Silvestra!"],
      ["heal-1", "Zalepím to izolepou kámo, už mi zas buší srdce jak zvon!"],
      ["heal-2", "Slepím se a jedu dál kurva, mě jen tak nezabijete vy zmrdi!"],
      ["reload-1", "Láduju broky ty vole! Ruce se mi klepou, ale trefím tě i tak!"],
      ["reload-2", "Došly patrony kurva, moment ty cype, už tam cpu další!"],
      ["revive-1", "Vstávej ty mrtvolo kurva! Šak ještě není ráno, jedeme dál!"],
      ["revive-2", "Nechrápej na tom chodníku ty cype, nejsi před nádražím!"],
      ["hurt-1", "Kurva au! To bolí jak absťák vy čůráci!"],
      ["hurt-2", "Trefil mě zmrd kurva! Já tě rozložím jak starou ledničku!"],
      ["taunt-1", "Kde ste vy cypi?! Slyším jak šustíte za kontejnerem!"],
      ["taunt-2", "Pojď blíž ty čůráku, vypadáš že máš v kapse drobáky!"],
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
      ["lobby-2", "Přesná muška a ostravská krev, ostatní jsou jen banda cypů."],
      ["lobby-3", "Tak na co čumíš jak na Spartu ty vole? Ber mě a jedem do kotle!"],
      ["start-1", "Baník pičo, jdem na ně! Kdo vystrčí palici, ten jde rovnou do hajzlu."],
      ["start-2", "Puška nablýskaná do piči, dneska bude v kotli veselo ty cypi."],
      ["kill-1", "Rovnou mezi oči ty čůráku! Pozdrav z Ostravy do piči!"],
      ["kill-2", "Jak gól do šibenice pičo! Další pražák dole, Baník!"],
      ["kill-3", "Vesta ti byla k hovnu ty cype, čistej průraz do piči."],
      ["ability-1", "Kotel kurva! Teď vám to nasypu skrz vestu ty cypi!"],
      ["ability-2", "Kotel pičo, před chacharem se neschováš ty cype!"],
      ["downed-1", "Kurva dostal sem to do piči! Self-rez chachara ty cype!"],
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
