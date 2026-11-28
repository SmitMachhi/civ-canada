// Words for the City View's Citizens rows: row titles, short legend labels and the read-out
// sentence a hovered figure fills ("1 in 7 workers in Ottawa works in health care").
import { int } from "../../format.js";

export const ROWS = [
  { id: "workforce", title: "Workforce", sub: "by occupation", noun: ["worker", "workers"] },
  { id: "age", title: "Generations", sub: "by age", noun: ["resident", "residents"] },
  { id: "commute", title: "Commute", sub: "how workers got to work, May 2021",
    noun: ["worker", "workers"] },
  { id: "education", title: "Education", sub: "adults 25 and over", noun: ["adult", "adults 25+"],
    n: 10 },
  { id: "origin", title: "Origins", sub: "immigrant status", noun: ["resident", "residents"],
    n: 10 },
  { id: "birthplace", title: "Birthplace", sub: "where residents were born",
    noun: ["resident", "residents"], n: 10 },
];

// [singular verb phrase, plural verb phrase], for "1 in 7 workers in X is …" / "7 in 10 … are …".
const PHRASE = {
  executive: ["is a manager", "are managers"],
  engineer: ["is a scientist, engineer or coder", "are scientists, engineers or coders"],
  scholar: ["teaches or works in law, social services, government or the arts",
    "teach or work in law, social services, government or the arts"],
  healer: ["works in health care", "work in health care"],
  service: ["works in sales or services", "work in sales or services"],
  clerk: ["works in business, finance or an office", "work in business, finance or offices"],
  farmer: ["works on a farm, in a forest, at sea or in a mine",
    "work on farms, in forests, at sea or in mines"],
  builder: ["works in a trade, transport or with heavy equipment",
    "work in trades, transport or with heavy equipment"],
  maker: ["works in manufacturing or utilities", "work in manufacturing or utilities"],
  child: ["is a child (under 18)", "are children (under 18)"],
  young: ["is a young adult (18–34)", "are young adults (18–34)"],
  midlife: ["is middle-aged (35–64)", "are middle-aged (35–64)"],
  elder: ["is 65 or older", "are 65 or older"],
  drove_alone: ["drove to work alone", "drove to work alone"],
  carpool: ["shared a car to work", "shared a car to work"],
  transit: ["took public transit to work", "took public transit to work"],
  walk: ["walked to work", "walked to work"],
  other: ["biked or went some other way", "biked or went some other way"],
  home: ["worked at home", "worked at home"],
  less_than_hs: ["has no certificate, diploma or degree", "have no certificate, diploma or degree"],
  high_school: ["finished high school but has no other certificate",
    "finished high school but have no other certificate"],
  trades: ["has an apprenticeship or trades certificate",
    "have an apprenticeship or trades certificate"],
  college: ["has a college, CEGEP or sub-bachelor university certificate",
    "have a college, CEGEP or sub-bachelor university certificate"],
  bachelors: ["has a bachelor's degree (and no higher)",
    "have a bachelor's degree (and no higher)"],
  graduate: ["has a degree above bachelor", "have a degree above bachelor"],
  non_immigrant: ["is a non-immigrant", "are non-immigrants"],
  immigrant: ["is an immigrant", "are immigrants"],
  non_permanent: ["is a non-permanent resident", "are non-permanent residents"],
  born_in_province: ["was born in the province or territory they live in",
    "were born in the province or territory they live in"],
  other_province: ["was born in another province or territory",
    "were born in another province or territory"],
  outside_canada: ["was born outside Canada", "were born outside Canada"],
};

// Short legend labels (the file's labels are long).
export const SHORT = {
  executive: "Managers", engineer: "Sciences", scholar: "Teaching, law & arts", healer: "Health",
  service: "Sales & service", clerk: "Office & finance", farmer: "Land & sea",
  builder: "Trades & transport", maker: "Manufacturing",
  child: "Under 18", young: "18–34", midlife: "35–64", elder: "65+",
  drove_alone: "Drive alone", carpool: "Carpool", transit: "Transit", walk: "Walk",
  other: "Bike & other", home: "At home",
  less_than_hs: "No certificate", high_school: "High school", trades: "Trades",
  college: "College", bachelors: "Bachelor's", graduate: "Above bachelor",
  non_immigrant: "Non-immigrants", immigrant: "Immigrants", non_permanent: "Non-permanent",
  born_in_province: "This province", other_province: "Other province",
  outside_canada: "Outside Canada",
};

/** "1 in 7", "3 in 10", "fewer than 1 in 1,000". */
export function oneIn(share) {
  if (share == null || !Number.isFinite(share)) {
    return null;
  }
  if (share <= 0) {
    return { text: "none", plural: true };
  }
  if (share < 0.001) {
    return { text: "fewer than 1 in 1,000", plural: false };
  }
  if (share >= 0.3) {
    const k = Math.round(share * 10);
    return k >= 10 ? { text: "nearly all", plural: true } : { text: `${k} in 10`, plural: k !== 1 };
  }
  return { text: `1 in ${int(Math.round(1 / share))}`, plural: false };
}

export function sentence(key, share, natShare, cityName, noun) {
  const a = oneIn(share);
  if (!a) {
    return "";
  }
  const ph = PHRASE[key] || ["is in this group", "are in this group"];
  const nat = oneIn(natShare);
  const lead = a.text.charAt(0).toUpperCase() + a.text.slice(1);
  return `${lead} ${noun[1]} in ${cityName} ${a.plural ? ph[1] : ph[0]}`
    + `${nat ? ` (Canada: ${nat.text})` : ""}`;
}
