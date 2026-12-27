#!/usr/bin/env python3
"""Build the article graph for The Wiki Game.

The graph is written for this game: a few hundred short, plainly worded article
stubs, grouped by subject, with links inside each group and a handful of bridges
between groups. It is not copied from any encyclopaedia and it never calls a
network at runtime — the JSON this writes is what the game reads.

  python3 tools/wiki-graph.py
"""
import hashlib
import json
import os

OUT = "src/js/arcade/data/wiki.json"

# title: (one-line summary, group)
ARTICLES = {
    # ── India ───────────────────────────────────────────────────────────
    "India": ("A country of 28 states and eight union territories in South Asia.", "india"),
    "Delhi": ("The capital territory on the Yamuna, with a walled old city at its centre.", "india"),
    "Mumbai": ("A port city built on seven islands, joined by land reclamation.", "india"),
    "Kolkata": ("A river port on the Hooghly, the first capital of British India.", "india"),
    "Chennai": ("A Coromandel coast city of forts, libraries and long beaches.", "india"),
    "Bengaluru": ("A plateau city at 900 m, once famous for lakes and gardens.", "india"),
    "Jaipur": ("A planned city of pink facades, grid streets and water palaces.", "india"),
    "Varanasi": ("A city on the Ganges where the ghats run for kilometres.", "india"),
    "Kerala": ("A monsoon-fed coastal state of backwaters and spice gardens.", "india"),
    "Rajasthan": ("A desert state of sandstone forts and stepwells.", "india"),
    "Himalayas": ("The mountain range where the Indian and Eurasian plates meet.", "india"),
    "Ganges": ("A river fed by Himalayan snowmelt, sacred to a billion people.", "india"),
    "Monsoon": ("A seasonal wind that reverses twice a year and carries the rain.", "india"),
    "Chai": ("Tea boiled with milk, sugar and spice, sold at every street corner.", "india"),
    "Cricket": ("A bat-and-ball game of eleven a side, played for up to five days.", "india"),
    "Hindi": ("An Indo-Aryan language written in the Devanagari script.", "india"),
    "Taj Mahal": ("A marble tomb on the Yamuna, finished in 1653.", "india"),
    "Darjeeling": ("A hill town in the eastern Himalaya, and a tea grown around it.", "india"),

    # ── world cities ────────────────────────────────────────────────────
    "London": ("A port on the Thames, rebuilt after a fire and then a war.", "cities"),
    "Paris": ("A river city of boulevards cut through a medieval street plan.", "cities"),
    "Tokyo": ("A bay city rebuilt twice, the largest metropolitan area on earth.", "cities"),
    "Cairo": ("A Nile city beside the pyramids, founded in 969.", "cities"),
    "Istanbul": ("A city on two continents, bridged across the Bosphorus.", "cities"),
    "New York City": ("Five boroughs on a harbour, most of the skyline built after 1900.", "cities"),
    "Lisbon": ("A hillside Atlantic port rebuilt in a grid after 1755.", "cities"),
    "Venice": ("A city of 118 islands, built on wooden piles driven into mud.", "cities"),
    "Nairobi": ("A highland capital that began as a railway depot in 1899.", "cities"),
    "Sydney": ("A harbour city on the east coast of Australia.", "cities"),
    "Mexico City": ("A capital built on a drained lake, and sinking into it.", "cities"),
    "Reykjavik": ("The northernmost capital, heated by geothermal water.", "cities"),
    "Sanaa": ("A highland city of mud-brick towers, inhabited for 2,500 years.", "cities"),
    "Samarkand": ("A Silk Road city of turquoise domes and observatories.", "cities"),

    # ── science ─────────────────────────────────────────────────────────
    "Physics": ("The study of matter, motion, energy and the rules between them.", "science"),
    "Gravity": ("The attraction between masses, and the shape of orbits.", "science"),
    "Light": ("Radiation the eye can see, and a wave that also behaves as a particle.", "science"),
    "Sound": ("A pressure wave travelling through air, water or stone.", "science"),
    "Atom": ("The smallest unit of an element, a nucleus inside electrons.", "science"),
    "Molecule": ("Two or more atoms held together by chemical bonds.", "science"),
    "Chemistry": ("The study of what substances are made of and how they change.", "science"),
    "Biology": ("The study of living things, from cells to ecosystems.", "science"),
    "Cell": ("The smallest unit that can live on its own.", "science"),
    "DNA": ("A double helix that carries the instructions for a living thing.", "science"),
    "Evolution": ("Change in inherited traits across generations, by selection.", "science"),
    "Vaccine": ("A preparation that teaches the immune system to recognise a pathogen.", "science"),
    "Antibiotic": ("A compound that kills bacteria without killing the patient.", "science"),
    "Microscope": ("An instrument for looking at things too small to see.", "science"),
    "Telescope": ("An instrument for collecting light from very far away.", "science"),
    "Periodic table": ("Every element arranged by the number of protons it carries.", "science"),
    "Genetics": ("The study of inheritance and the variation inside it.", "science"),
    "Ecology": ("The study of how organisms and their surroundings affect each other.", "science"),
    "Neuron": ("A cell that carries a signal, and the unit a brain is built from.", "science"),
    "Enzyme": ("A protein that speeds up a reaction without being used up.", "science"),
    "Photosynthesis": ("How a plant turns light, water and air into sugar.", "science"),
    "Virus": ("A packet of genetic material that needs a host cell to copy itself.", "science"),
    "Immune system": ("The cells that tell self from not-self and answer accordingly.", "science"),
    "Geology": ("The study of rock, and of the forces that fold and break it.", "science"),

    # ── nature ──────────────────────────────────────────────────────────
    "Water": ("Two hydrogens and an oxygen, and the reason anything is alive.", "nature"),
    "Ocean": ("The connected body of salt water covering most of the planet.", "nature"),
    "River": ("Water following the lowest ground from source to sea.", "nature"),
    "Rain": ("Water falling from a cloud as drops heavy enough to reach the ground.", "nature"),
    "Cloud": ("A visible body of droplets or ice crystals in the air.", "nature"),
    "Forest": ("A dense stand of trees that makes its own weather.", "nature"),
    "Desert": ("A place that loses more water than it receives.", "nature"),
    "Coral reef": ("A living structure built by polyps in warm shallow water.", "nature"),
    "Volcano": ("A vent where molten rock reaches the surface.", "nature"),
    "Earthquake": ("The ground shaking when rock under stress slips.", "nature"),
    "Glacier": ("A river of ice that moves under its own weight.", "nature"),
    "Bee": ("An insect that visits flowers and carries pollen between them.", "nature"),
    "Bird migration": ("A seasonal journey between breeding and wintering grounds.", "nature"),
    "Soil": ("Weathered rock, dead matter and air, in the layer plants root in.", "nature"),
    "Mangrove": ("A salt-tolerant tree that holds a coastline together.", "nature"),
    "Wetland": ("Ground that is saturated for long enough to change what grows there.", "nature"),
    "Tide": ("The twice-daily rise and fall of the sea under the moon's pull.", "nature"),
    "Mountain": ("Ground raised by collision, and worn down by ice and water.", "nature"),
    "Snow": ("Ice crystals that fall without melting on the way down.", "nature"),
    "Fire": ("Rapid oxidation that gives off heat and light.", "nature"),

    # ── space ───────────────────────────────────────────────────────────
    "Solar System": ("The Sun and everything held by its gravity.", "space"),
    "Sun": ("The star at the centre, fusing hydrogen into helium.", "space"),
    "Moon": ("The body that raises our tides and keeps one face towards us.", "space"),
    "Mars": ("A cold desert planet with the largest volcano in the solar system.", "space"),
    "Jupiter": ("A gas giant with a storm wider than the Earth.", "space"),
    "Saturn": ("A ringed gas giant, less dense than water.", "space"),
    "Asteroid": ("A lump of rock left over from the making of the planets.", "space"),
    "Comet": ("Ice and dust that grows a tail as it nears the Sun.", "space"),
    "Galaxy": ("A gravitationally bound collection of stars, gas and dust.", "space"),
    "Black hole": ("A region where gravity is so strong that light cannot leave.", "space"),
    "Rocket": ("A vehicle that carries its own oxidiser and throws mass backwards.", "space"),
    "Satellite": ("Anything in orbit, natural or built.", "space"),

    # ── technology ──────────────────────────────────────────────────────
    "Wheel": ("A round object that turns about an axle and multiplies effort.", "tech"),
    "Printing": ("Pressing inked type onto paper, over and over.", "tech"),
    "Electricity": ("The movement of charge, and the grid that carries it.", "tech"),
    "Telephone": ("A device that turns a voice into a signal and back.", "tech"),
    "Radio": ("Communication by electromagnetic waves through the air.", "tech"),
    "Television": ("Moving pictures carried to a screen in the home.", "tech"),
    "Computer": ("A machine that follows stored instructions on data.", "tech"),
    "Internet": ("Networks of networks, agreeing on how to pass packets.", "tech"),
    "Transistor": ("A small switch that made everything electronic cheap.", "tech"),
    "Battery": ("Stored chemical energy released as current on demand.", "tech"),
    "Bicycle": ("Two wheels, a frame and a chain, and the most efficient way to travel.", "tech"),
    "Railway": ("Steel rails, flanged wheels and a timetable.", "tech"),
    "Aeroplane": ("A machine that flies because a wing turns air downwards.", "tech"),
    "Concrete": ("Cement, sand, gravel and water, poured and set hard.", "tech"),
    "Glass": ("Sand melted with soda and lime, cooled without crystallising.", "tech"),
    "Clock": ("A device that counts a regular beat and shows the total.", "tech"),
    "Steam engine": ("A piston driven by expanding steam, and the first industry that scaled.", "tech"),
    "Telegraph": ("Electrical pulses down a wire, coded into letters.", "tech"),
    "Camera": ("A dark box with a lens that fixes an image on a surface.", "tech"),
    "Refrigeration": ("Moving heat from where it is not wanted to where it is.", "tech"),
    "Lens": ("A shaped piece of glass that bends light to a focus.", "tech"),
    "Bridge": ("A structure that carries a load across a gap.", "tech"),
    "Dam": ("A wall that holds water back, and the lake behind it.", "tech"),
    "Windmill": ("A machine that takes power from moving air.", "tech"),
    "Tunnel": ("A hole driven through ground, under water or through rock.", "tech"),

    # ── art ─────────────────────────────────────────────────────────────
    "Painting": ("Pigment held in a medium, laid on a surface.", "art"),
    "Sculpture": ("Form made by removing, adding or casting material.", "art"),
    "Photography": ("Fixing the light that fell on a surface for a moment.", "art"),
    "Pottery": ("Clay shaped, dried and fired until it holds water.", "art"),
    "Textile": ("Cloth made by interlacing or looping thread.", "art"),
    "Weaving": ("Two sets of threads crossed at right angles to make cloth.", "art"),
    "Calligraphy": ("Writing treated as an art, with the tool's own rhythm.", "art"),
    "Museum": ("A place that keeps objects and lends them to the public.", "art"),
    "Portrait": ("A picture of a particular person, made to be recognised.", "art"),
    "Fresco": ("Pigment painted into wet plaster, so it sets into the wall.", "art"),
    "Mosaic": ("A picture assembled from small pieces of stone or glass.", "art"),
    "Engraving": ("A design cut into a plate and printed from it.", "art"),
    "Animation": ("A sequence of still images shown fast enough to move.", "art"),
    "Poster": ("A printed sheet made to be seen across a room.", "art"),
    "Colour": ("What the eye makes of different wavelengths of light.", "art"),
    "Pigment": ("A powder that colours what it is mixed into.", "art"),
    "Sketchbook": ("A bound book of paper for drawing on the move.", "art"),
    "Architecture": ("The design of buildings, and the drawing that precedes them.", "art"),
    "Stained glass": ("Coloured glass in lead, made for light to pass through.", "art"),
    "Woodcut": ("A relief print cut into the plank, not into the end grain.", "art"),

    # ── music ───────────────────────────────────────────────────────────
    "Music": ("Organised sound, in time, that someone wants to hear.", "music"),
    "Drum": ("A skin over a hollow, struck to keep time.", "music"),
    "Flute": ("A tube with holes, sounded by air across an edge.", "music"),
    "Violin": ("A bowed string instrument with a carved top and no frets.", "music"),
    "Guitar": ("Fretted strings over a body that amplifies them.", "music"),
    "Notation": ("A written system for pitch and duration.", "music"),
    "Ragas": ("Melodic frameworks in Indian classical music, each with a mood and a time.", "music"),
    "Jazz": ("Improvisation over a shared harmonic frame.", "music"),
    "Orchestra": ("A large ensemble grouped by family of instrument.", "music"),
    "Microphone": ("A membrane that turns pressure waves into a signal.", "music"),
    "Folk music": ("Songs carried by a community rather than written down.", "music"),

    # ── food ────────────────────────────────────────────────────────────
    "Bread": ("Flour, water, salt and time, baked into a crust.", "food"),
    "Rice": ("A grass grown in flooded fields, and the staple of half the world.", "food"),
    "Tea": ("Leaves of one shrub, picked, rolled, dried and steeped.", "food"),
    "Coffee": ("A roasted seed ground and steeped under pressure.", "food"),
    "Spice": ("Aromatic plant material used to change a dish's smell and heat.", "food"),
    "Chilli": ("A fruit whose capsaicin makes it feel hot.", "food"),
    "Sugar": ("A sweet crystal refined from cane or beet.", "food"),
    "Salt": ("Sodium chloride, the one seasoning every kitchen shares.", "food"),
    "Fermentation": ("Microbes changing a food and preserving it in the process.", "food"),
    "Cheese": ("Milk curdled, drained, salted and aged.", "food"),
    "Chocolate": ("Fermented, roasted and ground cacao with sugar and fat.", "food"),
    "Cooking": ("Applying heat to food to make it safe, tender and better.", "food"),
    "Yoghurt": ("Milk thickened by bacteria that turn lactose into acid.", "food"),
    "Pickle": ("Vegetables kept in salt, acid or oil against spoiling.", "food"),
    "Market": ("A place where buyers and sellers meet on a fixed day.", "food"),
    "Knife": ("A blade with an edge thin enough to part what it meets.", "food"),

    # ── sport ───────────────────────────────────────────────────────────
    "Football": ("Two teams, one ball, and a goal at each end.", "sport"),
    "Chess": ("A board game of 64 squares and perfect information.", "sport"),
    "Marathon": ("A 42.195 km run, named after a messenger's route.", "sport"),
    "Swimming": ("Moving through water on purpose, and racing through it.", "sport"),
    "Badminton": ("A shuttlecock, a net, and a racket lighter than a phone.", "sport"),
    "Kabaddi": ("A raider holds one breath while tagging the other team.", "sport"),
    "Hockey": ("A stick, a ball and two goals, on grass or turf.", "sport"),
    "Mountaineering": ("Climbing high ground, and the logistics that make it possible.", "sport"),
    "Tennis": ("A racket and a ball over a net, scoring in fifteens.", "sport"),
    "Olympics": ("A four-yearly festival of sport, revived in 1896.", "sport"),
    "Rowing": ("A crew pulling oars against the water, backwards.", "sport"),
    "Wrestling": ("Two people trying to put each other on the ground.", "sport"),

    # ── language ────────────────────────────────────────────────────────
    "Alphabet": ("A small set of signs that stand for the sounds of a language.", "language"),
    "Writing": ("Marks that carry speech or thought across time.", "language"),
    "Paper": ("A mat of plant fibre pressed into sheets.", "language"),
    "Book": ("Pages held together, meant to be read in order.", "language"),
    "Library": ("A collection of books arranged to be found again.", "language"),
    "Translation": ("Carrying a meaning across from one language to another.", "language"),
    "Poetry": ("Language arranged so that its sound carries meaning too.", "language"),
    "Grammar": ("The rules a language's speakers follow without noticing.", "language"),
    "Printing press": ("A press that made type cheap enough to print everything.", "language"),
    "Dictionary": ("Words listed, with what they have meant and when.", "language"),
    "Ink": ("A liquid pigment that stays where it is put.", "language"),
    "Handwriting": ("Writing by hand, and the personal shape of it.", "language"),

    # ── history ─────────────────────────────────────────────────────────
    "Archaeology": ("Reading the past from what people left in the ground.", "history"),
    "Fossil": ("A trace of a living thing preserved in stone.", "history"),
    "Bronze Age": ("A period defined by an alloy of copper and tin.", "history"),
    "Silk Road": ("Trade routes across Asia, named for one of the things carried.", "history"),
    "Roman Empire": ("A Mediterranean state that lasted a thousand years.", "history"),
    "Mughal Empire": ("A South Asian empire of Persian court culture and stone gardens.", "history"),
    "Indus Valley": ("A Bronze Age civilisation of planned cities and undeciphered signs.", "history"),
    "Steam power": ("Heat turned into motion, and the factories built around it.", "history"),
    "Industrial Revolution": ("Mechanised production, and the cities that grew around it.", "history"),
    "Cold War": ("Four decades of rivalry without a direct war.", "history"),
    "United Nations": ("An assembly of states, founded in 1945.", "history"),
    "Colonialism": ("One state governing another's territory and people.", "history"),
    "Migration": ("People moving, by choice or not, and what they carry.", "history"),
    "Famine": ("A failure of food supply, and of the systems around it.", "history"),
    "Empire": ("One power ruling many peoples, usually far from home.", "history"),
    "Museum history": ("The cabinet of curiosities becoming a public institution.", "history"),
    "Excavation": ("Digging a site in layers, and recording what came from where.", "history"),
    "Manuscript": ("A text written by hand, before or instead of print.", "history"),

    # ── shared ground ───────────────────────────────────────────────────
    "Map": ("A drawing of ground from above, with the detail chosen for a purpose.", "shared"),
    "Time": ("A measure of change, counted in a repeating beat.", "shared"),
    "Money": ("A token everyone agrees stands for something else.", "shared"),
    "Trade": ("Goods moving because someone values them more elsewhere.", "shared"),
    "Weather": ("The state of the air over days rather than years.", "shared"),
    "Measurement": ("Comparing a thing to a standard everyone can repeat.", "shared"),
    "Colour theory": ("How colours mix, and what they do beside each other.", "shared"),
    "Standard": ("An agreed reference, so two people can mean the same thing.", "shared"),
}

# the bridges: a few articles that link out to a lot of groups
HUBS = ["India", "Water", "Electricity", "Writing", "Trade", "Map", "Time", "Music", "Cooking", "Printing"]


def main():
    groups = {}
    for title, (summary, group) in ARTICLES.items():
        groups.setdefault(group, []).append(title)
    for members in groups.values():
        members.sort()

    links = {title: [] for title in ARTICLES}

    def add(a, b):
        if a != b and b in ARTICLES and b not in links[a]:
            links[a].append(b)

    # a ring inside each group, three steps forward, so every group is connected
    for group, members in groups.items():
        for i, title in enumerate(members):
            for step in (1, 2, 3):
                add(title, members[(i + step) % len(members)])

    # each article reaches one hub, chosen stably, and every hub reaches widely
    for title in ARTICLES:
        if title in HUBS:
            continue
        digest = int(hashlib.sha256(title.encode()).hexdigest(), 16)
        add(title, HUBS[digest % len(HUBS)])

    for i, hub in enumerate(HUBS):
        spread = sorted(ARTICLES)
        for n in range(i, len(spread), 23):
            add(hub, spread[n])

    # keep the link lists short enough to read on a phone
    for title in links:
        links[title] = links[title][:8]

    # every link must be reciprocal enough to walk back out of a dead end
    for title, targets in list(links.items()):
        if not targets:
            for other in sorted(ARTICLES):
                if other != title:
                    add(title, other)
                    break

    articles = []
    for title in sorted(ARTICLES):
        summary, group = ARTICLES[title]
        articles.append({
            "id": title.lower().replace(" ", "-"),
            "title": title,
            "summary": summary,
            "group": group,
            "links": [t.lower().replace(" ", "-") for t in links[title]],
        })

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w") as fh:
        json.dump({
            "note": "Article stubs written for this game. Not copied from any encyclopaedia; the graph is bundled so the game plays with no network.",
            "articles": articles,
        }, fh, indent=1)
    print(len(articles), "articles,", sum(len(a["links"]) for a in articles), "links ->", OUT)


if __name__ == "__main__":
    main()
