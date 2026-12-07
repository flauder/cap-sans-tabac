/*
 * Cap sans tabac — données de référence
 * Jalons vérifiés le 5 décembre 2026 (OMS, CDC, NHS, Santé publique France / Tabac Info Service, Cochrane).
 * Règle éditoriale : aucun bénéfice n'est inventé pour une durée que les sources ne documentent pas.
 * Les jours sans jalon affichent les « fenêtres » documentées en cours.
 */
"use strict";

const H = 1, D = 24, W = 24 * 7, M = 24 * 30.4375, Y = 24 * 365.25;

const SOURCES = {
  oms: { name: "OMS", url: "https://www.who.int/news-room/questions-and-answers/item/tobacco-health-benefits-of-smoking-cessation" },
  cdc: { name: "CDC", url: "https://www.cdc.gov/tobacco/about/benefits-of-quitting.html" },
  nhs: { name: "NHS", url: "https://www.nhs.uk/smokefree/success-stories" },
  nhsw: { name: "NHS (sevrage)", url: "https://www.nhs.uk/better-health/quit-smoking/staying-smoke-free/managing-nicotine-withdrawal-symptoms" },
  tis: { name: "Tabac Info Service", url: "https://www.sante.fr/les-bienfaits-de-larret-du-tabac" },
  cochrane: { name: "Cochrane 2021", url: "https://www.cochrane.org/evidence/CD013522" }
};

/* kind : "benefit" = bénéfice documenté ; "info" = repère utile sans bénéfice physique nouveau */
const MILESTONES = [
  { id: "m20min", hours: 20 / 60, label: "20 minutes", organ: "heart", kind: "benefit",
    title: "Le cœur commence à ralentir",
    body: "La fréquence cardiaque et la tension artérielle commencent à baisser après la dernière cigarette.",
    sources: ["oms", "tis", "nhs", "cdc"] },
  { id: "m8h", hours: 8 * H, label: "8 heures", organ: "blood", kind: "benefit",
    title: "Le monoxyde de carbone est divisé par deux",
    body: "Le taux de monoxyde de carbone dans le sang a baissé de moitié environ, et l'oxygénation s'améliore.",
    sources: ["tis", "nhs"] },
  { id: "m12h", hours: 12 * H, label: "12 heures", organ: "blood", kind: "benefit",
    title: "Le monoxyde de carbone continue de baisser",
    body: "L'OMS situe le retour à un taux normal vers 12 heures, le NHS à 48 heures, le CDC après quelques jours. Les sources divergent sur le délai exact.",
    sources: ["oms", "nhs", "cdc"] },
  { id: "m24h", hours: 24 * H, label: "24 heures", organ: "lungs", kind: "benefit",
    title: "La nicotine quitte le sang",
    body: "Selon le CDC, la nicotine sanguine est revenue à zéro. Tabac Info Service indique que les poumons commencent à éliminer le mucus et que le risque d'infarctus commence à baisser, sans chiffre à ce stade.",
    sources: ["cdc", "tis"] },
  { id: "m48h", hours: 48 * H, label: "48 heures", organ: "senses", kind: "benefit",
    title: "Le goût et l'odorat peuvent revenir",
    body: "Des améliorations du goût et de l'odorat peuvent apparaître. Leur ampleur et leur délai varient d'une personne à l'autre.",
    sources: ["tis", "nhs"] },
  { id: "m72h", hours: 72 * H, label: "72 heures", organ: "lungs", kind: "benefit",
    title: "Respirer devient plus facile",
    body: "Les bronches commencent à se relâcher et l'énergie peut augmenter. C'est aussi souvent le moment le plus intense du sevrage : c'est normal et temporaire.",
    sources: ["tis", "nhs", "nhsw"] },
  { id: "w1", hours: 7 * D, label: "1 semaine", organ: "mind", kind: "info",
    title: "Le plus dur du sevrage est souvent passé",
    body: "Les symptômes de sevrage sont en général les plus forts la première semaine, surtout les trois premiers jours, puis durent trois à quatre semaines en moyenne. Aucun bénéfice physique nouveau n'est documenté à 7 jours précisément.",
    sources: ["nhsw"] },
  { id: "m2sem", hours: 14 * D, label: "2 semaines", organ: "heart", kind: "benefit",
    title: "La circulation commence à s'améliorer",
    body: "Entre 2 et 12 semaines, la circulation s'améliore et la fonction pulmonaire augmente progressivement.",
    sources: ["oms", "nhs"] },
  { id: "m6sem", hours: 42 * D, label: "6 semaines", organ: "mind", kind: "benefit",
    title: "Le moral peut s'améliorer",
    body: "En moyenne, les personnes qui ont arrêté depuis au moins 6 semaines ont moins d'anxiété, de stress et de déprime que celles qui fument encore. Niveau de preuve faible à modéré selon les mesures.",
    sources: ["cochrane"] },
  { id: "m3mois", hours: 3 * M, label: "3 mois", organ: "lungs", kind: "benefit",
    title: "Le souffle continue de récupérer",
    body: "La fenêtre de 2 à 12 semaines décrite par l'OMS s'achève. Le NHS décrit ensuite, entre 3 et 9 mois, une baisse de la toux et des sifflements, avec une fonction pulmonaire qui peut gagner jusqu'à 10 %.",
    sources: ["oms", "nhs"] },
  { id: "m9mois", hours: 9 * M, label: "9 mois", organ: "lungs", kind: "benefit",
    title: "Les bronches ont repris leur nettoyage",
    body: "Fin de la période de 1 à 9 mois où la toux et l'essoufflement diminuent (OMS, NHS). Les cils des bronches ont repris leur rôle de nettoyage (Tabac Info Service).",
    sources: ["oms", "nhs", "tis"] },
  { id: "m1an", hours: 1 * Y, label: "1 an", organ: "heart", kind: "benefit",
    title: "Le risque d'infarctus a fortement baissé",
    body: "L'OMS et le NHS estiment le risque coronarien environ deux fois plus faible que si tu fumais encore. Le CDC situe la division par deux du risque supplémentaire lié au tabac entre 3 et 6 ans. Les sources divergent sur le délai.",
    sources: ["oms", "nhs", "cdc"] },
  { id: "m2ans", hours: 2 * Y, label: "2 ans", organ: "heart", kind: "benefit",
    title: "Le risque d'infarctus continue de baisser",
    body: "Le CDC décrit une forte baisse du risque d'infarctus au cours des une à deux premières années après l'arrêt. C'est une évolution statistique, pas une garantie individuelle.",
    sources: ["cdc"] },
  { id: "m5ans", hours: 5 * Y, label: "5 ans", organ: "heart", kind: "benefit",
    title: "Le risque d'AVC poursuit sa baisse",
    body: "Selon l'OMS, le risque d'accident vasculaire cérébral rejoint celui d'un non-fumeur entre 5 et 15 ans après l'arrêt. Le CDC indique que le risque supplémentaire de cancers de la bouche, de la gorge et du larynx diminue de moitié entre 5 et 10 ans.",
    sources: ["oms", "cdc"] },
  { id: "m10ans", hours: 10 * Y, label: "10 ans", organ: "lungs", kind: "benefit",
    title: "Le risque de cancer du poumon diminue de moitié",
    body: "L'OMS estime le risque de cancer du poumon à environ la moitié de celui d'un fumeur ; le CDC situe cette baisse de moitié du risque supplémentaire entre 10 et 15 ans. Le risque d'autres cancers, dont ceux de la vessie et de l'œsophage, baisse aussi.",
    sources: ["oms", "cdc"] },
  { id: "m15ans", hours: 15 * Y, label: "15 ans", organ: "heart", kind: "benefit",
    title: "Le risque coronarien rejoint celui d'un non-fumeur",
    body: "L'OMS indique un risque de maladie coronarienne équivalent à celui d'un non-fumeur ; le CDC parle d'un risque proche.",
    sources: ["oms", "cdc"] }
];

/* Fenêtres documentées : affichées les jours sans jalon distinct */
const WINDOWS = [
  { id: "sevrage", from: 0, to: 4 * W, organ: "mind", title: "Sevrage nicotinique",
    body: "Envies, irritabilité et sommeil perturbé sont fréquents ; ils durent en moyenne trois à quatre semaines.", sources: ["nhsw"] },
  { id: "circulation", from: 2 * W, to: 12 * W, organ: "heart", title: "Circulation et fonction pulmonaire",
    body: "La circulation s'améliore et la fonction pulmonaire augmente progressivement.", sources: ["oms"] },
  { id: "toux", from: 1 * M, to: 9 * M, organ: "lungs", title: "Toux et essoufflement",
    body: "La toux et l'essoufflement diminuent au fil des mois.", sources: ["oms"] },
  { id: "souffle", from: 3 * M, to: 9 * M, organ: "lungs", title: "Souffle",
    body: "Toux, sifflements et gêne respiratoire s'améliorent ; la fonction pulmonaire peut gagner jusqu'à 10 %.", sources: ["nhs"] },
  { id: "infarctus", from: 1 * Y, to: 2 * Y, organ: "heart", title: "Risque d'infarctus",
    body: "Le risque d'infarctus baisse fortement.", sources: ["cdc"] },
  { id: "avc", from: 5 * Y, to: 15 * Y, organ: "heart", title: "Risque d'AVC",
    body: "Le risque d'AVC se rapproche de celui d'un non-fumeur.", sources: ["oms"] }
];

const ORGANS = {
  heart: { name: "Cœur et circulation",
    text: "La fréquence cardiaque et la tension baissent dans les minutes qui suivent. La circulation s'améliore entre 2 et 12 semaines, puis le risque d'infarctus diminue nettement sur une à deux années." },
  lungs: { name: "Poumons et bronches",
    text: "Les bronches se relâchent dès 72 heures. La fonction pulmonaire progresse entre 2 et 12 semaines ; la toux et l'essoufflement diminuent entre 1 et 9 mois. Une toux passagère au début est fréquente : les cils des bronches se remettent à nettoyer." },
  senses: { name: "Goût et odorat",
    text: "Une amélioration peut être perceptible vers 48 heures. Le délai et l'ampleur varient d'une personne à l'autre." },
  mind: { name: "Moral et sommeil",
    text: "Le sevrage peut perturber le sommeil, l'humeur et la concentration pendant trois à quatre semaines en moyenne. Après au moins 6 semaines, les études observent en moyenne moins d'anxiété et de stress. Ton journal te montre ta propre évolution." },
  blood: { name: "Oxygène et sang",
    text: "Le monoxyde de carbone, qui prend la place de l'oxygène dans le sang, est divisé par deux en 8 heures environ, puis revient à un niveau normal entre 12 heures et quelques jours selon les sources." }
};

const PRODUCTS = {
  cigarettes: { label: "Cigarettes en paquet", unit: "cigarette", units: "cigarettes", pack: "paquet", packs: "paquets", price: 12.47, size: 20 },
  rolling: { label: "Tabac à rouler", unit: "cigarette roulée", units: "cigarettes roulées", pack: "blague", packs: "blagues", price: 8.32, size: 40 },
  cigarillos: { label: "Cigarillos", unit: "cigarillo", units: "cigarillos", pack: "boîte", packs: "boîtes", price: 8, size: 10 }
};

const PRICE_PRESETS = [
  { label: "Moyenne 2026", value: 12.47 },
  { label: "Premium", value: 13.5 },
  { label: "Entrée de gamme", value: 11.4 }
];

const TRIGGERS = ["Café", "Après un repas", "Stress", "Alcool", "Pause au travail", "Ennui", "Voiture",
  "Entourage qui fume", "Réveil", "Téléphone", "Émotion forte", "Autre"];

const SOS_TIPS = [
  "Une envie monte puis redescend en quelques minutes. Laisse passer la vague.",
  "Bois un grand verre d'eau, lentement.",
  "Change de pièce ou sors marcher deux minutes.",
  "Occupe tes mains : stylo, balle, téléphone, n'importe quoi.",
  "Écris ce qui a déclenché l'envie : la nommer aide à la repérer la prochaine fois.",
  "Appelle ou écris à quelqu'un de confiance.",
  "Si tu utilises des substituts nicotiniques, c'est le moment d'en prendre un, selon les conseils de ton pharmacien."
];

const CHECKIN_FIELDS = [
  { id: "sleep", label: "Sommeil" },
  { id: "energy", label: "Énergie" },
  { id: "breath", label: "Souffle" },
  { id: "mood", label: "Humeur" },
  { id: "craving", label: "Envies", inverse: true }
];
