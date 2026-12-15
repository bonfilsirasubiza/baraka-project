/**
 * Rwanda administrative reference data for cascading checkout selects.
 * Backend accepts one free-text address line; we compose district, sector and
 * street details into it. Kept small on purpose: add sectors as needed.
 */
export const RWANDA = {
  Kigali: {
    "Gasabo": ["Kimironko", "Remera", "Kacyiru", "Kimihurura", "Gisozi", "Kinyinya", "Ndera", "Bumbogo"],
    "Nyarugenge": ["Nyamirambo", "Kimisagara", "Muhima", "Gitega", "Kigali", "Rwezamenyo", "Nyakabanda"],
    "Kicukiro": ["Niboye", "Kicukiro", "Gikondo", "Kanombe", "Gatenga", "Kagarama", "Nyarugunga"],
  },
  Southern: {
    "Huye": ["Ngoma", "Tumba", "Mukura", "Rusatira", "Maraba", "Gishamvu", "Karama"],
    "Nyanza": ["Busasamana", "Kigoma", "Mukingo", "Rwesero", "Nyagisozi"],
    "Muhanga": ["Nyamabuye", "Kiyumba", "Mushishiro", "Rongi", "Shyogwe"],
    "Gisagara": ["Kibilizi", "Muganza", "Mukindo", "Save"],
    "Nyamagabe": ["Gatare", "Kaduha", "Kitabi", "Musange"],
    "Ruhango": ["Bweramana", "Kinihira", "Mbuye", "Ruhango"],
    "Nyaruguru": ["Kibeho", "Munini", "Ngoma", "Nyagisozi"],
    "Kamonyi": ["Runda", "Gacurabwenge", "Musambira"],
  },
  Northern: {
    "Musanze": ["Muhoza", "Cyuve", "Kinigi", "Remera", "Busogo"],
    "Gicumbi": ["Byumba", "Kaniga", "Manyagiro", "Miyove"],
    "Burera": ["Butaro", "Kagogo", "Rugarama"],
    "Gakenke": ["Gakenke", "Nemba", "Rushashi"],
    "Rulindo": ["Bushoki", "Kinihira", "Tumba"],
  },
  Eastern: {
    "Rwamagana": ["Kigabiro", "Muhazi", "Eastern Zone", "Fumbwe"],
    "Kayonza": ["Mukarange", "Nyamirama", "Rwinkwavu"],
    "Bugesera": ["Nyamata", "Rilima", "Ruhuha"],
    "Ngoma": ["Kibungo", "Sake", "Zaza"],
    "Kirehe": ["Kirehe", "Nyakarambi", "Rusumo"],
    "Nyagatare": ["Nyagatare", "Karangazi", "Rwimiyaga"],
    "Gatsibo": ["Kabarore", "Kiziguro", "Ngarama"],
    "Kayonza East": ["Kabarondo", "Murama"],
  },
  Western: {
    "Rubavu": ["Gisenyi", "Kanama", "Nyamyumba", "Rubavu"],
    "Rusizi": ["Kamembe", "Giheke", "Mururu", "Nkanka"],
    "Karongi": ["Bwishyura", "Rubengera", "Mubuga"],
    "Nyamasheke": ["Kagano", "Karengera", "Shangi"],
    "Rutsiro": ["Kivumu", "Gihango", "Mushonyi"],
    "Ngororero": ["Ngororero", "Kabaya", "Muhanda"],
    "Nyabihu": ["Mukamira", "Jenda", "Rambura"],
  },
};

export const provinces = Object.keys(RWANDA);
export const districtsOf = (province) => Object.keys(RWANDA[province] ?? {});
export const sectorsOf = (province, district) => RWANDA[province]?.[district] ?? [];

/** Finds the province that contains a district (used when a profile has only a district). */
export function provinceOfDistrict(district) {
  return provinces.find((p) => district in RWANDA[p]) ?? "";
}
