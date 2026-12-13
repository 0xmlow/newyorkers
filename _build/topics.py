#!/usr/bin/env python3
"""TOPICS (2026-12-13): what a New Yorker, a room or a page is about, so people can find work by subject and not only
by name. One list, matched on whole words against the title, story, place and set. Used by build_seo.py (piece page
keywords, JSON-LD keywords and about, the topic links on each page) and build_search.py (the search index and the
topic shelf on /explore). Edit TOPICS to add a subject or a word; rerun build_search.py, build_seo.py, build_og.py.

Each topic: id (the URL word, /explore?q=<name>), name (shown), words (lower case, whole word or phrase, a trailing *
matches any ending). Keep words specific: "bar" would catch "barber", so it is not here. Nothing about a real
person's identity (faith, ethnicity, politics) is inferred; those are not topics."""
import re, json, os

TOPICS = [
    ("food", "Food and drink", ["pizza*", "zeppole", "zeppol*", "gelato", "ice cream", "burger*", "fries", "chicken", "rice", "bread", "cake*", "candy", "chocolate", "tea", "juice", "fruit*", "cart", "ramen", "pho", "jerk", "empanada*", "arepa*", "bao", "samosa*", "falafel", "kebab*", "gyro*", "oyster bar", "grill*", "bbq", "barbecue", "bagel*", "deli", "delis", "bodega*", "hot dog*", "pretzel*", "coffee", "espresso", "cook", "cooks", "chef*", "waiter*", "waitress*", "diner*", "restaurant*", "slice", "sandwich*", "pastrami", "knish*", "cheesecake", "dumpling*", "noodle*", "taco*", "halal", "food cart*", "bakery", "baker*", "egg cream", "lox", "sturgeon", "cannoli", "soup", "kitchen*", "menu", "lunch*", "brunch", "dinner", "breakfast", "bartender*", "cocktail*", "beer", "wine", "bodega cat"]),
    ("subway", "The subway", ["subway*", "subway train*", "a train", "the 7 train", "q train", "turnstile*", "metrocard*", "platform*", "mta", "straphanger*", "the l train", "conductor*", "token booth*", "tunnel*", "third rail", "el train", "elevated"]),
    ("taxi", "Taxis and the street", ["taxi*", "cab", "cabs", "cabbie*", "medallion*", "yellow cab*", "car service", "traffic", "bus", "buses", "bike*", "bicycle*", "citi bike", "deliverista*", "scooter*", "parking"]),
    ("music", "Music", ["music*", "jazz", "hip hop", "rap", "rapper*", "dj", "djs", "record store*", "vinyl", "singer*", "sing", "sings", "song*", "band", "bands", "guitar*", "sax*", "trumpet*", "drum*", "piano*", "busker*", "opera", "concert*", "salsa", "punk", "disco", "boombox*", "beats", "apollo", "broadway"]),
    ("theater", "Stage and screen", ["theater*", "theatre*", "broadway", "actor*", "actress*", "movie*", "film*", "cinema*", "director*", "stage", "audition*", "comedian*", "comedy", "stand up", "dancer*", "ballet", "dance*", "rockette*", "showgirl*"]),
    ("sports", "Sports", ["knicks", "yankee*", "mets", "nets", "rangers", "giants", "jets", "liberty", "baseball", "basketball", "football", "hockey", "boxing", "boxer*", "skate*", "skateboard*", "marathon*", "runner*", "handball", "stickball", "skelly", "chess", "basketball court*", "handball court*", "stadium*", "pitcher*", "referee*", "coach*", "gym*", "wrestl*", "surf*"]),
    ("animals", "Animals", ["rat", "rats", "pigeon*", "cat", "cats", "dog", "dogs", "horse*", "squirrel*", "raccoon*", "hawk*", "duck*", "bird*", "cockroach*", "roach*", "fish", "oyster*", "turtle*", "coyote*", "bear", "lion*", "pet", "pets"]),
    ("work", "Working New York", ["doorman", "doormen", "building super", "janitor*", "porter*", "mail*", "courier*", "messenger*", "construction", "ironworker*", "welder*", "plumber*", "electrician*", "mechanic*", "barber*", "tailor*", "seamstress*", "cashier*", "clerk*", "vendor*", "street vendor*", "shoeshine", "nanny", "nannies", "nurse*", "doctor*", "teacher*", "librarian*", "lawyer*", "trader*", "broker*", "banker*", "night shift", "double shift", "worker*", "union"]),
    ("heroes", "Heroes and first responders", ["firefighter*", "fireman", "firemen", "fdny", "cop", "cops", "police*", "nypd", "detective*", "paramedic*", "emt", "lifeguard*", "hero", "heroes", "rescue*", "hellfighter*"]),
    ("villains", "Villains, hustlers and outlaws", ["villain*", "hustler*", "hustle", "con man", "con artist*", "thief", "thieves", "pickpocket*", "mob*", "mobster*", "gangster*", "bootleg*", "counterfeit*", "scam*", "crook*", "outlaw*", "heist*", "three card monte"]),
    ("art", "Art and artists", ["artist*", "painter*", "painter*", "graffiti", "tag", "tagger*", "mural*", "gallery", "galleries", "museum*", "sculpt*", "photographer*", "photo*", "poet*", "poetry", "writer*", "novelist*", "designer*", "fashion*", "model", "models", "tattoo*"]),
    ("nightlife", "Nightlife", ["night*", "club*", "nightclub*", "midnight", "3 a.m.", "after hours", "neon", "party", "parties", "rave*", "drag queen*", "drag ball*", "karaoke", "bouncer*", "last call", "4 a.m."]),
    ("holidays", "Holidays", ["christmas", "holiday*", "santa", "halloween", "thanksgiving", "new year*", "ball drop", "parade*", "fourth of july", "fireworks", "chanukah", "hanukkah", "menorah*", "rockefeller tree", "valentine*", "st. patrick", "easter", "lunar new year", "diwali", "pride"]),
    ("landmarks", "Landmarks", ["statue of liberty", "liberty island", "empire state", "chrysler", "brooklyn bridge", "times square", "central park", "grand central", "coney island", "high line", "rockefeller", "flatiron", "world trade", "one world", "wall street", "stock exchange", "guggenheim", "the met", "moma", "carnegie hall", "radio city", "madison square garden", "the garden", "penn station", "ellis island", "staten island ferry", "washington square", "union square", "bryant park", "prospect park", "yankee stadium", "apollo theater", "chelsea hotel", "seaport", "dumbo", "the cyclone", "wonder wheel", "unisphere", "flushing meadows"]),
    ("water", "The harbor and the rivers", ["harbor", "harbour", "river*", "hudson", "east river", "ferry", "ferries", "pier*", "dock*", "boat*", "ship*", "tugboat*", "beach*", "ocean", "waterfront", "bay", "rockaway*", "fishing", "fisherman", "sailor*"]),
    ("parks", "Parks and green places", ["park", "parks", "garden*", "tree*", "flower*", "bloom*", "botanical", "community garden*", "rooftop garden*", "lawn*", "picnic*", "playground*"]),
    ("weather", "Weather and seasons", ["snow*", "rain*", "storm*", "blizzard*", "heat wave", "heatwave", "summer*", "winter*", "autumn", "fall foliage", "spring", "fog*", "umbrella*", "hurricane*", "sunrise", "sunset", "manhattanhenge"]),
    ("money", "Money and Wall Street", ["wall street", "stock*", "trader*", "broker*", "bank*", "money", "cash", "dollar*", "crypto*", "bitcoin", "nft*", "rent", "landlord*", "real estate", "broker", "lottery", "scratch off*", "rich", "billionaire*"]),
    ("love", "Love and family", ["love*", "lover*", "couple*", "wedding*", "bride*", "groom*", "marri*", "kiss*", "first date", "family", "families", "mother*", "father*", "grandma*", "grandpa*", "grandmother*", "grandfather*", "abuela*", "baby", "babies", "sister*", "brother*", "twin*"]),
    ("kids", "Kids and school", ["kid", "kids", "child*", "school*", "student*", "teen*", "teenager*", "stoop*", "hydrant*", "double dutch", "ice cream truck*", "playground*", "classroom*", "homework", "prom"]),
    ("history", "Old New York", ["1800s", "19th century", "1900s", "1920s", "1930s", "1940s", "1950s", "1960s", "1970s", "1980s", "1990s", "vintage", "old new york", "tenement*", "immigrant*", "ellis island", "speakeasy", "prohibition", "blackout", "lenape", "new amsterdam", "dutch", "gilded age", "victorian", "history", "historic*"]),
    ("fantasy", "Myth and the uncanny", ["ghost*", "spirit*", "myth*", "legend*", "magic*", "wizard*", "witch*", "monster*", "alien*", "robot*", "time travel*", "portal*", "superhero*", "cyborg*", "vampire*", "zombie*", "angel*", "demon*", "dimension*", "eye flower*", "evil eye"]),
    ("tech", "Tech and the internet", ["phone*", "smartphone*", "internet", "online", "app", "apps", "computer*", "hacker*", "coder*", "startup*", "robot*", "selfie*", "influencer*", "streamer*", "meme*", "viral", "tiktok", "instagram", "podcast*"]),
    ("shops", "Shops and stores", ["shop", "shops", "store*", "storefront*", "bodega*", "deli", "laundromat*", "barbershop*", "bookstore*", "record store*", "pawn*", "dollar store*", "newsstand*", "flea market*", "canal street", "market*", "corner store*"]),
    ("buildings", "Buildings and streets", ["building*", "skyscraper*", "tower*", "rooftop*", "roof*", "fire escape*", "brownstone*", "stoop*", "water tower*", "elevator*", "lobby", "loft*", "walk up", "walkup", "alley*", "scaffold*", "billboard*", "neon sign*", "awning*"]),
]
_C = [(tid, name, re.compile(r"(?<![a-z0-9])(?:" + "|".join(re.escape(w[:-1]) + r"[a-z']*" if w.endswith("*") else re.escape(w) for w in words) + r")(?![a-z0-9])")) for tid, name, words in TOPICS]
NAMES = {tid: name for tid, name, _ in TOPICS}
FAMILY_TOPIC = {"Heroes": "heroes", "Hustlers": "villains", "Strays": "animals", "Process": "work"}  # a family that is a subject


def topic_hits(title, *texts, family=None):
    """{topic id: (score, [words])}. A title hit scores 3, any other text 1."""
    T = str(title or "").lower(); B = " ".join(str(x or "") for x in texts).lower()
    out = {}
    for tid, _, rx in _C:
        a, b = rx.findall(T), rx.findall(B)
        if a or b: out[tid] = (3 * len(a) + len(b), sorted(set(a + b)))
    return out


def topics_for(title, *texts, family=None, limit=4):
    """Topic ids for one thing, strongest first. A topic counts when the title names it or the rest names it twice."""
    h = topic_hits(title, *texts)
    out = [t for t, (sc, _) in sorted(h.items(), key=lambda kv: -kv[1][0]) if sc >= 2][:limit]
    ft = FAMILY_TOPIC.get(family or "")
    if ft and ft not in out: out = ([ft] + out)[:limit]
    return out


def piece_topics(p):
    """For a data.js piece (short keys t, story, loc, nb, set, f)."""
    return topics_for(p.get("t"), p.get("story"), p.get("loc"), p.get("nb"), p.get("set"), family=p.get("f"))


if __name__ == "__main__":
    import collections
    HERE = os.path.dirname(os.path.abspath(__file__)); SITE = os.path.dirname(HERE)
    P = json.load(open(os.path.join(SITE, "api", "pieces.json")))
    c = collections.Counter(); none = 0
    for p in P:
        ts = topics_for(p.get("title"), p.get("story"), p.get("location"), p.get("neighborhood"), p.get("set"), family=p.get("family"))
        c.update(ts); none += not ts
    for tid, n in c.most_common(): print(f"{n:5d}  {NAMES[tid]}")
    print(f"{none} of {len(P)} pieces with no topic")
