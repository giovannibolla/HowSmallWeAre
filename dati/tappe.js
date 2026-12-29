"use strict";
/* Contenuti del viaggio: tappe, scale reali, posizione dei bersagli.

   larghezza: metri reali coperti dall'immagine da bordo a bordo.
   bersaglio: punto [x, y in frazioni] dell'immagine del genitore in cui si trova questa tappa.
   adatta:    "copri" riempie lo schermo, "intera" mostra tutto l'oggetto su fondo nero.
   ingrandimento: quante volte si ingrandisce il genitore prima di arrivare qui. Si imposta quando
              l'oggetto è già disegnato nel genitore, così le due immagini combaciano.
   etichetta: da che parte del segno scrivere il nome: "lato" (a destra se c'è posto), "sinistra", "sotto".
   fuoco:     punto dell'immagine da tenere in vista sugli schermi stretti.

   Le distanze dalla Terra delle deviazioni sono in DISTANZE, in fondo. */
const TAPPE = (() => {
  const AL = 9.4607e15;       // anno luce
  const UA = 1.495979e11;     // unità astronomica
  const KM = 1000;
  const ILL = "Illustrazione scientifica", SIM = "Simulazione al computer", FOTO = "Fotografia reale";
  const MAPPA = "Mappa tridimensionale", RADIO = "Immagine reale da radiotelescopi";

  const t = (id, nome, genitore, larghezza, tipo, wiki, testo, bersaglio, altro) => ({
    id, nome, genitore, larghezza, tipo, wiki: "https://it.wikipedia.org/wiki/" + wiki, testo, bersaglio,
    nota: "", adatta: "copri", principale: false, ingrandimento: null, etichetta: "lato", fuoco: null, ...altro,
  });

  const elenco = [
    t("universo", "Universo osservabile", null, 93e9 * AL, "Composizione da dati reali", "Universo_osservabile",
      "La superficie è l'orizzonte cosmologico: la luce più antica che riceviamo, partita 380.000 anni dopo il Big " +
      "Bang. Tutto quello che possiamo vedere sta dentro questa sfera, e noi siamo al centro.",
      null, {
        nota: "Il bordo è la mappa del cielo ripresa dal satellite WMAP; le galassie all'interno sono una simulazione. Da " +
          "fuori nessuno può vederlo.",
        adatta: "intera", principale: true }),
    t("rete", "Rete cosmica", "universo", 5e9 * AL, SIM, "Struttura_a_grande_scala",
      "Su scale di miliardi di anni luce le galassie non sono sparse a caso: seguono filamenti sottili che si " +
      "incrociano attorno a vuoti immensi. I punti più luminosi sono ammassi di galassie.",
      [0.5, 0.5], { nota: "Vista in prospettiva: la larghezza è indicativa.", principale: true }),
    t("superammassi", "Superammassi vicini", "rete", 2e9 * AL, MAPPA, "Superammasso_di_galassie",
      "Ogni chiazza chiara è un superammasso: decine di migliaia di galassie. Il nostro è uno dei tanti, senza " +
      "niente che lo distingua.",
      [0.6, 0.52], { nota: "Larghezza indicativa.", principale: true }),
    t("laniakea", "Laniakea", "superammassi", 6.5e8 * AL, ILL, "Laniakea",
      "In hawaiano significa «cielo incommensurabile». Le linee mostrano verso dove scorrono circa 100.000 " +
      "galassie, la nostra compresa, attirate dalla stessa regione.",
      [0.476, 0.498], { principale: true }),
    t("vergine", "Superammasso della Vergine", "laniakea", 2.6e8 * AL, MAPPA, "Superammasso_della_Vergine",
      "Un ramo periferico di Laniakea, largo circa 100 milioni di anni luce, con un centinaio di gruppi e ammassi. " +
      "Qui un puntino è una galassia intera.",
      [0.66, 0.45], { principale: true }),
    t("gruppo", "Gruppo Locale", "vergine", 1.1e7 * AL, MAPPA, "Gruppo_Locale",
      "Le galassie di casa: più di 80, quasi tutte nane. Le due spirali grandi sono Andromeda e la Via Lattea, " +
      "separate da due milioni e mezzo di anni luce.",
      [0.208, 0.402], { adatta: "intera", principale: true }),
    t("vialattea", "Via Lattea", "gruppo", 1.44e5 * AL, ILL, "Via_Lattea",
      "Centinaia di miliardi di stelle. Nessuno l'ha mai fotografata da fuori: una sonda alla velocità di Voyager 1" +
      " impiegherebbe centinaia di milioni di anni per allontanarsi abbastanza.",
      [0.729, 0.731], { adatta: "intera", principale: true, ingrandimento: 6.3 }),
    t("orione", "Braccio di Orione", "vialattea", 4e4 * AL, ILL, "Braccio_di_Orione",
      "Il Sole abita in un braccio minore, a circa 26.700 anni luce dal centro. Quasi tutte le stelle che vedi a " +
      "occhio nudo stanno in una macchiolina attorno a noi.",
      [0.5, 0.685], { principale: true }),
    t("bolla", "Bolla Locale", "orione", 2700 * AL, ILL, "Bolla_Locale",
      "Una cavità larga circa mille anni luce, scavata da una serie di supernove iniziata 14 milioni di anni fa. Il" +
      " Sole ci è finito in mezzo per caso; sulla sua superficie nascono stelle.",
      [0.5, 0.5], { nota: "Le nebulose sono in posizione indicativa.", principale: true }),
    t("nubelocale", "Nube Interstellare Locale", "bolla", 46 * AL, ILL, "Nube_Interstellare_Locale",
      "Il Sole sta attraversando una nube di gas larga circa 30 anni luce, rarefatta oltre ogni vuoto ottenibile in" +
      " laboratorio. Ci resterà per altri 10.000-20.000 anni.",
      [0.5, 0.457], { nota: "Le stelle sono ingrandite.", principale: true }),
    t("stelle", "Stelle più vicine", "nubelocale", 24 * AL, MAPPA, "Stelle_pi%C3%B9_vicine_alla_Terra",
      "Il vicinato: poche decine di stelle, quasi tutte nane rosse invisibili a occhio nudo. In mezzo, anni luce di" +
      " niente.",
      [0.5, 0.5], { nota: "Le stelle sono ingrandite: in scala sarebbero invisibili.", principale: true }),
    t("oort", "Nube di Oort", "stelle", 3.4 * AL, ILL, "Nube_di_Oort",
      "Un guscio di comete ghiacciate che arriva forse a un anno luce e mezzo dal Sole. Nessuno l'ha mai osservata:" +
      " la deduciamo dalle comete che cadono verso di noi.",
      [0.496, 0.495], { adatta: "intera", principale: true }),
    t("eliosfera", "Eliosfera", "oort", 850 * UA, ILL, "Eliosfera",
      "La bolla gonfiata dal vento solare. Voyager 1 l'ha lasciata nel 2012, dopo 35 anni di viaggio: è l'oggetto " +
      "umano più lontano di sempre.",
      [0.5, 0.5], { nota: "Larghezza indicativa.", principale: true }),
    t("kuiper", "Fascia di Kuiper", "esterno", 20 * UA, ILL, "Fascia_di_Kuiper",
      "Oltre Nettuno, tra 30 e 50 volte la distanza Terra-Sole, orbitano mondi di ghiaccio: Plutone è il più " +
      "grande. Da qui il Sole è solo una stella molto luminosa.",
      [0.45, 0.67], { nota: "Corpi molto più grandi e fitti che nella realtà. Larghezza indicativa." }),
    t("esterno", "Sistema solare esterno", "eliosfera", 96 * UA, ILL, "Sistema_solare",
      "Giove, Saturno, Urano e Nettuno, poi la fascia di Kuiper con Plutone. La luce del Sole impiega più di " +
      "quattro ore per arrivare a Nettuno.",
      [0.535, 0.55], { nota: "Pianeti ingranditi per renderli visibili.", principale: true }),
    t("fascia", "Fascia principale", "interno", 3 * UA, ILL, "Fascia_principale",
      "Tra Marte e Giove girano oltre un milione di asteroidi: il più grande, Cerere, è largo circa 950 chilometri." +
      " Dal vero sono lontanissimi tra loro: le sonde passano senza sfiorarli.",
      [0.42, 0.655], {
        nota: "Rocce molto più fitte che nella realtà. La NASA l'ha disegnata per la cintura della stella Vega: qui la luce" +
          " ha il colore del Sole.",
        fuoco: [0.617, 0.585] }),
    t("cerere", "Cerere", "fascia", 1160 * KM, FOTO, "Cerere_(astronomia)",
      "Il corpo più grande della fascia e l'unico pianeta nano del Sistema solare interno: è largo poco più di un " +
      "quarto della Luna. Giuseppe Piazzi lo scoprì da Palermo il 1º gennaio 1801, e per mezzo secolo fu " +
      "considerato un pianeta.",
      [0.617, 0.585], { nota: "Foto della sonda Dawn, maggio 2015. Le macchie chiare sono crateri recenti.", adatta: "intera" }),
    t("interno", "Sistema solare interno", "esterno", 5.8 * UA, ILL, "Sistema_solare_interno",
      "Mercurio, Venere, Terra e Marte, chiusi dentro la fascia degli asteroidi. La luce del Sole raggiunge la " +
      "Terra in otto minuti e venti.",
      [0.4977, 0.4991], { nota: "Pianeti ingranditi per renderli visibili.", principale: true, ingrandimento: 7.5, etichetta: "sotto" }),
    t("terraluna", "Terra e Luna", "interno", 56000 * KM, ILL, "Luna",
      "384.400 chilometri: nello spazio tra Terra e Luna ci starebbero 30 Terre in fila. Nessun essere umano si è " +
      "mai spinto molto oltre.",
      [0.291, 0.485], { nota: "La Luna è disegnata troppo vicina: con la Terra grande così, starebbe quasi sette schermi più a destra.", adatta: "intera", principale: true }),
    t("terra", "Terra", "terraluna", 14400 * KM, FOTO, "Terra",
      "Fotografata dall'equipaggio di Apollo 17 nel 1972. Tutte le persone mai vissute, ogni luogo di cui hai " +
      "sentito parlare: tutto qui.",
      [0.409, 0.5], { adatta: "intera", principale: true, ingrandimento: 2.2 }),

    // deviazioni
    t("hudf", "Campo ultra profondo", "universo", 4e6 * AL, FOTO, "Campo_ultra_profondo_di_Hubble",
      "Un pezzetto di cielo grande un decimo della Luna piena, che sembrava vuoto. Hubble ci ha trovato circa " +
      "10.000 galassie: la luce di alcune viaggia da 13 miliardi di anni.",
      [0.63, 0.24], { nota: "Le galassie sono a distanze molto diverse: la larghezza è indicativa." }),
    t("nodo", "Un nodo della rete", "rete", 3e8 * AL, SIM, "Filamento_di_galassie",
      "La simulazione Illustris attorno a un grande ammasso: in blu la materia oscura, in arancione il gas. Dove i " +
      "filamenti si incrociano nascono gli ammassi più massicci.",
      [0.31, 0.66]),
    t("m87", "Galassia M87", "vergine", 1.2e5 * AL, FOTO, "Galassia_Virgo_A",
      "Una gigante ellittica al centro dell'Ammasso della Vergine. Il filo azzurro è un getto di plasma lungo " +
      "migliaia di anni luce, sparato dal buco nero centrale.",
      [0.7, 0.375]),
    t("m87bh", "Buco nero di M87", "m87", 2100 * UA, RADIO, "Galassia_Virgo_A",
      "La prima immagine di un buco nero, pubblicata il 10 aprile 2019. Pesa miliardi di volte il Sole; l'anello è " +
      "gas rovente che gli gira attorno.",
      [0.5, 0.5], { nota: "I colori rappresentano onde radio.", adatta: "intera" }),
    t("andromeda", "Andromeda", "gruppo", 2.1e5 * AL, FOTO, "Galassia_di_Andromeda",
      "La vedi a occhio nudo da un cielo buio, ed è lontana due milioni e mezzo di anni luce: la luce che ti arriva" +
      " è partita prima che esistesse la nostra specie.",
      [0.291, 0.281], { ingrandimento: 6.1 }),
    t("sgra", "Sagittarius A*", "vialattea", 0.85 * UA, RADIO, "Sagittarius_A*",
      "Il buco nero al centro della Via Lattea: circa 4 milioni di masse solari in uno spazio più piccolo " +
      "dell'orbita di Mercurio.",
      [0.5, 0.5], { nota: "I colori rappresentano onde radio.", adatta: "intera" }),
    t("m42", "Nebulosa di Orione", "bolla", 12 * AL, FOTO, "Nebulosa_di_Orione",
      "Un vivaio di stelle a circa 1.500 anni luce, visibile a occhio nudo nella Spada di Orione. Dentro ci sono " +
      "migliaia di stelle appena nate.",
      [0.2, 0.7]),
    t("pilastri", "Pilastri della Creazione", "orione", 5 * AL, FOTO, "Pilastri_della_Creazione",
      "Colonne di gas e polvere alte alcuni anni luce, nella Nebulosa Aquila. Al loro interno si formano nuove " +
      "stelle.",
      [0.455, 0.29]),
    t("granchio", "Nebulosa Granchio", "orione", 12 * AL, FOTO, "Nebulosa_Granchio",
      "Quel che resta di una stella esplosa: gli astronomi cinesi la videro il 4 luglio 1054. I gas si espandono " +
      "ancora a 1.500 chilometri al secondo.",
      [0.511, 0.727]),
    t("proxima", "Proxima Centauri", "stelle", 44 * UA, FOTO, "Proxima_Centauri",
      "La stella più vicina al Sole: 4,24 anni luce. Voyager 1, alla sua velocità, impiegherebbe più di 70.000 anni" +
      " per coprire quella distanza.",
      [0.503, 0.7], { nota: "Il bagliore e i raggi sono effetti del telescopio Hubble: la stella vera è un punto. Larghezza indicativa.", adatta: "intera" }),
    t("plutone", "Plutone", "esterno", 2750 * KM, FOTO, "Plutone_(astronomia)",
      "Più piccolo della Luna. La sonda New Horizons ci è arrivata nel 2015 dopo nove anni e mezzo, e ha trovato " +
      "questo cuore di azoto ghiacciato.",
      [0.247, 0.529], { adatta: "intera" }),
    t("saturno", "Saturno", "esterno", 3.2e5 * KM, FOTO, "Saturno_(astronomia)",
      "Gli anelli visibili sono larghi circa 270.000 chilometri ma spessi, in gran parte, solo decine di metri. " +
      "Foto della sonda Cassini.",
      [0.377, 0.522], { adatta: "intera" }),
    t("giove", "Giove", "esterno", 1.66e5 * KM, FOTO, "Giove_(astronomia)",
      "Pesa due volte e mezzo tutti gli altri pianeti messi insieme. La Grande Macchia Rossa è una tempesta più " +
      "larga della Terra.",
      [0.574, 0.479], { adatta: "intera" }),
    t("marte", "Marte", "interno", 8100 * KM, FOTO, "Marte_(astronomia)",
      "Largo circa la metà della Terra. Il rosso è ossido di ferro: ruggine. Foto della sonda europea Rosetta.",
      [0.703, 0.525], { adatta: "intera" }),
    t("sole", "Sole", "interno", 1.75e6 * KM, FOTO, "Sole",
      "Contiene il 99,86% della massa del Sistema solare. In fila lungo il suo diametro ci starebbero 109 Terre.",
      [0.497, 0.5], { nota: "Ripresa in ultravioletto: il colore arancione è aggiunto.", adatta: "intera" }),
    t("luna", "Luna", "terraluna", 3850 * KM, FOTO, "Luna",
      "L'unico altro mondo su cui abbiamo camminato: dodici persone, tra il 1969 e il 1972. Le macchie scure sono " +
      "pianure di lava antica.",
      [0.777, 0.5], { adatta: "intera" }),

    // galassie
    t("webbdeep", "Primo campo profondo di Webb", "universo", 2.5e6 * AL, FOTO, "SMACS_J0723.3-7327",
      "La prima immagine a colori del telescopio Webb, pubblicata nel luglio 2022: un pezzo di cielo coperto da un " +
      "granello di sabbia tenuto a braccio teso. Quasi ogni macchia di luce è una galassia.",
      [0.36, 0.73], { nota: "Le galassie sono a distanze molto diverse: la larghezza è indicativa." }),
    t("abell370", "Ammasso Abell 370", "rete", 2.1e6 * AL, FOTO, "Abell_370",
      "Centinaia di galassie tenute insieme dalla gravità. La loro massa piega la luce delle galassie più lontane e" +
      " la stira in archi luminosi.",
      [0.73, 0.3], { nota: "Larghezza e posizione indicative." }),
    t("hoag", "Oggetto di Hoag", "superammassi", 1.9e5 * AL, FOTO, "Oggetto_di_Hoag",
      "Un anello quasi perfetto di stelle giovani e azzurre attorno a un nucleo di stelle vecchie. Come si sia " +
      "formato non è ancora chiaro.",
      [0.72, 0.33], { nota: "Posizione indicativa." }),
    t("ngc1300", "Galassia NGC 1300", "laniakea", 1.05e5 * AL, FOTO, "NGC_1300",
      "Una spirale barrata: i bracci non partono dal centro ma dalle estremità di una barra di stelle. Anche la Via" +
      " Lattea ha una barra.",
      [0.56, 0.7], { nota: "Posizione indicativa." }),
    t("sombrero", "Galassia Sombrero", "vergine", 8.2e4 * AL, FOTO, "Galassia_Sombrero",
      "La vediamo quasi di taglio: la falda del cappello è un anello di polvere scura, la cupola un enorme " +
      "rigonfiamento di stelle.",
      [0.553, 0.215], { nota: "Posizione indicativa." }),
    t("m51", "Galassia Vortice", "vergine", 8e4 * AL, FOTO, "M51_(astronomia)",
      "La prima in cui si riconobbe una forma a spirale, nel 1845. La piccola compagna in alto le passa accanto e " +
      "con la sua gravità ne modella i bracci.",
      [0.495, 0.345]),
    t("m101", "Galassia Girandola", "vergine", 8e4 * AL, FOTO, "Galassia_Girandola",
      "Una spirale vista di fronte, più larga della Via Lattea: qui ne vedi solo la parte centrale. Le macchie rosa" +
      " sono nubi in cui nascono stelle.",
      [0.397, 0.386]),
    t("cena", "Centaurus A", "vergine", 9e4 * AL, FOTO, "NGC_5128",
      "Una galassia ellittica che ne ha inghiottita un'altra: resta la fascia di polvere al centro. I getti " +
      "arancioni partono dal suo buco nero.",
      [0.346, 0.333], { nota: "Larghezza indicativa." }),
    t("m82", "Galassia Sigaro", "vergine", 2.8e4 * AL, FOTO, "Galassia_Sigaro",
      "Forma stelle molto più in fretta della Via Lattea. I pennacchi rossi sono idrogeno soffiato via dalle " +
      "esplosioni di supernova.",
      [0.413, 0.472]),
    t("antenne", "Galassie Antenne", "vergine", 6e4 * AL, FOTO, "Galassie_Antenne",
      "Due spirali che si stanno scontrando da centinaia di milioni di anni. Tra 4-5 miliardi di anni potrebbe " +
      "succedere anche a noi con Andromeda.",
      [0.728, 0.74], { nota: "Posizione indicativa." }),
    t("m33", "Galassia del Triangolo", "gruppo", 4.5e4 * AL, FOTO, "Galassia_del_Triangolo",
      "La terza galassia del Gruppo Locale, a 2,7 milioni di anni luce. Con un cielo molto buio c'è chi riesce a " +
      "vederla a occhio nudo.",
      [0.163, 0.423]),
    t("lmc", "Grande Nube di Magellano", "gruppo", 3.6e4 * AL, FOTO, "Grande_Nube_di_Magellano",
      "Una galassia satellite della Via Lattea, a 160.000 anni luce. Dall'emisfero australe sembra un pezzo " +
      "staccato della Via Lattea.",
      [0.721, 0.82], { nota: "Ripresa in infrarosso.", etichetta: "sinistra" }),
    t("smc", "Piccola Nube di Magellano", "gruppo", 1.3e4 * AL, FOTO, "Piccola_Nube_di_Magellano",
      "Un'altra compagna della Via Lattea, a 200.000 anni luce. Studiandone le stelle variabili, Henrietta Leavitt " +
      "trovò nel 1912 il modo di misurare le distanze tra galassie.",
      [0.748, 0.825], { nota: "Larghezza indicativa." }),

    // nubi e nebulose
    t("tarantola", "Nebulosa Tarantola", "lmc", 340 * AL, FOTO, "Nebulosa_Tarantola",
      "Il più grande vivaio di stelle del Gruppo Locale. Se fosse vicina come la Nebulosa di Orione, di notte " +
      "getterebbe ombre.",
      [0.344, 0.388], { nota: "Ripresa in infrarosso dal telescopio Webb." }),
    t("carena", "Nebulosa della Carena", "orione", 16 * AL, FOTO, "Nebulosa_della_Carena",
      "Le «scogliere cosmiche»: il bordo di una cavità scavata dalla radiazione di stelle giovanissime. Le vette " +
      "più alte misurano circa 7 anni luce.",
      [0.703, 0.41], { nota: "Ripresa in infrarosso dal telescopio Webb." }),
    t("laguna", "Nebulosa Laguna", "orione", 70 * AL, FOTO, "Nebulosa_Laguna",
      "Una nube di idrogeno a oltre 4.000 anni luce, accesa dalle stelle nate al suo interno. Si intravede a occhio" +
      " nudo nel Sagittario.",
      [0.489, 0.357]),
    t("anello", "Nebulosa Anello", "orione", 1.3 * AL, FOTO, "Nebulosa_Anello",
      "Una stella simile al Sole, alla fine della vita, ha soffiato via i suoi strati esterni. Al Sole capiterà tra" +
      " circa 5 miliardi di anni.",
      [0.443, 0.459], { etichetta: "sinistra" }),
    t("cavallo", "Nebulosa Testa di Cavallo", "bolla", 13 * AL, FOTO, "Nebulosa_Testa_di_Cavallo",
      "La sagoma è polvere fredda e densa, che nasconde la luce rossa dell'idrogeno alle sue spalle. Dista circa " +
      "1.400 anni luce.",
      [0.13, 0.6], { nota: "Larghezza indicativa." }),
    t("elica", "Nebulosa Elica", "bolla", 5.5 * AL, FOTO, "Nebulosa_Elica",
      "Una delle nebulose planetarie più vicine, a circa 650 anni luce: i gas espulsi da una stella morente, che al" +
      " centro lascia una nana bianca.",
      [0.47, 0.8]),
    t("rhoofi", "Nube di Rho Ophiuchi", "bolla", 0.7 * AL, FOTO, "Nube_di_Rho_Ophiuchi",
      "La regione di formazione stellare più vicina a noi, a 390 anni luce. I getti rossi escono da stelle ancora " +
      "avvolte nel loro bozzolo.",
      [0.615, 0.375], { nota: "Ripresa in infrarosso dal telescopio Webb." }),
    t("pleiadi", "Pleiadi", "bolla", 13 * AL, FOTO, "Pleiadi_(astronomia)",
      "Un ammasso di oltre mille stelle giovani; a occhio nudo se ne contano sei o sette. Il velo azzurro è una " +
      "nube di polvere che stanno attraversando.",
      [0.365, 0.545], { nota: "Larghezza indicativa." }),

    // pianeti
    t("urano", "Urano", "esterno", 6.3e4 * KM, FOTO, "Urano_(astronomia)",
      "Ruota coricato su un fianco: ogni polo passa 42 anni al sole e 42 al buio. L'unica sonda che l'abbia " +
      "visitato è Voyager 2, nel 1986.",
      [0.523, 0.398], { adatta: "intera" }),
    t("nettuno", "Nettuno", "esterno", 5.7e4 * KM, FOTO, "Nettuno_(astronomia)",
      "Il pianeta più lontano, scoperto nel 1846 facendo i conti prima di guardare nel telescopio. I venti superano" +
      " i 2.000 chilometri all'ora.",
      [0.662, 0.382], { adatta: "intera" }),
    t("mercurio", "Mercurio", "interno", 5450 * KM, FOTO, "Mercurio_(astronomia)",
      "Il pianeta più piccolo, poco più grande della Luna. Di giorno arriva a 430 gradi, di notte scende a 180 " +
      "sotto zero.",
      [0.4, 0.465], { adatta: "intera" }),
    t("venere", "Venere", "interno", 15300 * KM, FOTO, "Venere_(astronomia)",
      "Grande quasi come la Terra, ma con 465 gradi al suolo: un effetto serra senza freni. Le nubi, di acido " +
      "solforico, nascondono tutto.",
      [0.539, 0.425], { adatta: "intera" }),

    // sonde e satelliti artificiali
    t("voyager", "Voyager 1", "eliosfera", 0.02 * KM, "Modello al computer", "Voyager_1",
      "Partita nel 1977, è l'oggetto umano più lontano: circa un giorno luce da noi. Porta un disco d'oro con suoni" +
      " e saluti dalla Terra.",
      [0.37, 0.4], { nota: "Posizione indicativa.", adatta: "intera" }),
    t("newhorizons", "New Horizons", "esterno", 0.003 * KM, "Modello al computer", "New_Horizons",
      "Ha fotografato Plutone nel 2015 e poi Arrokoth, il mondo più lontano mai visitato. È grande come un " +
      "pianoforte a coda e continua ad allontanarsi.",
      [0.88, 0.6], { nota: "Posizione indicativa.", adatta: "intera" }),
    t("parker", "Parker Solar Probe", "sole", 0.01 * KM, ILL, "Parker_Solar_Probe",
      "L'oggetto più veloce mai costruito: oltre 690.000 chilometri all'ora. Nel dicembre 2024 è passata a 6 " +
      "milioni di chilometri dal Sole.",
      [0.17, 0.84], { nota: "Il Sole è disegnato troppo vicino. Larghezza indicativa." }),
    t("webb", "Telescopio James Webb", "terraluna", 0.03 * KM, ILL, "Telescopio_spaziale_James_Webb",
      "Lo specchio dorato misura 6,5 metri; lo schermo solare è grande come un campo da tennis. Osserva in " +
      "infrarosso, da un milione e mezzo di chilometri.",
      [0.9, 0.78], { nota: "Nella tappa precedente sta troppo vicino: in realtà è quattro volte più lontano della Luna." }),
    t("satelliti", "Satelliti e detriti", "terraluna", 0.04 * KM, SIM, "Detrito_spaziale",
      "Due satelliti si scontrano e diventano migliaia di schegge. Attorno alla Terra ce ne sono già oltre un " +
      "milione più grandi di un centimetro: a quelle velocità, ognuna colpisce come una bomba a mano.",
      [0.52, 0.29], { nota: "Simulazione dell'Agenzia spaziale europea. Larghezza indicativa.", fuoco: [0.7, 0.7] }),
    t("gps", "Satellite GPS", "terraluna", 0.02 * KM, ILL, "GPS",
      "Una trentina di satelliti a 20.200 chilometri di quota, ciascuno con orologi atomici a bordo. Il telefono " +
      "calcola dove sei dal ritardo dei loro segnali.",
      [0.86, 0.24], { nota: "Larghezza indicativa." }),
    t("iss", "Stazione spaziale internazionale", "terra", 0.115 * KM, FOTO, "Stazione_spaziale_internazionale",
      "Larga 109 metri, quasi un campo da calcio, a circa 400 chilometri di quota. Fa un giro della Terra ogni 90 " +
      "minuti: chi è a bordo vede sedici albe al giorno.",
      [0.832, 0.168]),
    t("hubble", "Telescopio Hubble", "terra", 0.016 * KM, FOTO, "Telescopio_spaziale_Hubble",
      "In orbita dal 1990, è grande come un autobus. Molte delle galassie e nebulose di questo viaggio le ha " +
      "fotografate lui.",
      [0.973, 0.417], { adatta: "intera" }),
    t("sputnik", "Sputnik 1", "terra", 0.0017 * KM, "Fotografia di una replica", "Sputnik_1",
      "Il primo satellite artificiale, lanciato il 4 ottobre 1957: una sfera di 58 centimetri con quattro antenne. " +
      "Trasmise un bip per tre settimane.",
      [0.885, 0.77], { nota: "Rientrò nell'atmosfera nel gennaio 1958.", adatta: "intera" }),
    t("roadster", "Tesla Roadster", "interno", 0.004 * KM, FOTO, "Volo_inaugurale_del_Falcon_Heavy",
      "L'auto di Elon Musk, lanciata il 6 febbraio 2018 con il manichino Starman al volante. Da allora gira attorno" +
      " al Sole: un giro ogni 18 mesi circa, spingendosi oltre l'orbita di Marte.",
      [0.388, 0.571], { nota: "Foto scattata poche ore dopo il lancio, ancora vicino alla Terra. Posizione indicativa.", fuoco: [0.77, 0.6] }),

    // anelli, lune, polveri, aurora
    t("anelli", "Anelli di Saturno", "saturno", 7000 * KM, FOTO, "Anelli_di_Saturno",
      "Un pezzo dell'anello B, il più denso. Ogni riga è una corsia di blocchi di ghiaccio, da granelli a massi " +
      "grandi come case; le più sottili al centro sono larghe 40 chilometri.",
      [0.81, 0.5], { nota: "Tra le foto a colori più dettagliate mai scattate agli anelli, dalla sonda Cassini." }),
    t("io", "Io", "giove", 4190 * KM, FOTO, "Io_(astronomia)",
      "Il mondo più vulcanico del Sistema solare, con oltre 300 vulcani attivi. La gravità di Giove e delle altre " +
      "lune lo impasta di continuo e lo tiene rovente.",
      [0.93, 0.13], { nota: "Le lune sono molto più lontane da Giove di così.", adatta: "intera" }),
    t("europa", "Europa", "giove", 3360 * KM, FOTO, "Europa_(astronomia)",
      "Sotto la crosta di ghiaccio c'è quasi certamente un oceano salato, con più acqua di tutti i mari della " +
      "Terra. È uno dei posti migliori dove cercare vita.",
      [0.93, 0.87], { nota: "Le lune sono molto più lontane da Giove di così.", adatta: "intera" }),
    t("ganimede", "Ganimede", "giove", 6150 * KM, FOTO, "Ganimede_(astronomia)",
      "La luna più grande del Sistema solare: supera Mercurio. È l'unica con un campo magnetico proprio, e ha " +
      "persino le sue aurore.",
      [0.07, 0.87], { nota: "Le lune sono molto più lontane da Giove di così.", adatta: "intera" }),
    t("callisto", "Callisto", "giove", 5350 * KM, FOTO, "Callisto_(astronomia)",
      "Una delle superfici più antiche e craterizzate che conosciamo: quasi nulla la rinnova da 4 miliardi di anni." +
      " I punti chiari sono ghiaccio scoperto dagli impatti.",
      [0.11, 0.13], { nota: "Le lune sono molto più lontane da Giove di così.", adatta: "intera" }),
    t("kordylewski", "Nubi di Kordylewski", "terraluna", 50000 * KM, "Fotografia in luce polarizzata", "Nubi_di_Kordylewski",
      "Due nubi di polvere che accompagnano la Luna lungo la sua orbita, così tenui che per decenni si è dubitato " +
      "che esistessero. Le vide Kazimierz Kordylewski; una misura del 2018 ne ha dato la conferma.",
      [0.6, 0.84], { nota: "Contrasto molto rafforzato: più chiaro vuol dire più polvere. Larghezza e posizione indicative." }),
    t("aurora", "Aurora boreale", "terra", 1500 * KM, FOTO, "Aurora_polare",
      "Particelle del vento solare, guidate dal campo magnetico, accendono l'aria a oltre 100 chilometri di quota. " +
      "Il verde e il rosso sono ossigeno. Foto di Scott Kelly dalla Stazione spaziale, sopra il Canada, nel 2016.",
      [0.47, 0.07], { nota: "Il Polo Nord, da questa foto della Terra, è appena oltre l'orizzonte. Larghezza indicativa." }),

    // stelle vicine e fascia di Kuiper
    t("alfacen", "Alfa Centauri", "nubelocale", 16 * UA, FOTO, "Alfa_Centauri",
      "Due stelle simili al Sole che si girano attorno in 80 anni. Insieme alla piccola Proxima Centauri formano il" +
      " sistema stellare più vicino a noi.",
      [0.5795, 0.575], { nota: "I raggi sono un effetto del telescopio Hubble. Larghezza indicativa." }),
    t("sirio", "Sirio", "nubelocale", 20 * UA, ILL, "Sirio",
      "La stella più brillante del cielo notturno. Ha una compagna quasi invisibile, il puntino azzurro: una nana " +
      "bianca grande come la Terra e pesante come il Sole.",
      [0.3795, 0.644], { nota: "Larghezza indicativa." }),
    t("arrokoth", "Arrokoth", "kuiper", 41 * KM, FOTO, "486958_Arrokoth",
      "Il mondo più lontano mai visitato: New Horizons lo ha sorvolato il 1º gennaio 2019. È lungo 36 chilometri: " +
      "due corpi che si sono uniti piano, rimasti quasi intatti da oltre 4 miliardi di anni.",
      [0.4556, 0.4177], { nota: "Posizione indicativa.", adatta: "intera" }),
  ];

  /* Distanza dalla Terra: metri, oppure [metri, parole da scrivere prima], oppure un testo.
     Chi manca eredita quella del genitore (le lune di Giove stanno dove sta Giove). Le tappe principali contengono
     la Terra: per loro la pagina calcola quanto è lontano il bordo dell'immagine.
     Le galassie lontanissime sono alla distanza di oggi, che per l'espansione supera gli anni di viaggio della luce. */
  const DISTANZE = {
    hudf: [30e9 * AL, "fino a"], webbdeep: 5.1e9 * AL, abell370: 4.8e9 * AL, nodo: "nessuna: è una simulazione",
    hoag: 600e6 * AL, ngc1300: 69e6 * AL, m87: 52e6 * AL, sombrero: 31e6 * AL, m51: 31e6 * AL, m101: 21e6 * AL,
    cena: 12e6 * AL, m82: 12e6 * AL, antenne: 45e6 * AL, andromeda: 2.5e6 * AL, m33: 2.7e6 * AL, lmc: 160e3 * AL,
    smc: 200e3 * AL, sgra: 26700 * AL, carena: 7500 * AL, pilastri: 7000 * AL, granchio: 6500 * AL, laguna: 4100 * AL,
    anello: 2300 * AL, m42: 1500 * AL, cavallo: 1400 * AL, elica: 650 * AL, pleiadi: 440 * AL, rhoofi: 390 * AL,
    proxima: 4.24 * AL, alfacen: 4.37 * AL, sirio: 8.6 * AL, voyager: [173.5 * UA, "circa"],
    newhorizons: [65 * UA, "circa"], kuiper: [44 * UA, "in media"], arrokoth: [44.5 * UA, "in media"],
    plutone: [39.5 * UA, "in media"], nettuno: [30.1 * UA, "in media"], urano: [19.2 * UA, "in media"],
    saturno: [9.6 * UA, "in media"], giove: [5.2 * UA, "in media"], marte: [1.7 * UA, "in media"],
    venere: [1.14 * UA, "in media"], mercurio: [1.04 * UA, "in media"], sole: UA, fascia: [2.8 * UA, "in media"],
    roadster: [1.7 * UA, "in media"], terraluna: "1,3 secondi luce fino alla Luna", luna: 384400 * KM,
    kordylewski: 384400 * KM, webb: 1.5e6 * KM, gps: 20200 * KM, satelliti: 800 * KM, hubble: 500 * KM, iss: 400 * KM,
    sputnik: "tra 215 e 939 km", aurora: [100 * KM, "oltre"],
  };
  const perId = new Map(elenco.map((x) => [x.id, x]));
  for (const x of elenco) {
    if (x.principale && !(x.id in DISTANZE)) continue;
    let y = x;
    while (!(y.id in DISTANZE)) y = perId.get(y.genitore);
    x.lontano = DISTANZE[y.id];
  }
  return elenco;
})();
