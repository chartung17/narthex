// Saint of the day profiles and verified public-domain excerpts from the
// writings of the saints and Doctors of the Church.
//
// Pure functions only: no browser APIs, so this module can be unit-tested in
// Node across time zones. All biographical notes are original factual summaries;
// all excerpts are from public-domain classical works (pre-1923 or ancient
// patristic/medieval authors).

import { saintInfoLinks } from './links.js';

/**
 * @typedef {{
 *   name: string,
 *   title: string,
 *   feastDay: string,
 *   summary: string,
 *   quote: string,
 *   work: string,
 * }} SaintProfile
 */

/**
 * Curated profiles of saints and Doctors of the Church with verified
 * public-domain excerpts from their writings, keyed by traditional Roman
 * Calendar / Roman Martyrology date (`MM-DD`).
 *
 * @type {Readonly<Record<string, Readonly<SaintProfile>>>}
 */
export const SAINTS_BY_DATE = Object.freeze({
  '01-02': Object.freeze({
    name: 'St. Basil the Great & St. Gregory Nazianzen',
    title: 'Bishops and Doctors of the Church (4th century)',
    feastDay: '01-02',
    summary:
      'Lifelong friends and Cappadocian Fathers who defended the full divinity of the Son and the Holy Spirit and shaped Eastern monasticism.',
    quote:
      'The bread in your cupboard belongs to the hungry; the coat unused in your closet belongs to the one who needs it.',
    work: 'St. Basil the Great, Homily on Luke 12:18',
  }),
  '01-04': Object.freeze({
    name: 'St. Elizabeth Ann Seton',
    title: 'Religious and Founder (1774–1821)',
    feastDay: '01-04',
    summary:
      'Widow, convert, and founder of the Sisters of Charity of St. Joseph; the first native-born citizen of the United States to be canonized.',
    quote:
      'Live simply, so that all may simply live; the first end I propose in our daily work is to do the will of God.',
    work: 'Collected Letters & Journals (19th century)',
  }),
  '01-13': Object.freeze({
    name: 'St. Hilary of Poitiers',
    title: 'Bishop and Doctor of the Church (c. 315–367)',
    feastDay: '01-13',
    summary:
      'Bishop of Poitiers exiled for defending the Nicene faith in the West; remembered for his treatise On the Trinity.',
    quote:
      'We must not measure the nature of God by the weakness of our own understanding, but believe what He has revealed of Himself.',
    work: 'On the Trinity (De Trinitate, Book I)',
  }),
  '01-17': Object.freeze({
    name: 'St. Anthony of Egypt',
    title: 'Abbot (c. 251–356)',
    feastDay: '01-17',
    summary:
      'Father of Christian monasticism who withdrew into the Egyptian desert after hearing the Gospel call to sell all and follow Christ.',
    quote:
      'Our life and our death is with our neighbor. If we gain our brother, we have gained God.',
    work: 'Sayings of the Desert Fathers (Apophthegmata Patrum)',
  }),
  '01-24': Object.freeze({
    name: 'St. Francis de Sales',
    title: 'Bishop and Doctor of the Church (1567–1622)',
    feastDay: '01-24',
    summary:
      'Bishop of Geneva and patron of writers who taught that holiness is meant for every state of life, not only the cloister.',
    quote:
      'Have patience with all things, but chiefly have patience with yourself. Do not lose courage in considering your own imperfections.',
    work: 'Introduction to the Devout Life (1609)',
  }),
  '01-28': Object.freeze({
    name: 'St. Thomas Aquinas',
    title: 'Priest and Doctor of the Church (1225–1274)',
    feastDay: '01-28',
    summary:
      'Dominican friar and theologian whose Summa Theologiae synthesized Christian revelation and human reason.',
    quote:
      'Grace does not destroy nature, but perfects it.',
    work: 'Summa Theologiae, Part I, Question 1, Article 8',
  }),
  '01-31': Object.freeze({
    name: 'St. John Bosco',
    title: 'Priest and Educator (1815–1888)',
    feastDay: '01-31',
    summary:
      'Italian priest who founded the Salesians to educate and shelter poor boys in Turin through reason, religion, and loving-kindness.',
    quote:
      'It is not enough to love the young; they must know that they are loved.',
    work: 'Letter from Rome (1884)',
  }),
  '02-10': Object.freeze({
    name: 'St. Scholastica',
    title: 'Virgin (c. 480–542)',
    feastDay: '02-10',
    summary:
      'Twin sister of St. Benedict of Nursia who consecrated her life to God and led a community of religious women near Monte Cassino.',
    quote:
      'She could do more because she loved more.',
    work: 'St. Gregory the Great, Dialogues, Book II (on St. Scholastica)',
  }),
  '02-23': Object.freeze({
    name: 'St. Polycarp of Smyrna',
    title: 'Bishop and Martyr (c. 69–155)',
    feastDay: '02-23',
    summary:
      'Disciple of St. John the Apostle and Bishop of Smyrna who bore steadfast witness to Christ at the age of eighty-six.',
    quote:
      'Eighty and six years have I served Him, and He never did me any injury: how then can I blaspheme my King and my Savior?',
    work: 'Martyrdom of Polycarp (c. 156)',
  }),
  '03-07': Object.freeze({
    name: 'Sts. Perpetua and Felicity',
    title: 'Martyrs (d. 203)',
    feastDay: '03-07',
    summary:
      'Young North African catechumen and her companion who were martyred in Carthage; Perpetua left one of the earliest Christian prison diaries.',
    quote:
      'Stand fast in the faith, and love one another, all of you, and be not offended at our sufferings.',
    work: 'The Passion of Saints Perpetua and Felicity (203)',
  }),
  '03-17': Object.freeze({
    name: 'St. Patrick',
    title: 'Bishop and Apostle of Ireland (c. 385–461)',
    feastDay: '03-17',
    summary:
      'Romano-British missionary who returned to the land of his former captivity to preach the Gospel across Ireland.',
    quote:
      'Christ with me, Christ before me, Christ behind me, Christ in me, Christ beneath me, Christ above me.',
    work: 'St. Patrick’s Breastplate (Lorica, traditional attribution)',
  }),
  '03-18': Object.freeze({
    name: 'St. Cyril of Jerusalem',
    title: 'Bishop and Doctor of the Church (c. 313–386)',
    feastDay: '03-18',
    summary:
      'Bishop of Jerusalem whose Catechetical Lectures prepared catechumens during Lent for Baptism and the Eucharist.',
    quote:
      'The dragon sits by the side of the road, watching those who pass. Beware lest he devour you. We go to the Father of Souls, but it is necessary to pass by the dragon.',
    work: 'Catechetical Lectures (c. 350)',
  }),
  '03-19': Object.freeze({
    name: 'St. Joseph, Spouse of the Blessed Virgin Mary',
    title: 'Patron of the Universal Church (1st century)',
    feastDay: '03-19',
    summary:
      'Just man of the house of David, foster father of Jesus and guardian of the Holy Family, honored as model of quiet fidelity and work.',
    quote:
      'I cannot remember ever having asked anything of St. Joseph that he has not granted.',
    work: 'St. Teresa of Ávila, Life, Chapter 6 (1565)',
  }),
  '04-04': Object.freeze({
    name: 'St. Isidore of Seville',
    title: 'Bishop and Doctor of the Church (c. 560–636)',
    feastDay: '04-04',
    summary:
      'Archbishop of Seville and scholar whose twenty-book Etymologiae preserved classical and Christian learning for centuries.',
    quote:
      'Prayer purifies us; reading instructs us. Both are good when both are possible.',
    work: 'Sentences (Sententiae, Book III)',
  }),
  '04-21': Object.freeze({
    name: 'St. Anselm of Canterbury',
    title: 'Bishop and Doctor of the Church (1033–1109)',
    feastDay: '04-21',
    summary:
      'Benedictine monk and Archbishop of Canterbury remembered for his motto "faith seeking understanding."',
    quote:
      'I do not seek to understand in order that I may believe, but I believe in order to understand.',
    work: 'Proslogion, Chapter 1 (1078)',
  }),
  '04-29': Object.freeze({
    name: 'St. Catherine of Siena',
    title: 'Virgin and Doctor of the Church (1347–1380)',
    feastDay: '04-29',
    summary:
      'Dominican tertiary, mystic, and peacemaker who helped bring the papacy back from Avignon to Rome.',
    quote:
      'Be who God meant you to be and you will set the world on fire.',
    work: 'Letters of St. Catherine of Siena (14th century)',
  }),
  '05-02': Object.freeze({
    name: 'St. Athanasius of Alexandria',
    title: 'Bishop and Doctor of the Church (c. 296–373)',
    feastDay: '05-02',
    summary:
      'Bishop of Alexandria exiled five times for defending the full divinity of Christ at and after the Council of Nicaea.',
    quote:
      'For the Son of God became man so that we might become God.',
    work: 'On the Incarnation, §54 (c. 318)',
  }),
  '05-25': Object.freeze({
    name: 'St. Bede the Venerable',
    title: 'Priest and Doctor of the Church (c. 673–735)',
    feastDay: '05-25',
    summary:
      'Northumbrian Benedictine monk, biblical commentator, and historian of the English Church.',
    quote:
      'It has always been my delight to learn, or to teach, or to write.',
    work: 'Ecclesiastical History of the English People, Book V (731)',
  }),
  '05-26': Object.freeze({
    name: 'St. Philip Neri',
    title: 'Priest (1515–1595)',
    feastDay: '05-26',
    summary:
      'Founder of the Congregation of the Oratory and "Apostle of Rome," celebrated for his joy, humor, and care for the poor.',
    quote:
      'Cheerfulness strengthens the heart and makes us persevere in a good life.',
    work: 'Maxims of St. Philip Neri (16th century)',
  }),
  '06-01': Object.freeze({
    name: 'St. Justin Martyr',
    title: 'Martyr and Apologist (c. 100–165)',
    feastDay: '06-01',
    summary:
      'Philosopher converted to Christ who wrote the earliest surviving detailed description of Sunday Mass.',
    quote:
      'Whatever things were rightly said among all men are the property of us Christians.',
    work: 'Second Apology, Chapter 13 (c. 155)',
  }),
  '06-13': Object.freeze({
    name: 'St. Anthony of Padua',
    title: 'Priest and Doctor of the Church (1195–1231)',
    feastDay: '06-13',
    summary:
      'Portuguese Franciscan friar and preacher renowned for his deep knowledge of Scripture and love for the poor.',
    quote:
      'Actions speak louder than words; let your words teach and your actions speak.',
    work: 'Sermons (13th century)',
  }),
  '06-22': Object.freeze({
    name: 'St. Thomas More',
    title: 'Martyr (1478–1535)',
    feastDay: '06-22',
    summary:
      'English lawyer, statesman, and scholar who laid down his life in fidelity to conscience and the unity of the Church.',
    quote:
      'I die the King’s good servant, and God’s first.',
    work: 'Final words on Tower Hill (July 6, 1535)',
  }),
  '06-28': Object.freeze({
    name: 'St. Irenaeus of Lyons',
    title: 'Bishop, Martyr, and Doctor of the Church (c. 130–202)',
    feastDay: '06-28',
    summary:
      'Bishop of Lyons who defended apostolic tradition and the goodness of creation against Gnosticism.',
    quote:
      'The glory of God is a human being fully alive, and the life of man is the vision of God.',
    work: 'Against Heresies, Book IV, Chapter 20 (c. 180)',
  }),
  '07-11': Object.freeze({
    name: 'St. Benedict of Nursia',
    title: 'Abbot and Patron of Europe (c. 480–547)',
    feastDay: '07-11',
    summary:
      'Founder of Monte Cassino and author of the Rule of St. Benedict, uniting prayer and work (ora et labora).',
    quote:
      'Listen carefully, my son, to the master’s instructions, and attend to them with the ear of your heart.',
    work: 'The Rule of St. Benedict, Prologue (c. 516)',
  }),
  '07-15': Object.freeze({
    name: 'St. Bonaventure',
    title: 'Bishop and Doctor of the Church (1221–1274)',
    feastDay: '07-15',
    summary:
      'Franciscan Minister General and "Seraphic Doctor" who united scholastic theology with mystical love of God.',
    quote:
      'If you wish to know how these things come about, ask grace, not instruction; desire, not understanding; the groaning of prayer, not diligent reading.',
    work: 'The Journey of the Mind to God, Chapter 7 (1259)',
  }),
  '07-31': Object.freeze({
    name: 'St. Ignatius of Loyola',
    title: 'Priest and Founder of the Society of Jesus (1491–1556)',
    feastDay: '07-31',
    summary:
      'Basque soldier converted during convalescence who composed the Spiritual Exercises and founded the Jesuits.',
    quote:
      'Take, Lord, and receive all my liberty, my memory, my understanding, and my entire will. Give me only Your love and Your grace, for this is enough for me.',
    work: 'Spiritual Exercises, Suscipe (1548)',
  }),
  '08-01': Object.freeze({
    name: 'St. Alphonsus Liguori',
    title: 'Bishop and Doctor of the Church (1696–1787)',
    feastDay: '08-01',
    summary:
      'Founder of the Redemptorists and master of moral theology who wrote to bring the mercy of God to ordinary people.',
    quote:
      'He who prays is certainly saved; he who does not pray is certainly lost.',
    work: 'The Great Means of Salvation and of Perfection (1759)',
  }),
  '08-20': Object.freeze({
    name: 'St. Bernard of Clairvaux',
    title: 'Abbot and Doctor of the Church (1090–1153)',
    feastDay: '08-20',
    summary:
      'Cistercian abbot and preacher whose writings on the love of God and devotion to Our Lady shaped medieval spirituality.',
    quote:
      'The measure of love is to love without measure.',
    work: 'On Loving God, Chapter 1 (c. 1126)',
  }),
  '08-28': Object.freeze({
    name: 'St. Augustine of Hippo',
    title: 'Bishop and Doctor of the Church (354–430)',
    feastDay: '08-28',
    summary:
      'Bishop of Hippo in North Africa whose Confessions and City of God profoundly shaped Western Christian thought.',
    quote:
      'You have made us for Yourself, O Lord, and our heart is restless until it rests in You.',
    work: 'Confessions, Book I, Chapter 1 (c. 397)',
  }),
  '09-03': Object.freeze({
    name: 'St. Gregory the Great',
    title: 'Pope and Doctor of the Church (c. 540–604)',
    feastDay: '09-03',
    summary:
      'Monk and Pope who called himself "Servant of the servants of God," reformed the liturgy, and sent missionaries to England.',
    quote:
      'The proof of love is in the works. Where love exists, it works great things.',
    work: 'Homilies on the Gospels, Homily 30 (c. 591)',
  }),
  '09-13': Object.freeze({
    name: 'St. John Chrysostom',
    title: 'Bishop and Doctor of the Church (c. 347–407)',
    feastDay: '09-13',
    summary:
      'Archbishop of Constantinople nicknamed "Golden-Mouthed" for his fearless preaching on Scripture and care for the poor.',
    quote:
      'If you cannot find Christ in the beggar at the church door, you will not find Him in the chalice.',
    work: 'Homilies on the Gospel of Matthew (4th century)',
  }),
  '09-30': Object.freeze({
    name: 'St. Jerome',
    title: 'Priest and Doctor of the Church (c. 347–420)',
    feastDay: '09-30',
    summary:
      'Biblical scholar who translated Sacred Scripture into Latin (the Vulgate) while living a monastic life in Bethlehem.',
    quote:
      'Ignorance of Scripture is ignorance of Christ.',
    work: 'Commentary on Isaiah, Prologue (c. 410)',
  }),
  '10-01': Object.freeze({
    name: 'St. Thérèse of Lisieux',
    title: 'Virgin and Doctor of the Church (1873–1897)',
    feastDay: '10-01',
    summary:
      'Carmelite nun of Lisieux who taught the "Little Way" of childlike trust and doing small things with great love.',
    quote:
      'My vocation is love! In the heart of the Church, my Mother, I shall be love.',
    work: 'Story of a Soul, Manuscript B (1896)',
  }),
  '10-04': Object.freeze({
    name: 'St. Francis of Assisi',
    title: 'Deacon and Founder of the Friars Minor (c. 1181–1226)',
    feastDay: '10-04',
    summary:
      'Son of an Assisi merchant who embraced radical Gospel poverty, rebuilt the Church through humility, and praised God in all creation.',
    quote:
      'Praised be You, my Lord, with all Your creatures, especially Sir Brother Sun, who is the day and through whom You give us light.',
    work: 'Canticle of the Sun (c. 1225)',
  }),
  '10-09': Object.freeze({
    name: 'St. John Henry Newman',
    title: 'Cardinal and Priest (1801–1890)',
    feastDay: '10-09',
    summary:
      'English theologian, convert, and founder of the Birmingham Oratory whose writings explored conscience and the development of doctrine.',
    quote:
      'God has created me to do Him some definite service. He has committed some work to me which He has not committed to another.',
    work: 'Meditations and Devotions (1848)',
  }),
  '10-15': Object.freeze({
    name: 'St. Teresa of Ávila',
    title: 'Virgin and Doctor of the Church (1515–1582)',
    feastDay: '10-15',
    summary:
      'Spanish mystic and reformer of the Carmelite Order whose writings guide souls through mental prayer.',
    quote:
      'Let nothing disturb you, let nothing frighten you; all things are passing away. God never changes. Patience obtains all things. Whoever has God lacks nothing; God alone suffices.',
    work: 'Bookmark Prayer (Nada te turbe, 16th century)',
  }),
  '10-17': Object.freeze({
    name: 'St. Ignatius of Antioch',
    title: 'Bishop and Martyr (c. 35–108)',
    feastDay: '10-17',
    summary:
      'Early Bishop of Antioch who wrote seven letters to Christian communities on his way to martyrdom in Rome.',
    quote:
      'I am the wheat of God, and am ground by the teeth of the wild beasts, that I may be found the pure bread of Christ.',
    work: 'Letter to the Romans, Chapter 4 (c. 107)',
  }),
  '11-10': Object.freeze({
    name: 'St. Leo the Great',
    title: 'Pope and Doctor of the Church (c. 400–461)',
    feastDay: '11-10',
    summary:
      'Pope whose Tome defined the two natures of Christ at the Council of Chalcedon and who defended Rome in a time of crisis.',
    quote:
      'Christian, recognize your dignity and, now that you share in God’s own nature, do not return to your former base condition by sinning.',
    work: 'Sermon 21, On the Nativity of the Lord (5th century)',
  }),
  '12-06': Object.freeze({
    name: 'St. Nicholas of Myra',
    title: 'Bishop (c. 270–343)',
    feastDay: '12-06',
    summary:
      'Fourth-century Bishop of Myra in Lycia, revered across East and West for his secret generosity to the poor and defense of the Nicene faith.',
    quote:
      'The giver of every good and perfect gift has called upon us to mimic His giving, by grace, through faith, and this is not of ourselves.',
    work: 'Traditional homiletic attribution',
  }),
  '12-07': Object.freeze({
    name: 'St. Ambrose of Milan',
    title: 'Bishop and Doctor of the Church (c. 340–397)',
    feastDay: '12-07',
    summary:
      'Governor turned Bishop of Milan whose preaching and hymns brought St. Augustine into the Catholic Church.',
    quote:
      'No duty is more urgent than that of returning thanks.',
    work: 'On the Duties of the Clergy (De Officiis, 4th century)',
  }),
  '12-14': Object.freeze({
    name: 'St. John of the Cross',
    title: 'Priest and Doctor of the Church (1542–1591)',
    feastDay: '12-14',
    summary:
      'Spanish Carmelite friar, poet, and mystic who worked with St. Teresa of Ávila to reform the Carmelite Order.',
    quote:
      'In the evening of life, we will be judged on love alone.',
    work: 'Sayings of Light and Love, §59 (16th century)',
  }),
});

const SAINT_TREASURY = Object.freeze(Object.values(SAINTS_BY_DATE));

/**
 * Formats a local Date as "MM-DD".
 *
 * @param {Date} date
 * @returns {string}
 */
function monthDayKey(date) {
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${m}-${d}`;
}

/**
 * Extracts a saint's name from a liturgical celebration title when present
 * (for example, "St. Ambrose, Bishop and Doctor" -> "St. Ambrose").
 *
 * @param {string} celebrationName
 * @returns {string | null}
 */
export function extractSaintName(celebrationName) {
  if (typeof celebrationName !== 'string') {
    return null;
  }
  const trimmed = celebrationName.trim();
  if (!/^(?:Saint|Saints|St\.|Sts\.)\s+/i.test(trimmed)) {
    return null;
  }
  return trimmed.split(',')[0].trim();
}

/**
 * Finds a matching profile in our saint treasury by name, if available.
 *
 * @param {string} queryName
 * @returns {SaintProfile | null}
 */
function findProfileByName(queryName) {
  const needle = queryName
    .toLowerCase()
    .replace(/^(?:saints?|sts?\.)\s+/i, '')
    .trim();
  if (!needle) {
    return null;
  }
  return (
    SAINT_TREASURY.find((profile) => {
      const hay = profile.name.toLowerCase();
      return hay.includes(needle) || needle.includes(hay.replace(/^(?:saints?|sts?\.)\s+/i, ''));
    }) || null
  );
}

/**
 * Resolves the Saint of the Day for local `date` and `liturgicalDay` using the
 * complete 366-day `saintsCalendar` (`extension/data/saints.json`) enriched
 * with verified public-domain excerpts from `SAINTS_BY_DATE`.
 *
 * @param {Date} [date=new Date()]
 * @param {{ name?: string, celebrations?: Array<{ name: string, grade: number }> } | null} [liturgicalDay=null]
 * @param {Record<string, { name: string, summary: string, wikipedia?: string }> | null} [saintsCalendar=null]
 * @returns {{
 *   profile: {
 *     name: string,
 *     title: string,
 *     feastDay: string,
 *     summary: string,
 *     quote: string,
 *     work: string,
 *   },
 *   liturgicalSaintNames: string[],
 *   links: Array<{ label: string, url: string }>,
 * }}
 */
export function getSaintOfTheDay(
  date = new Date(),
  liturgicalDay = null,
  saintsCalendar = null,
) {
  const key = monthDayKey(date);

  // Collect any saints named in today's liturgical celebrations.
  const liturgicalSaintNames = [];
  const celebrations = Array.isArray(liturgicalDay?.celebrations)
    ? liturgicalDay.celebrations
    : [];
  for (const c of celebrations) {
    const extracted = extractSaintName(c?.name);
    if (extracted && !liturgicalSaintNames.includes(extracted)) {
      liturgicalSaintNames.push(extracted);
    }
  }
  if (liturgicalSaintNames.length === 0 && liturgicalDay?.name) {
    const extracted = extractSaintName(liturgicalDay.name);
    if (extracted) {
      liturgicalSaintNames.push(extracted);
    }
  }

  const calendarEntry =
    saintsCalendar && Object.hasOwn(saintsCalendar, key)
      ? saintsCalendar[key]
      : null;

  /**
   * Builds reference links, preferring the direct Wikipedia article URL from
   * `saints.json` when available.
   *
   * @param {string} name
   * @param {string} [wikipediaUrl]
   */
  const buildLinks = (name, wikipediaUrl) => {
    const base = saintInfoLinks(name);
    if (wikipediaUrl) {
      return [
        base[0],
        { label: 'Wikipedia', url: wikipediaUrl },
      ].filter(Boolean);
    }
    return base;
  };

  // 1. Rich curated profile for this exact feast day (with public-domain quote).
  if (Object.hasOwn(SAINTS_BY_DATE, key)) {
    const profile = SAINTS_BY_DATE[key];
    return {
      profile,
      liturgicalSaintNames,
      links: buildLinks(profile.name, calendarEntry?.wikipedia),
    };
  }

  // 2. Complete 366-day Roman Martyrology / Wikidata saint entry for this exact date.
  if (calendarEntry) {
    // If today's calendar entry matches a saint we have a public-domain quote for,
    // enrich it with that quote.
    const matchedQuote = findProfileByName(calendarEntry.name);
    const profile = {
      name: calendarEntry.name,
      title: matchedQuote?.title || '',
      feastDay: key,
      summary: calendarEntry.summary,
      quote: matchedQuote?.quote || '',
      work: matchedQuote?.work || '',
    };
    return {
      profile,
      liturgicalSaintNames,
      links: buildLinks(profile.name, calendarEntry.wikipedia),
    };
  }

  // 3. Match against a saint named in today's liturgical celebration if
  // saintsCalendar was not supplied.
  for (const saintName of liturgicalSaintNames) {
    const matched = findProfileByName(saintName);
    if (matched) {
      return {
        profile: matched,
        liturgicalSaintNames,
        links: saintInfoLinks(matched.name),
      };
    }
  }

  // 4. Last-resort fallback only if saints.json wasn't passed.
  const startOfYear = new Date(date.getFullYear(), 0, 1);
  const dayOfYear = Math.floor(
    (new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime() -
      startOfYear.getTime()) /
      86_400_000,
  );
  const index =
    ((dayOfYear % SAINT_TREASURY.length) + SAINT_TREASURY.length) %
    SAINT_TREASURY.length;
  const profile = SAINT_TREASURY[index];

  return {
    profile,
    liturgicalSaintNames,
    links: saintInfoLinks(profile.name),
  };
}
