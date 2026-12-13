// Adds starter search words (Hinglish + Hindi script) to categories, matched by each category's name/slug.
//
//   npm run db:seed-keywords            preview only: shows what each category would get, changes nothing
//   npm run db:seed-keywords -- --apply  saves it
//
// Only ADDS words: whatever an admin already typed is kept. Safe to run again (no duplicates).
// Categories that match no preset are listed so you can add words for them in Admin → Categories.
import { PrismaClient } from "@prisma/client";
import { parseKeywords } from "../src/lib/keywords";

const prisma = new PrismaClient();

// `match` is tested against "<slug> <name>" in lowercase. A category matching several presets gets all of them.
const PRESETS: { label: string; match: RegExp; words: string }[] = [
  {
    label: "Grocery / Kirana",
    match: /grocer|kirana|general store|provision|supermarket|\bmart\b|ration|parchun/,
    words:
      "kirana, किराना, parchun, परचून, general store, ration, राशन, provision, daily needs, supermarket, mart, atta, chawal, dal, आटा, दाल, चावल",
  },
  {
    label: "Medical / Chemist",
    match: /medic|chemist|pharma|dawa|drug/,
    words: "dawai, दवाई, dawa, दवा, medicine, chemist, pharmacy, medical, aushadhi, औषधि, dawakhana, दवाखाना",
  },
  {
    label: "Sweets",
    match: /sweet|mithai|halwai|mishthan/,
    words: "mithai, मिठाई, halwai, हलवाई, sweets, mishthan, मिष्ठान, namkeen, नमकीन, laddu, लड्डू",
  },
  {
    label: "Vegetables & Fruits",
    match: /vegetable|sabzi|sabji|fruit|tarkari/,
    words: "sabzi, sabji, सब्ज़ी, सब्जी, vegetables, fruits, phal, फल, tarkari, तरकारी",
  },
  {
    label: "Dairy",
    match: /dairy|milk|doodh/,
    words: "doodh, दूध, milk, dairy, डेयरी, paneer, पनीर, dahi, दही, ghee, घी",
  },
  {
    label: "Bakery",
    match: /baker|cake/,
    words: "bakery, बेकरी, cake, केक, bread, ब्रेड, pastry, biscuit",
  },
  {
    label: "Mobile shop",
    match: /mobile|phone|recharge/,
    words: "mobile, मोबाइल, phone, फ़ोन, recharge, रिचार्ज, sim, सिम, mobile repair, charger",
  },
  {
    label: "Electronics / Electrical",
    match: /electr|appliance/,
    words: "electronics, electrical, bijli, बिजली, wire, bulb, fan, पंखा, tv, cooler, light",
  },
  {
    label: "Clothes",
    match: /cloth|garment|apparel|fashion|boutique|kapda|saree|readymade/,
    words:
      "kapda, kapde, कपड़ा, कपड़े, clothes, garments, readymade, saree, साड़ी, suit, kurta, कुर्ता, boutique",
  },
  {
    label: "Tailor",
    match: /tailor|darzi|stitch|silai/,
    words: "darzi, दर्ज़ी, दर्जी, tailor, silai, सिलाई, stitching, alteration",
  },
  {
    label: "Hardware",
    match: /hardware|paint|sanitary|plumb|cement/,
    words: "hardware, हार्डवेयर, paint, पेंट, sanitary, plumbing, pipe, cement, सीमेंट, tools",
  },
  {
    label: "Restaurant / Food",
    match: /restaurant|food|dhaba|hotel|cafe|eatery|bhojan|thali/,
    words: "khana, खाना, restaurant, dhaba, ढाबा, hotel, food, bhojan, भोजन, thali, थाली, nashta, नाश्ता",
  },
  {
    label: "Salon / Parlour",
    match: /salon|parlou?r|barber|beauty|\bnai\b/,
    words: "salon, सैलून, parlour, पार्लर, barber, nai, नाई, haircut, beauty parlour",
  },
  {
    label: "Stationery / Books",
    match: /stationer|book|xerox|photocopy|kitab/,
    words: "stationery, स्टेशनरी, kitab, किताब, books, copy, कॉपी, pen, xerox, photocopy",
  },
  {
    label: "Meat / Chicken",
    match: /meat|chicken|mutton|fish|\begg/,
    words: "chicken, चिकन, mutton, मटन, meat, मीट, fish, मछली, machhli, anda, अंडा, eggs",
  },
  {
    label: "Flour mill",
    match: /chakki|flour/,
    words: "chakki, चक्की, atta chakki, flour mill, pisai, पिसाई",
  },
  {
    label: "Jewellery",
    match: /jewel|sunar|gold|silver/,
    words: "jewellery, jewelry, sunar, सुनार, gahne, गहने, gold, sona, सोना, chandi, चांदी",
  },
  {
    label: "Footwear",
    match: /foot ?wear|shoe|chappal|joote|juta/,
    words: "joote, जूते, chappal, चप्पल, footwear, shoes, sandal",
  },
  {
    label: "Gas / Fuel",
    match: /\bgas\b|lpg|cylinder/,
    words: "gas, गैस, cylinder, सिलेंडर, lpg",
  },
];

async function main() {
  const apply = process.argv.includes("--apply");
  const categories = await prisma.category.findMany({ orderBy: { name: "asc" } });
  const unmatched: string[] = [];
  let changed = 0;

  for (const c of categories) {
    const key = `${c.slug.replace(/-/g, " ")} ${c.name}`.toLowerCase();
    const presets = PRESETS.filter((p) => p.match.test(key));
    if (presets.length === 0) {
      unmatched.push(c.name);
      continue;
    }
    const current = parseKeywords(c.keywords);
    const merged = parseKeywords([...current, ...presets.map((p) => p.words)].join(", "));
    const added = merged.filter((w) => !current.includes(w));
    const tag = c.isActive ? "" : " (inactive)";
    if (added.length === 0) {
      console.log(`= ${c.name}${tag}: already has all ${presets.map((p) => p.label).join(" + ")} words`);
      continue;
    }
    changed++;
    console.log(`+ ${c.name}${tag} ← ${presets.map((p) => p.label).join(" + ")}: adds ${added.length} words`);
    console.log(`    ${added.join(", ")}`);
    if (apply) await prisma.category.update({ where: { id: c.id }, data: { keywords: merged.join(", ") } });
  }

  if (unmatched.length) {
    console.log(`\nNo preset for: ${unmatched.join(", ")}. Add their words in Admin → Categories (pencil → Search words).`);
  }
  console.log(
    apply
      ? `\nSaved: ${changed} categor${changed === 1 ? "y" : "ies"} updated.`
      : `\nPreview only: ${changed} categor${changed === 1 ? "y" : "ies"} would change. Run again with --apply to save.`,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
