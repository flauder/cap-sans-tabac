/*
 * Cap sans tabac 2.0 — contenu éditorial
 * Règle : aucune durée ni aucun chiffre de santé sans source officielle ou étude de référence.
 * Les textes qualitatifs reprennent l'OMS, le CDC, le NHS, l'Assurance Maladie et Tabac Info Service.
 */
"use strict";

SOURCES.doll = { name: "Doll et al., BMJ 2004", url: "https://doi.org/10.1136/bmj.38142.554479.AE" };
SOURCES.critchley = { name: "Critchley et Capewell, JAMA 2003", url: "https://research.lstmed.ac.uk/en/publications/mortality-risk-reduction-associated-with-smoking-cessation-in-pat-2/" };
SOURCES.cosgrove = { name: "Cosgrove et al., 2009", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC2796827/" };
SOURCES.ameli = { name: "Service-Public.fr", url: "https://www.service-public.gouv.fr/particuliers/vosdroits/F21760" };

/* Systèmes du corps : chaque étape est un repère documenté. La couleur d'un organe suit les repères franchis, jamais une mesure. */
const SYSTEMS = [
  { id: "heart", name: "Cœur", color: "#e8576b", stages: [
    { h: 20 / 60, t: "Fréquence cardiaque et tension commencent à baisser", s: ["oms"] },
    { h: 24, t: "Le risque d'infarctus commence à baisser", s: ["tis"] },
    { h: 24 * 14, t: "La circulation s'améliore", s: ["oms"] },
    { h: 24 * 84, t: "Fin de la période d'amélioration circulatoire de 2 à 12 semaines", s: ["oms"] },
    { h: 24 * 365.25, t: "Risque coronarien environ deux fois plus faible que si tu fumais", s: ["oms", "nhs"] },
    { h: 24 * 365.25 * 15, t: "Risque coronarien proche de celui d'un non-fumeur", s: ["oms", "cdc"] }
  ] },
  { id: "lungs", name: "Poumons", color: "#f29a8e", stages: [
    { h: 24, t: "Les poumons commencent à éliminer mucus et résidus", s: ["tis"] },
    { h: 72, t: "Les bronches se relâchent, respirer devient plus facile", s: ["tis", "nhs"] },
    { h: 24 * 14, t: "La fonction pulmonaire commence à augmenter", s: ["oms"] },
    { h: 24 * 30.4375, t: "Début de la baisse de la toux et de l'essoufflement", s: ["oms"] },
    { h: 24 * 30.4375 * 9, t: "Toux et essoufflement nettement diminués, cils bronchiques actifs", s: ["oms", "nhs", "tis"] },
    { h: 24 * 365.25 * 10, t: "Risque de cancer du poumon environ moitié de celui d'un fumeur", s: ["oms"] }
  ] },
  { id: "blood", name: "Sang et oxygène", color: "#d63c55", stages: [
    { h: 8, t: "Monoxyde de carbone divisé par deux", s: ["tis", "nhs"] },
    { h: 12, t: "Monoxyde de carbone revenu à la normale selon l'OMS", s: ["oms"] },
    { h: 48, t: "Monoxyde de carbone au niveau d'un non-fumeur selon le NHS", s: ["nhs"] }
  ] },
  { id: "brain", name: "Cerveau", color: "#a993e6", stages: [
    { h: 72, t: "Le sevrage atteint souvent son intensité maximale, puis décroît", s: ["nhsw"] },
    { h: 24 * 7, t: "Le plus dur du sevrage est souvent passé", s: ["nhsw"] },
    { h: 24 * 28, t: "Durée moyenne du sevrage atteinte (3 à 4 semaines)", s: ["nhsw"] },
    { h: 24 * 42, t: "En moyenne, moins d'anxiété et de stress qu'en continuant", s: ["cochrane"] },
    { h: 24 * 84, t: "Récepteurs nicotiniques revenus au niveau d'un non-fumeur (6 à 12 semaines)", s: ["cosgrove"] }
  ] },
  { id: "senses", name: "Goût et odorat", color: "#e6c47c", stages: [
    { h: 48, t: "Le goût et l'odorat peuvent commencer à revenir", s: ["tis", "nhs"] }
  ] }
];

/* Fiches détaillées par fonction (qualitatives, prudentes) */
const ORGAN_SHEETS = {
  heart: { title: "Cœur et artères", items: ["Fréquence cardiaque et tension plus basses", "Plus de monoxyde de carbone pour priver le cœur d'oxygène", "Paroi des vaisseaux qui fonctionne mieux", "Sang moins enclin à former des caillots", "Risque d'infarctus, d'AVC et d'artérite en baisse au fil des années"] },
  lungs: { title: "Poumons et bronches", items: ["Cils bronchiques qui reprennent leur nettoyage", "Moins de toux et d'essoufflement au fil des mois", "Meilleure tolérance à l'effort", "Moins d'infections respiratoires", "Dégradation de la fonction pulmonaire ralentie"], note: "Les lésions déjà installées, comme l'emphysème, ne sont pas toujours réversibles. L'arrêt ralentit leur progression." },
  blood: { title: "Sang et oxygène", items: ["Hémoglobine libérée du monoxyde de carbone", "Organes et muscles mieux oxygénés", "Moins de fatigue liée au manque d'oxygène"] },
  brain: { title: "Cerveau et dépendance", items: ["Sortie progressive de la dépendance", "Envies de moins en moins fréquentes", "Concentration qui se stabilise après le sevrage", "Moins d'anxiété et de stress en moyenne après 6 semaines"], note: "La cigarette donne l'impression de calmer le stress. Elle soulage surtout le manque qu'elle a elle-même créé." },
  senses: { title: "Goût et odorat", items: ["Aliments mieux appréciés", "Odeurs mieux perçues", "Haleine plus fraîche"] }
};

const VISIBLE_BENEFITS = [
  ["Haleine", "Plus fraîche"], ["Odeur", "Plus d'odeur de tabac sur toi ni sur tes vêtements"], ["Dents", "Moins de nouvelles taches"],
  ["Gencives", "Meilleure santé"], ["Teint", "Peau moins terne"], ["Goût", "Aliments mieux appréciés"],
  ["Sport", "Meilleure endurance"], ["Liberté", "Plus de pauses ni de trajets organisés autour de la cigarette"]
];

const WITHDRAWAL = [
  ["Irritabilité", "Adaptation à l'absence de nicotine"], ["Fatigue", "Le corps se réorganise"],
  ["Concentration difficile", "Fréquente pendant le sevrage"], ["Appétit en hausse", "Le goût revient, le geste manque"],
  ["Sommeil perturbé", "Temporaire pendant le sevrage"], ["Toux passagère", "Les bronches recommencent à se nettoyer"],
  ["Anxiété", "Symptôme possible du manque"], ["Constipation", "Le transit s'adapte"]
];

const DISEASES = [
  ["Infarctus", "Baisse importante du risque"], ["AVC", "Baisse progressive du risque"], ["Cancer du poumon", "Risque fortement réduit avec les années"],
  ["Cancers de la bouche, de la gorge, du larynx", "Risque en baisse"], ["Cancers de l'œsophage, de la vessie, du rein, du pancréas", "Risque en baisse"],
  ["BPCO", "Dégradation pulmonaire ralentie"], ["Artérite des jambes", "Risque vasculaire en baisse"], ["Maladies des gencives", "Meilleure santé buccale"]
];

/* Doll et al., BMJ 2004 : médecins britanniques nés entre 1900 et 1930 */
const LIFE_GAIN = [{ age: 30, years: 10 }, { age: 40, years: 9 }, { age: 50, years: 6 }, { age: 60, years: 3 }];

/* Faits vérifiés, un par jour */
const FACTS = [
  { t: "Arrêter vers 40 ans fait gagner en moyenne environ 9 ans d'espérance de vie ; vers 30 ans, environ 10 ans.", s: ["doll"] },
  { t: "Une envie de fumer dure en général quelques minutes. Si tu laisses passer la vague, elle redescend.", s: ["nhsw"] },
  { t: "Les récepteurs du cerveau multipliés par la nicotine reviennent au niveau d'un non-fumeur en 6 à 12 semaines.", s: ["cosgrove"] },
  { t: "Après un problème cardiaque, arrêter de fumer réduit d'environ un tiers le risque de décès.", s: ["critchley"] },
  { t: "Un an après l'arrêt, le risque de maladie coronarienne est environ deux fois plus faible que si tu fumais encore.", s: ["oms"] },
  { t: "Dix ans après l'arrêt, le risque de cancer du poumon est environ moitié de celui d'un fumeur.", s: ["oms"] },
  { t: "En 8 heures, le monoxyde de carbone dans ton sang est divisé par deux.", s: ["tis", "nhs"] },
  { t: "Entre 3 et 9 mois, la fonction pulmonaire peut gagner jusqu'à 10 %.", s: ["nhs"] },
  { t: "Après au moins 6 semaines sans fumer, on observe en moyenne moins d'anxiété et de stress.", s: ["cochrane"] },
  { t: "Le sevrage dure en moyenne trois à quatre semaines. Ce que tu ressens maintenant est temporaire.", s: ["nhsw"] },
  { t: "Tabac Info Service accompagne gratuitement au 39 89, du lundi au samedi de 8 h à 20 h, avec un tabacologue.", s: ["tis"] },
  { t: "Les substituts nicotiniques de la liste officielle sont remboursés à 65 % sur prescription médicale.", s: ["ameli"] },
  { t: "Le goût et l'odorat peuvent commencer à revenir dès 48 heures.", s: ["tis"] },
  { t: "Entre 2 et 12 semaines, la circulation s'améliore : marcher vite devient plus facile.", s: ["oms"] },
  { t: "Quinze ans après l'arrêt, le risque coronarien rejoint presque celui d'un non-fumeur.", s: ["oms", "cdc"] },
  { t: "La fumée laisse des résidus sur les textiles et dans la voiture. Ne plus fumer protège aussi ton entourage.", s: ["cdc"] }
];

/* Programme de 30 jours : une leçon par jour, débloquée au fil du parcours */
const PROGRAM = [
  { t: "Les premières heures", b: "Une envie monte, atteint un pic puis redescend en quelques minutes. Tu n'as pas à lutter des heures : seulement à traverser chaque vague.", a: "Ouvre l'aide « J'ai envie de fumer » à la prochaine envie et laisse tourner le minuteur." },
  { t: "Repère tes déclencheurs", b: "Café, fin de repas, stress, voiture : chaque cigarette était accrochée à un moment. Les connaître, c'est pouvoir les préparer.", a: "Note dans ton journal les trois moments où l'envie a été la plus forte aujourd'hui." },
  { t: "Le café sans cigarette", b: "Le duo café-cigarette est l'un des réflexes les plus solides. Changer le décor suffit souvent à le casser.", a: "Bois ton café ailleurs que d'habitude, ou remplace-le par un thé pendant quelques jours." },
  { t: "Après les repas", b: "La fin du repas est un moment à risque. Le corps attend le signal habituel de « fin ».", a: "Lève-toi de table dès la dernière bouchée : vaisselle, marche, brossage de dents." },
  { t: "Respirer contre le stress", b: "Fumer donnait une pause et une respiration profonde. La respiration lente garde le bénéfice sans la fumée.", a: "Fais trois cycles : inspire 4 secondes, expire 6 secondes. Répète à chaque tension." },
  { t: "Dormir pendant le sevrage", b: "Le sommeil peut être perturbé quelques semaines. C'est normal et cela passe.", a: "Évite la caféine après 16 h et garde des horaires réguliers cette semaine." },
  { t: "Première semaine", b: "Le plus dur du sevrage est souvent derrière toi. Ton corps a déjà franchi sept repères.", a: "Regarde ta chronologie santé et ton économie : c'est toi qui as fait ça." },
  { t: "L'alcool, piège numéro un", b: "L'alcool baisse la vigilance et ravive l'association avec la cigarette. Beaucoup de rechutes commencent en soirée.", a: "Pour les prochaines sorties, prévois une boisson sans alcool ou une limite claire." },
  { t: "Les substituts nicotiniques", b: "Patchs, gommes ou pastilles réduisent le manque sans la fumée. Ceux de la liste officielle sont remboursés à 65 % sur prescription.", a: "Si les envies sont fortes, parles-en à ton pharmacien ou à ton médecin pour un dosage adapté." },
  { t: "Appétit et grignotage", b: "Le goût revient et la main cherche un geste. Le corps réclame plus, c'est fréquent au début.", a: "Prépare des en-cas simples à portée de main : fruits, légumes à croquer, eau." },
  { t: "Bouger contre l'envie", b: "Quelques minutes d'activité peuvent atténuer une envie et améliorer l'humeur.", a: "Fais une marche rapide de 10 minutes aujourd'hui, au moment le plus difficile." },
  { t: "L'entourage qui fume", b: "Voir quelqu'un fumer réveille l'envie. Tu peux demander de l'aide sans te justifier.", a: "Dis à une personne proche que tu arrêtes et ce qui t'aiderait." },
  { t: "« Juste une » n'existe pas", b: "Une seule cigarette relance souvent tout le circuit de la dépendance. C'est le piège le plus fréquent.", a: "Prépare ta phrase de refus : « Non merci, j'ai arrêté. »" },
  { t: "Récompense-toi", b: "Ton économie est réelle. S'offrir quelque chose renforce le nouveau comportement.", a: "Choisis un projet dans l'onglet Argent et regarde quand tu pourras te l'offrir." },
  { t: "Un moral en dents de scie", b: "Des jours bons et moins bons alternent pendant le sevrage. Un mauvais jour n'annule rien.", a: "Note ton humeur chaque jour : tu verras la courbe remonter." },
  { t: "Deux semaines", b: "La circulation commence à s'améliorer et la fonction pulmonaire à progresser.", a: "Monte un escalier à ton rythme et compare avec tes souvenirs." },
  { t: "Les situations à risque", b: "Vacances, fêtes, conflits : les situations inhabituelles réveillent les vieux réflexes.", a: "Liste deux situations à venir et ce que tu feras à la place de fumer." },
  { t: "Les pensées pièges", b: "« Je l'ai bien mérité », « une ne changera rien » : ces pensées sont des envies déguisées.", a: "Quand une de ces phrases arrive, réponds-lui par écrit dans ton journal." },
  { t: "Ta nouvelle identité", b: "Dire « je suis non-fumeur » plutôt que « j'essaie d'arrêter » change la façon dont tu vis l'arrêt.", a: "Présente-toi aujourd'hui comme non-fumeur, au moins une fois." },
  { t: "Un écart n'est pas une rechute", b: "Si tu fumes une cigarette, ce n'est pas la fin. Le vrai risque, c'est de tout abandonner après.", a: "Si cela arrive, note-le avec « J'ai fumé » et garde ton compteur." },
  { t: "L'ennui", b: "Le temps libre que prenait la cigarette doit être rempli, sinon l'envie s'y installe.", a: "Trouve une activité de 5 minutes pour les creux : appel, lecture, jeu, rangement." },
  { t: "La voiture", b: "Les trajets étaient souvent des moments de cigarette. L'habitacle garde les associations.", a: "Nettoie ta voiture, retire l'allume-cigare et mets une musique ou un podcast." },
  { t: "Les pauses au travail", b: "La pause cigarette était aussi un moment social. Tu peux garder la pause sans la cigarette.", a: "Propose une pause café ou une courte marche à un collègue." },
  { t: "Concentration", b: "Elle peut baisser pendant le sevrage, puis se stabilise. Ton cerveau se réajuste.", a: "Travaille par blocs de 25 minutes avec une vraie pause entre chaque." },
  { t: "Le plaisir revient", b: "Goût et odorat reviennent : c'est le moment de redécouvrir des saveurs.", a: "Cuisine ou goûte un plat que tu aimes et remarque la différence." },
  { t: "La toux passagère", b: "Une toux temporaire est fréquente : les bronches se nettoient. Certains signes doivent cependant alerter.", a: "Douleur thoracique, crachats de sang, essoufflement inhabituel : consulte sans attendre." },
  { t: "Se faire aider", b: "Un accompagnement par un professionnel augmente les chances de réussite. Tabac Info Service propose un suivi gratuit par des tabacologues au 39 89.", a: "Enregistre le 39 89 dans tes contacts." },
  { t: "Préparer les trois prochains mois", b: "Le risque baisse avec le temps, mais il reste présent plusieurs mois. Anticiper protège.", a: "Écris tes trois déclencheurs principaux et ton plan pour chacun." },
  { t: "Ce que tu as appris", b: "Tu connais tes déclencheurs, tes parades et ton rythme. Cette connaissance reste acquise.", a: "Relis ton journal du premier jour et compare avec aujourd'hui." },
  { t: "Un mois", b: "Un mois sans tabac. Le sevrage moyen est derrière toi, et ton corps continue de récupérer.", a: "Célèbre ce cap avec quelque chose que ton économie t'a permis." }
];

/* Défis quotidiens : une action simple et concrète par jour */
const CHALLENGES = [
  "Range briquets, cendriers et paquets hors de ta vue",
  "Marche 15 minutes à l'heure où tu fumais le plus",
  "Écris trois raisons d'arrêter et garde-les sur toi",
  "Bois un grand verre d'eau à chaque envie aujourd'hui",
  "Remplace la pause cigarette par un appel à un proche",
  "Lave une veste qui sent encore le tabac",
  "Fais 3 cycles de respiration lente avant chaque repas",
  "Note l'heure de chaque envie de la journée",
  "Prends l'escalier au lieu de l'ascenseur",
  "Offre-toi un petit plaisir avec l'argent économisé",
  "Dis à quelqu'un que tu as arrêté",
  "Brosse-toi les dents juste après le déjeuner",
  "Change de place pour boire ton café",
  "Prépare une boîte d'en-cas sains pour les moments creux",
  "Fais une activité manuelle pendant 20 minutes",
  "Couche-toi 30 minutes plus tôt ce soir",
  "Écoute un morceau entier dès qu'une envie arrive",
  "Écris ce que tu feras de tes économies dans un an",
  "Aère ta voiture et ton logement en grand",
  "Fais un compliment à toi-même pour le chemin parcouru",
  "Note une situation difficile et comment tu l'as passée",
  "Teste une nouvelle boisson à la place du café",
  "Fais 10 minutes d'étirements le matin",
  "Évite l'alcool aujourd'hui",
  "Relis une leçon du programme",
  "Enregistre le 39 89 dans tes contacts",
  "Prends une photo de quelque chose qui te motive",
  "Remplace un trajet en voiture par la marche",
  "Prépare ta phrase de refus si on te propose une cigarette",
  "Fais le bilan de ta semaine dans l'onglet Progrès"
];

/* Badges */
const BADGES = [
  { id: "d1", label: "1 J", name: "Premier jour", desc: "24 heures sans tabac", test: (c) => c.days >= 1 },
  { id: "d3", label: "3 J", name: "Cap des 72 heures", desc: "Le pic du sevrage passé", test: (c) => c.days >= 3 },
  { id: "d7", label: "7 J", name: "Une semaine", desc: "Sept jours sans tabac", test: (c) => c.days >= 7 },
  { id: "d14", label: "14 J", name: "Deux semaines", desc: "La circulation s'améliore", test: (c) => c.days >= 14 },
  { id: "d30", label: "1 M", name: "Un mois", desc: "Trente jours sans tabac", test: (c) => c.days >= 30 },
  { id: "d90", label: "3 M", name: "Trois mois", desc: "Un trimestre de liberté", test: (c) => c.days >= 90 },
  { id: "d180", label: "6 M", name: "Six mois", desc: "Un semestre sans tabac", test: (c) => c.days >= 182.6 },
  { id: "d365", label: "1 AN", name: "Un an", desc: "Une année entière", test: (c) => c.days >= 365 },
  { id: "e50", label: "50 €", name: "Premiers euros", desc: "50 € économisés", test: (c) => c.net >= 50 },
  { id: "e200", label: "200 €", name: "Belle somme", desc: "200 € économisés", test: (c) => c.net >= 200 },
  { id: "e1000", label: "1 000 €", name: "Millier", desc: "1 000 € économisés", test: (c) => c.net >= 1000 },
  { id: "c1", label: "1", name: "Première victoire", desc: "Une envie surmontée", test: (c) => c.cravings >= 1 },
  { id: "c10", label: "10", name: "Résistant", desc: "10 envies surmontées", test: (c) => c.cravings >= 10 },
  { id: "c50", label: "50", name: "Inébranlable", desc: "50 envies surmontées", test: (c) => c.cravings >= 50 },
  { id: "j7", label: "7×", name: "Journal assidu", desc: "7 jours de ressenti notés", test: (c) => c.checkins >= 7 },
  { id: "x5", label: "5", name: "Joueur", desc: "5 défis réussis", test: (c) => c.challenges >= 5 },
  { id: "x20", label: "20", name: "Champion des défis", desc: "20 défis réussis", test: (c) => c.challenges >= 20 },
  { id: "p7", label: "S1", name: "Élève appliqué", desc: "7 leçons du programme lues", test: (c) => c.lessons >= 7 },
  { id: "p30", label: "30", name: "Programme terminé", desc: "Les 30 leçons lues", test: (c) => c.lessons >= 30 },
  { id: "clean7", label: "0", name: "Sans écart", desc: "7 jours sans écart", test: (c) => c.cleanDays >= 7 }
];

/* Niveaux : 10 points par jour, 5 par envie surmontée, 15 par défi, 10 par leçon, 5 par ressenti noté */
const LEVELS = [
  { xp: 0, name: "Premier pas" }, { xp: 100, name: "Éclaireur" }, { xp: 250, name: "Tenace" },
  { xp: 500, name: "Résistant" }, { xp: 900, name: "Souffle neuf" }, { xp: 1500, name: "Libéré" },
  { xp: 2400, name: "Inspirant" }, { xp: 3600, name: "Maître du souffle" }, { xp: 5200, name: "Pilier" }, { xp: 7500, name: "Légende" }
];

/* Ce que l'économie représente : prix indicatifs arrondis, à titre d'illustration */
const REWARDS = [
  { id: "coffee", name: "Café en terrasse", price: 2.5 },
  { id: "cinema", name: "Place de cinéma", price: 12 },
  { id: "book", name: "Livre", price: 20 },
  { id: "dinner", name: "Restaurant à deux", price: 70 },
  { id: "fuel", name: "Plein d'essence", price: 80 },
  { id: "shoes", name: "Paire de baskets", price: 120 },
  { id: "weekend", name: "Week-end en famille", price: 400 },
  { id: "bike", name: "Vélo", price: 600 },
  { id: "phone", name: "Smartphone", price: 900 },
  { id: "holiday", name: "Vacances d'été", price: 2000 }
];

/* Stratégies par déclencheur, pour le plan anti-envie personnalisé */
const TRIGGER_PLANS = {
  "Café": ["Change de lieu ou de tasse", "Passe au thé quelques jours"],
  "Après un repas": ["Lève-toi dès la dernière bouchée", "Brosse-toi les dents tout de suite"],
  "Stress": ["Trois respirations lentes, expiration plus longue", "Marche deux minutes"],
  "Alcool": ["Fixe une limite avant la soirée", "Alterne avec des boissons sans alcool"],
  "Pause au travail": ["Garde la pause, sans la cigarette", "Invite un collègue à marcher"],
  "Ennui": ["Prépare une activité de 5 minutes", "Appelle quelqu'un"],
  "Voiture": ["Musique ou podcast dès le démarrage", "Chewing-gum dans la boîte à gants"],
  "Entourage qui fume": ["Éloigne-toi pendant leur pause", "Demande-leur de ne pas te proposer"],
  "Réveil": ["Change l'ordre de ta routine du matin", "Bois un verre d'eau en premier"],
  "Téléphone": ["Tiens le téléphone de l'autre main", "Marche pendant l'appel"],
  "Émotion forte": ["Nomme l'émotion à voix haute", "Ouvre l'aide « envie » et respire"],
  "Autre": ["Ouvre l'aide « envie »", "Note ce qui s'est passé"]
};
